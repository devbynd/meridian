"use client";

import { ArrowRight, CircleCheck, Eye, EyeOff, Users, Wallet } from "lucide-react";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { StudioSparkline } from "@/components/studio-sparkline";
import { ThemeToggle } from "@/components/theme-provider";

const platforms = ["Meta", "Instagram", "GA4", "Google Ads", "TikTok"];
const previewReach = [
  36, 42, 37, 40, 44, 43, 34, 47, 41, 36, 32, 39, 37, 26, 36, 34, 46, 40, 52, 55, 53, 56, 76, 78,
  61, 66, 73, 57, 59, 59,
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (result?.error) {
      setError("Invalid email or password.");
      setLoading(false);
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <main className="studio-login">
      <section className="studio-tile studio-login-panel" aria-label="Meridian overview">
        <div className="studio-login-brand">
          <span className="studio-mark">M</span>Meridian
        </div>
        <figure className="studio-login-preview" aria-label="Example dashboard">
          <div className="studio-login-sample studio-login-reach">
            <p>
              <Eye size={14} />
              Total reach · 30 days
            </p>
            <div className="studio-login-sample-total">
              <strong>8.42M</strong>
              <span className="studio-trend-positive">▲ 12.4%</span>
            </div>
            <StudioSparkline values={previewReach} />
          </div>
          <div className="studio-login-sample studio-login-sources">
            <p>
              <CircleCheck size={14} />
              Sources
            </p>
            <ul>
              <li>
                <i className="bg-good" />
                160 healthy
              </li>
              <li>
                <i className="bg-warning" />2 need attention
              </li>
            </ul>
          </div>
          <div className="studio-login-sample studio-login-roas">
            <p>
              <Wallet size={14} />
              Blended ROAS
            </p>
            <div className="studio-login-sample-total">
              <strong>4.2×</strong>
            </div>
            <div className="studio-login-sample-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </div>
          <figcaption className="sr-only">
            Illustrative values for reach, source health, and return on ad spend
          </figcaption>
        </figure>
        <div className="studio-login-copy">
          <p className="studio-login-tagline">
            Every client’s numbers,
            <br />
            <span>in one calm place.</span>
          </p>
          <p className="studio-login-description">
            Organic, paid and web analytics for every client you manage, synced automatically and
            ready to share.
          </p>
          <ul className="studio-login-platforms" aria-label="Supported platforms">
            {platforms.map((platform) => (
              <li key={platform}>{platform}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="studio-login-side" aria-labelledby="login-title">
        <header className="studio-login-controls">
          <div className="studio-login-brand lg:hidden">
            <span className="studio-mark">M</span>Meridian
          </div>
          <ThemeToggle />
        </header>
        <div className="studio-login-form">
          <h1 id="login-title">Welcome back</h1>
          <p className="studio-login-subtitle">Sign in to your agency workspace.</p>
          <form
            aria-busy={loading}
            onSubmit={(event) => {
              event.preventDefault();
              if (!loading)
                void handleLogin().catch(() => {
                  setError("Unable to sign in. Please try again.");
                  setLoading(false);
                });
            }}
          >
            {error && (
              <p role="alert" className="rounded-xl bg-accent-wash p-3 text-sm text-accent-ink">
                {error}
              </p>
            )}
            <div>
              <label htmlFor="login-email">Work email</label>
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@agency.com"
                className="studio-field"
              />
            </div>
            <div>
              <label htmlFor="login-password">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="studio-field studio-password"
                />
                <button
                  type="button"
                  className="studio-password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <details className="studio-login-recovery">
              <summary>Forgot password?</summary>
              <p>Ask your agency admin to reset your password.</p>
            </details>
            <button type="submit" disabled={loading} className="studio-primary studio-login-submit">
              <span>{loading ? "Signing in…" : "Sign in"}</span>
              <ArrowRight size={16} />
            </button>
          </form>
          <p className="studio-login-invite">
            <Users size={17} />
            <span>
              No account yet? Accounts are created by your agency admin. Ask them for an invite.
            </span>
          </p>
        </div>
        <footer className="studio-login-footer">© 2026 Meridian</footer>
      </section>
    </main>
  );
}
