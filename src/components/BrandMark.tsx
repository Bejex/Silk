// The Orbit logo mark (verbatim from the prototype SVG).
export function BrandMark({ className = "mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
      <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
    </svg>
  );
}
