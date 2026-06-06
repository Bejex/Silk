// Temporary in-shell placeholder; replaced by each real screen in Phase D.
export function ScreenStub({ title, note }: { title: string; note?: string }) {
  return (
    <>
      <header className="topbar">
        <div className="title">{title}</div>
        <div className="spacer" />
      </header>
      <div className="page">
        <div className="page-inner">
          <p style={{ color: "var(--fg-muted)" }}>
            <strong>{title}</strong> — placeholder.{note ? ` ${note}` : ""}
          </p>
        </div>
      </div>
    </>
  );
}
