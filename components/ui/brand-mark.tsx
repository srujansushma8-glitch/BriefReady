import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-highlight bg-gradient-to-br from-highlight via-accent to-card-active text-white shadow-[var(--shadow-brand)]",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 18 18"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4.25 3.25C4.25 2.69772 4.69772 2.25 5.25 2.25H10.5L13.75 5.5V14.75C13.75 15.3023 13.3023 15.75 12.75 15.75H5.25C4.69772 15.75 4.25 15.3023 4.25 14.75V3.25Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M10.25 2.5V5.75H13.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.75 10.6L8.25 12.1L11.4 8.95"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
