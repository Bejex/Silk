import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useState, useEffect } from "react";
import { LoginService } from "@/client";
import { Icon } from "@/components/Icon";
import "@/styles/screens/login.css";
import "@/styles/screens/reset.css";

const LEVEL_LABEL: Record<number, string> = { 0: "", 1: "Weak", 2: "Fair", 3: "Good", 4: "Strong" };

function scorePassword(v: string): number {
  if (!v) return 0;
  let s = 0;
  if (v.length >= 8) s++;
  if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
  if (/\d/.test(v)) s++;
  if (/[^A-Za-z0-9]/.test(v)) s++;
  if (v.length >= 12 && s >= 3) s = 4;
  return Math.min(s, 4);
}

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"request" | "set">("request");

  // request state
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestBusy, setRequestBusy] = useState(false);

  // set state
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [setError, setSetError] = useState<string | null>(null);
  const [setBusy, setSetBusy] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) {
      setMode("set");
      setRecoveryToken(token);
    }
  }, []);

  async function sendResetLink(target: string) {
    await LoginService.recoverPassword({ email: target });
  }

  async function handleRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRequestError(null);
    setRequestBusy(true);
    try {
      await sendResetLink(email.trim());
      setSent(true);
    } catch {
      setRequestError("Could not send reset link. Please try again.");
    } finally {
      setRequestBusy(false);
    }
  }

  async function handleResend() {
    setRequestError(null);
    try {
      await sendResetLink(email.trim());
    } catch {
      setRequestError("Could not resend. Please try again.");
    }
  }

  async function handleSet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetError(null);
    if (newPassword !== confirmPassword) {
      setSetError("Passwords don't match");
      return;
    }
    const token =
      recoveryToken ?? new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setSetError("Invalid or expired reset link");
      return;
    }
    setSetBusy(true);
    try {
      await LoginService.resetPassword({
        requestBody: { token, new_password: newPassword },
      });
      navigate({ to: "/login" });
    } catch {
      setSetError("Could not update password. The link may have expired.");
      setSetBusy(false);
    }
  }

  const brand = (
    <div className="login-brand">
      <svg className="mark" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
        <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
        <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
      </svg>
      <span className="name">Orbit</span>
    </div>
  );

  if (mode === "set") {
    const level = scorePassword(newPassword);
    const strengthLab = level >= 3 ? "Looks strong" : "Use 8+ characters with a number and a symbol";
    const matchState: "idle" | "ok" | "no" = !confirmPassword
      ? "idle"
      : confirmPassword === newPassword
        ? "ok"
        : "no";

    return (
      <div className="scr-login">
        <div className="login-scene">
          <div className="login-card">
            {brand}

            <div className="login-title">Choose a new password</div>
            <div className="login-sub">
              For{" "}
              <b style={{ color: "var(--fg-secondary)", fontWeight: 600 }}>
                your account
              </b>
            </div>

            <form className="login-form" onSubmit={handleSet}>
              <div className="field">
                <div className="field-top">
                  <label>New password</label>
                </div>
                <div className="input-wrap">
                  <span className="lead">
                    <Icon name="lock" size={16} />
                  </span>
                  <input
                    className="input has-trail"
                    type={showNew ? "text" : "password"}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="peek"
                    aria-label={showNew ? "Hide password" : "Show password"}
                    onClick={() => setShowNew((v) => !v)}
                  >
                    <Icon name={showNew ? "eye-off" : "eye"} size={16} />
                  </button>
                </div>
                <div className="strength" data-level={String(level)}>
                  <div className="bars">
                    <span className="seg"></span>
                    <span className="seg"></span>
                    <span className="seg"></span>
                    <span className="seg"></span>
                  </div>
                  <div className="meta">
                    <span className="lab">{strengthLab}</span>
                    <span className="val">{LEVEL_LABEL[level]}</span>
                  </div>
                </div>
              </div>

              <div className="field">
                <div className="field-top">
                  <label>Confirm password</label>
                </div>
                <div className="input-wrap">
                  <span className="lead">
                    <Icon name="lock" size={16} />
                  </span>
                  <input
                    className="input has-trail"
                    type={showConfirm ? "text" : "password"}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="peek"
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                    onClick={() => setShowConfirm((v) => !v)}
                  >
                    <Icon name={showConfirm ? "eye-off" : "eye"} size={16} />
                  </button>
                </div>
                <div
                  className={`match${matchState === "ok" ? " ok" : matchState === "no" ? " no" : ""}`}
                  data-state={matchState}
                >
                  <Icon name={matchState === "no" ? "x" : "check"} size={13} />
                  <span className="mtxt">
                    {matchState === "no" ? "Passwords don't match yet" : "Passwords match"}
                  </span>
                </div>
              </div>

              {setError && (
                <div style={{ color: "var(--st-rej-fg)", fontSize: "var(--t-sm)" }}>{setError}</div>
              )}

              <button type="submit" className="btn btn-primary lg block" disabled={setBusy}>
                {setBusy ? "Updating…" : "Update password"}
                <Icon name="arrow-right" size={16} />
              </button>
            </form>

            <div className="login-foot">
              <Icon name="shield-check" className="lock" />
              Self-hosted<span className="sep"></span>Your data stays on your servers
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scr-login">
      <div className="login-scene">
        <div className={`login-card${sent ? " sent" : ""}`}>
          {brand}

          <div className="login-title">Reset your password</div>
          <div className="login-sub">Enter your email and we&apos;ll send a reset link.</div>

          <form className="login-form" onSubmit={handleRequest}>
            <div className="field">
              <div className="field-top">
                <label>Email</label>
              </div>
              <div className="input-wrap">
                <span className="lead">
                  <Icon name="mail" size={16} />
                </span>
                <input
                  className="input"
                  type="email"
                  placeholder="you@company.com"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            {requestError && (
              <div style={{ color: "var(--st-rej-fg)", fontSize: "var(--t-sm)" }}>{requestError}</div>
            )}

            <button type="submit" className="btn btn-primary lg block" disabled={requestBusy}>
              {requestBusy ? "Sending…" : "Send reset link"}
              <Icon name="arrow-right" size={16} />
            </button>
          </form>

          <div className="confirm">
            <div className="art">
              <Icon name="mail-check" size={24} />
            </div>
            <div className="ct">Check your email</div>
            <div className="cs">
              We sent a reset link to <b className="sent-to">{email.trim() || "your email"}</b>. The link
              expires in 30 minutes.
            </div>
            <div className="resend">
              Didn&apos;t get it?{" "}
              <span className="lk" onClick={handleResend} role="button">
                Resend
              </span>
            </div>
          </div>

          <div className="login-alt">
            <Link className="back" to="/login">
              <Icon name="arrow-left" size={14} />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
})
