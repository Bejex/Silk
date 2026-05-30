"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import "@/styles/screens/login.css";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const sb = getSupabaseBrowser();
    const { error: signInError } = await sb.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setBusy(false);
      return;
    }
    // First-run: a fresh org (setup not complete) goes to the setup wizard.
    const { data: org } = await sb.from("organization").select("setup_complete").limit(1).maybeSingle();
    router.push(org && org.setup_complete === false ? "/setup" : "/");
    router.refresh();
  }

  return (
    <div className="scr-login">
      <div className="login-scene">
        <div className="login-card">
          <div className="login-brand">
            <svg className="mark" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
              <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
              <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
            </svg>
            <span className="name">Orbit</span>
          </div>

          <div className="login-title">Sign in to your workspace</div>
          <div className="login-sub">Pick up where your team left off.</div>

          <form className="login-form" onSubmit={handleSubmit}>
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

            <div className="field">
              <div className="field-top">
                <label>Password</label>
                <Link className="field-link" href="/reset-password">
                  Forgot password?
                </Link>
              </div>
              <div className="input-wrap">
                <span className="lead">
                  <Icon name="lock" size={16} />
                </span>
                <input
                  className="input has-trail"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="peek"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <Icon name={showPassword ? "eye-off" : "eye"} size={16} />
                </button>
              </div>
            </div>

            {error && (
              <div style={{ color: "var(--st-rej-fg)", fontSize: "var(--t-sm)" }}>{error}</div>
            )}

            <button type="submit" className="btn btn-primary lg block" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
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
