/**
 * Server-side rate limiting and concurrency protection for POST /api/analyse.
 *
 * Deployment modes:
 * 1. Shared / multi-instance (recommended for production serverless):
 *    When both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set,
 *    executes a single atomic Redis Lua `EVAL` script via Upstash REST `POST /`
 *    (zero extra npm dependencies). Check, increment, and TTL assignment run
 *    indivisibly inside one Redis command with no race window or orphaned keys.
 * 2. Single-instance fallback (local dev / single Node server):
 *    Uses a bounded in-memory fixed-window map with automatic stale-entry
 *    pruning and a hard max-key cap to prevent unbounded memory growth.
 *    Limitation: in-memory state is NOT shared across multiple serverless instances.
 *
 * Concurrency limiting is enforced per runtime instance via an active-slot counter
 * released in a `finally` block.
 *
 * Privacy: stores only a client IP bucket key and counts—never client text.
 */

export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 10;
export const DEFAULT_UNKNOWN_RATE_LIMIT_MAX_REQUESTS = 60;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
export const DEFAULT_MAX_CONCURRENT_ANALYSES = 4;
const MAX_IN_MEMORY_KEYS = 5_000;
const SAFE_IP_PATTERN = /^[0-9a-fA-F:.]{3,45}$/;

/**
 * Atomic fixed-window Redis Lua script executed via Upstash REST `EVAL`.
 * Returns `{ allowed (1|0), pttl_ms }`.
 * - Rejects without incrementing once the limit is reached.
 * - Self-heals any key missing a TTL (`pttl < 0`).
 */
export const ATOMIC_RATE_LIMIT_LUA_SCRIPT = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])

local current = redis.call("GET", key)
if current and tonumber(current) >= limit then
  local pttl = redis.call("PTTL", key)
  if pttl < 0 then
    redis.call("PEXPIRE", key, window_ms)
    pttl = window_ms
  end
  return {0, pttl}
end

local next_count = redis.call("INCR", key)
local pttl = redis.call("PTTL", key)
if next_count == 1 or pttl < 0 then
  redis.call("PEXPIRE", key, window_ms)
  pttl = window_ms
end
return {1, pttl}
`.trim();

export type LimitOutcome =
  | {
      allowed: true;
      release: () => void;
    }
  | {
      allowed: false;
      httpStatus: 429;
      details: "RATE_LIMIT_EXCEEDED";
      retryAfterSeconds: number;
      error: string;
    }
  | {
      allowed: false;
      httpStatus: 503;
      details: "CAPACITY_EXHAUSTED";
      retryAfterSeconds: number;
      error: string;
    };

export interface RateLimiterConfig {
  maxRequests?: number;
  unknownMaxRequests?: number;
  windowMs?: number;
  maxConcurrent?: number;
  upstashUrl?: string;
  upstashToken?: string;
  now?: () => number;
  fetchImpl?: typeof fetch;
}

export interface RateLimiter {
  acquire(clientKey: string): Promise<LimitOutcome>;
  getActiveCount(): number;
  reset(): void;
}

function parsePositiveInt(
  value: string | undefined,
  fallback: number,
  maxAllowed: number,
): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maxAllowed);
}

function extractFirstValidIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const first = headerValue.split(",")[0]?.trim();
  if (!first || !SAFE_IP_PATTERN.test(first)) return null;
  return first;
}

/**
 * Extracts a trusted client rate-limit key without blindly trusting arbitrary
 * client-supplied forwarding headers:
 * - On Vercel (`process.env.VERCEL === "1"`): prefers Vercel's edge-set
 *   `x-vercel-forwarded-for`, then `x-real-ip`, then `x-forwarded-for`.
 * - Behind another explicitly trusted reverse proxy (`TRUST_PROXY_HEADERS === "true"`):
 *   reads `x-real-ip` or the first valid IP from `x-forwarded-for`.
 * - Otherwise (direct connections / local development): ignores client-supplied
 *   forwarding headers to prevent IP-spoofing rate-limit bypasses and buckets
 *   requests under `"local"` (non-production) or `"unknown"` (production).
 */
export function getClientRateLimitKey(request: Request): string {
  const isVercel = process.env.VERCEL === "1";
  const trustProxy = process.env.TRUST_PROXY_HEADERS === "true";

  if (isVercel) {
    return (
      extractFirstValidIp(request.headers.get("x-vercel-forwarded-for")) ??
      extractFirstValidIp(request.headers.get("x-real-ip")) ??
      extractFirstValidIp(request.headers.get("x-forwarded-for")) ??
      "unknown"
    );
  }

  if (trustProxy) {
    return (
      extractFirstValidIp(request.headers.get("x-real-ip")) ??
      extractFirstValidIp(request.headers.get("x-forwarded-for")) ??
      "unknown"
    );
  }

  return process.env.NODE_ENV === "production" ? "unknown" : "local";
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

function pruneExpiredBuckets(
  buckets: Map<string, BucketEntry>,
  nowMs: number,
): void {
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= nowMs) {
      buckets.delete(key);
    }
  }

  // Hard cap protects memory if a flood uses randomized keys.
  if (buckets.size >= MAX_IN_MEMORY_KEYS) {
    const entriesToDrop = buckets.size - MAX_IN_MEMORY_KEYS + 1;
    let dropped = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      dropped += 1;
      if (dropped >= entriesToDrop) break;
    }
  }
}

function logRedisFallback(reason: string): void {
  console.warn(
    JSON.stringify({
      event: "ratelimit.redis.fallback",
      reason,
      fallbackMode: "in-memory",
    }),
  );
}

/**
 * Returns non-secret rate-limiter configuration diagnostics for `/api/health`.
 * Never exposes URLs, tokens, keys, or client identifiers.
 */
export function getRateLimitDiagnostics(): {
  redisConfigured: boolean;
  rateLimitMode: "upstash-redis" | "in-memory";
} {
  const redisConfigured = Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
  return {
    redisConfigured,
    rateLimitMode: redisConfigured ? "upstash-redis" : "in-memory",
  };
}

async function checkUpstashRateLimit(
  clientKey: string,
  maxRequests: number,
  windowMs: number,
  upstashUrl: string,
  upstashToken: string,
  fetchImpl: typeof fetch,
): Promise<{ allowed: boolean; retryAfterSeconds: number } | null> {
  const normalizedUrl = upstashUrl.replace(/\/+$/, "");
  const redisKey = `briefready:rl:${clientKey}`;

  try {
    // Execute a single atomic Lua EVAL command via Upstash REST JSON endpoint.
    const response = await fetchImpl(normalizedUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${upstashToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        ATOMIC_RATE_LIMIT_LUA_SCRIPT,
        1,
        redisKey,
        String(maxRequests),
        String(windowMs),
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      logRedisFallback(`HTTP_${response.status}`);
      return null;
    }
    const payload = (await response.json()) as {
      result?: unknown;
      error?: unknown;
    };
    if (payload?.error || !Array.isArray(payload?.result)) {
      logRedisFallback(payload?.error ? "REDIS_ERROR" : "INVALID_PAYLOAD");
      return null;
    }

    const allowedFlag = Number(payload.result[0]);
    const ttlMs = Number(payload.result[1]);
    if (!Number.isFinite(allowedFlag) || (allowedFlag !== 0 && allowedFlag !== 1)) {
      logRedisFallback("INVALID_RESULT");
      return null;
    }

    if (allowedFlag === 0) {
      const safeTtlMs = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : windowMs;
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(safeTtlMs / 1000)),
      };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    // Graceful fallback to local in-memory limiter if Upstash is temporarily unreachable.
    logRedisFallback("NETWORK_ERROR");
    return null;
  }
}

export function createRateLimiter(config: RateLimiterConfig = {}): RateLimiter {
  const maxRequests = Math.max(
    1,
    config.maxRequests ??
      parsePositiveInt(
        process.env.RATE_LIMIT_MAX_REQUESTS,
        DEFAULT_RATE_LIMIT_MAX_REQUESTS,
        1_000,
      ),
  );
  const unknownMaxRequests = Math.max(
    1,
    config.unknownMaxRequests ?? DEFAULT_UNKNOWN_RATE_LIMIT_MAX_REQUESTS,
  );
  const windowMs = Math.max(
    1_000,
    config.windowMs ??
      parsePositiveInt(
        process.env.RATE_LIMIT_WINDOW_MS,
        DEFAULT_RATE_LIMIT_WINDOW_MS,
        3_600_000,
      ),
  );
  const maxConcurrent = Math.max(
    1,
    config.maxConcurrent ??
      parsePositiveInt(
        process.env.MAX_CONCURRENT_ANALYSES,
        DEFAULT_MAX_CONCURRENT_ANALYSES,
        100,
      ),
  );
  const now = config.now ?? (() => Date.now());
  const fetchImpl = config.fetchImpl ?? fetch;

  const buckets = new Map<string, BucketEntry>();
  let activeCount = 0;

  return {
    async acquire(clientKey: string): Promise<LimitOutcome> {
      const safeKey = clientKey.trim().slice(0, 64) || "unknown";
      const effectiveMaxRequests =
        safeKey === "unknown" ? unknownMaxRequests : maxRequests;
      const upstashUrl = (
        config.upstashUrl ??
        process.env.UPSTASH_REDIS_REST_URL ??
        ""
      ).trim();
      const upstashToken = (
        config.upstashToken ??
        process.env.UPSTASH_REDIS_REST_TOKEN ??
        ""
      ).trim();

      let rateAllowed: boolean | null = null;
      let retryAfterSeconds = 1;

      if (upstashUrl && upstashToken) {
        const remote = await checkUpstashRateLimit(
          safeKey,
          effectiveMaxRequests,
          windowMs,
          upstashUrl,
          upstashToken,
          fetchImpl,
        );
        if (remote) {
          rateAllowed = remote.allowed;
          retryAfterSeconds = remote.retryAfterSeconds;
        }
      }

      if (rateAllowed === null) {
        const currentMs = now();
        if (buckets.size >= MAX_IN_MEMORY_KEYS) {
          pruneExpiredBuckets(buckets, currentMs);
        }

        const existing = buckets.get(safeKey);
        if (!existing || existing.resetAt <= currentMs) {
          buckets.set(safeKey, {
            count: 1,
            resetAt: currentMs + windowMs,
          });
          rateAllowed = true;
        } else if (existing.count >= effectiveMaxRequests) {
          rateAllowed = false;
          retryAfterSeconds = Math.max(
            1,
            Math.ceil((existing.resetAt - currentMs) / 1000),
          );
        } else {
          existing.count += 1;
          rateAllowed = true;
        }
      }

      if (!rateAllowed) {
        return {
          allowed: false,
          httpStatus: 429,
          details: "RATE_LIMIT_EXCEEDED",
          retryAfterSeconds,
          error:
            "Too many analysis requests from your connection. Please wait a moment and try again.",
        };
      }

      if (activeCount >= maxConcurrent) {
        return {
          allowed: false,
          httpStatus: 503,
          details: "CAPACITY_EXHAUSTED",
          retryAfterSeconds: 2,
          error:
            "The analysis service is currently at temporary capacity. Please try again in a few seconds.",
        };
      }

      activeCount += 1;
      let released = false;

      return {
        allowed: true,
        release() {
          if (released) return;
          released = true;
          activeCount = Math.max(0, activeCount - 1);
        },
      };
    },

    getActiveCount(): number {
      return activeCount;
    },

    reset(): void {
      buckets.clear();
      activeCount = 0;
    },
  };
}

let sharedLimiter: RateLimiter | null = null;

export function getSharedRateLimiter(): RateLimiter {
  if (!sharedLimiter) {
    sharedLimiter = createRateLimiter();
  }
  return sharedLimiter;
}

export function resetSharedRateLimiterForTests(): void {
  sharedLimiter?.reset();
  sharedLimiter = null;
}
