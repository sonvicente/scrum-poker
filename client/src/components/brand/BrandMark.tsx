/** The product mark: a single playing card with an "8". Same drawing as the favicon. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect x="7" y="3" width="18" height="26" rx="4" fill="currentColor" />
      <text
        x="16"
        y="21.5"
        fontFamily="Georgia, serif"
        fontSize="15"
        fontWeight="700"
        textAnchor="middle"
        fill="var(--primary-foreground)"
      >
        SMAREX
      </text>
    </svg>
  );
}
