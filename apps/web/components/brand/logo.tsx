import { cn } from "@/lib/utils";

interface LogoProps {
  size?: number;
  className?: string;
}

/**
 * Gendocs mark — a stylized document with a "diff" line through it.
 * The accent stroke represents the auto-generated update flow.
 */
export function LogoMark({ size = 28, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="5"
        y="3"
        width="14"
        height="22"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M9 9h6M9 13h6M9 17h3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M17 17l4-4 2 2-4 4z"
        fill="var(--color-accent)"
        stroke="var(--color-accent)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface LogoLockupProps {
  className?: string;
}

export function LogoLockup({ className }: LogoLockupProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <LogoMark size={20} className="text-[var(--color-foreground)]" />
      <span className="font-mono text-base font-semibold tracking-tight text-[var(--color-foreground)]">
        gendocs
      </span>
    </div>
  );
}
