"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";

interface UserAvatarProps {
  name: string;
  image?: string | null;
  size?: "sm" | "md";
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  name,
  image,
  size = "sm",
  className,
}: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const sizeClass = size === "md" ? "h-10 w-10 text-xs" : "h-8 w-8 text-[11px]";

  if (image && !imgError) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={image}
        alt={`${name} profile photo`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={cn(
          "shrink-0 rounded-full border border-border object-cover",
          sizeClass,
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-accent-border bg-accent-soft font-semibold text-ink-highlight",
        sizeClass,
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
