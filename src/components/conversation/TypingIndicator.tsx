"use client";

// The .scr-typing row. Live typing arrives in WF-3; for now it renders hidden
// unless a label is passed (kept so callers can wire presence later).
export function TypingIndicator({
  label,
  initials,
  color,
}: {
  label?: string | null;
  initials?: string;
  color?: string;
}) {
  if (!label) return <div className="scr-typing hide" />;
  return (
    <div className="scr-typing">
      {initials ? (
        <span className="avatar xs" style={{ background: color ?? "var(--slate-500)" }}>
          {initials}
        </span>
      ) : null}
      <span className="dots">
        <i />
        <i />
        <i />
      </span>
      <span>{label}</span>
    </div>
  );
}
