"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
    <div className="min-h-screen flex" style={{ backgroundColor: "#f5f5f5" }}>
      {/* Left Panel */}
      <div
        className="hidden md:flex w-1/2 flex-col justify-between p-12"
        style={{ backgroundColor: "#1a0a2e" }}
      >
        <div>
          <h1 className="text-2xl font-black tracking-[0.08em] leading-none">
            <span className="text-white">MERIDI</span>
            <span style={{ color: "#EF4444" }}>AN</span>
          </h1>

          <div className="mt-2 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
            <p className="text-xs text-white/50">Analytics Platform</p>
          </div>
        </div>

        <div>
          <h2 className="text-4xl font-black text-white leading-tight mb-4">
            Beyond data.
            <br />
            <span style={{ color: "#EF4444" }}>Beyond limits.</span>
          </h2>

          <p className="text-sm opacity-60 text-white">
            Unified analytics platform for tracking social performance,
            audience growth, and client insights in one place.
          </p>
        </div>

        <p className="text-xs opacity-30 text-white">
          © 2026 BYND Digital. All rights reserved.
        </p>
      </div>

      {/* Right Panel */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h2 className="text-2xl font-black text-gray-900 mb-1">
              Welcome back
            </h2>
            <p className="text-sm text-gray-400">
              Sign in to your Meridian account
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-3 mb-4">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
              placeholder="you@company.com"
            />
          </div>

          <div className="mb-6">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full py-2.5 rounded-lg font-semibold text-sm transition disabled:opacity-50"
            style={{ backgroundColor: "#1a0a2e", color: "white" }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </div>
      </div>
    </div>
  );
}