"use client";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useTheme } from "@/components/theme-provider";
import { Moon, Sun } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [nameSuccess, setNameSuccess] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [nameError, setNameError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
      const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const { theme, setTheme } = useTheme();


  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (session?.user?.name) {
      setName(session.user.name);
    }
  }, [session]);

const handleSaveName = async () => {
    if (!name.trim()) {
      setNameError("Name cannot be empty");
      return;
    }
    setSavingName(true);
    setNameError("");
    setNameSuccess("");

    const res = await fetch("/api/settings/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });



    const data = await res.json();
    if (data.error) {
      setNameError(data.error);
    } else {
      setNameSuccess("Name updated successfully!");
window.location.reload();    
}
    setSavingName(false);
  };
  
  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all fields");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords don't match");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      return;
    }

    setSavingPassword(true);
    setPasswordError("");
    setPasswordSuccess("");

    const res = await fetch("/api/settings/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await res.json();
    if (data.error) {
      setPasswordError(data.error);
    } else {
      setPasswordSuccess("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
    setSavingPassword(false);
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-tile">
        <div className="text-center">
          <div className="text-3xl font-black text-ink mb-2">BYND</div>
          <div className="text-muted text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
<div className="flex min-h-screen bg-canvas">
  <Sidebar
                    collapsed={sidebarCollapsed}
                    onToggle={() => setSidebarCollapsed((prev) => !prev)}
                  />
          
                <main
  className={`flex-1 transition-all duration-300 ml-0 ${
    sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
  }`}
>
  <div className="p-4 sm:p-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="studio-heading break-words">
            Dashboard / <span className="text-muted font-normal">Settings</span>
          </h1>
          <p className="text-xs text-muted mt-0.5">Manage your account settings</p>
        </div>

        {/* Profile Settings */}
        <div className="studio-tile shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-ink mb-4">Profile</h3>
          {nameSuccess && (
            <div className="bg-good-wash border border-edge rounded-lg px-4 py-2 mb-3">
              <p className="text-good text-xs">{nameSuccess}</p>
            </div>
          )}
          {nameError && (
            <div className="bg-accent-wash border border-edge rounded-lg px-4 py-2 mb-3">
              <p className="text-accent-ink text-xs">{nameError}</p>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full max-w-md border border-edge rounded-lg px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-ink"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              Email
            </label>
            <input
              type="email"
              value={session?.user?.email || ""}
              disabled
              className="w-full max-w-md border border-edge rounded-lg px-4 py-2.5 text-sm bg-canvas text-muted cursor-not-allowed"
            />
            <p className="text-xs text-muted mt-1">Email cannot be changed</p>
          </div>
          <button
            onClick={handleSaveName}
            disabled={savingName}
            className="px-4 py-2 rounded-lg bg-action text-on-action text-sm font-semibold hover:bg-action-hover transition disabled:opacity-50"
          >
            {savingName ? "Saving..." : "Save Changes"}
          </button>
        </div>

        {/* Password Settings */}
        <div className="studio-tile shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-ink mb-4">Change Password</h3>
          {passwordSuccess && (
            <div className="bg-good-wash border border-edge rounded-lg px-4 py-2 mb-3">
              <p className="text-good text-xs">{passwordSuccess}</p>
            </div>
          )}
          {passwordError && (
            <div className="bg-accent-wash border border-edge rounded-lg px-4 py-2 mb-3">
              <p className="text-accent-ink text-xs">{passwordError}</p>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full max-w-md border border-edge rounded-lg px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-ink"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full max-w-md border border-edge rounded-lg px-4 py-2.5 text-sm text-inkfocus:outline-none focus:ring-2 focus:ring-accent-ink"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full max-w-md border border-edge rounded-lg px-4 py-2.5 text-sm text-inkfocus:outline-none focus:ring-2 focus:ring-accent-ink"
              placeholder="••••••••"
            />
          </div>
          <button
            onClick={handleSavePassword}
            disabled={savingPassword}
            className="px-4 py-2 rounded-lg bg-action text-on-action text-sm font-semibold hover:bg-action-hover transition disabled:opacity-50"
          >
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>

        {/* App Info */}
        <div className="studio-tile shadow-sm p-5">
          <h3 className="text-sm font-black text-ink mb-4">App Information</h3>
          <div className="space-y-2">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-edge">
              <p className="text-xs text-muted">App Name</p>
              <p className="text-xs font-semibold text-ink">BYND Analytics Dashboard</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-edge">
              <p className="text-xs text-muted">Version</p>
              <p className="text-xs font-semibold text-ink">1.0.0</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-edge">
              <p className="text-xs text-muted">Meta App ID</p>
              <p className="text-xs font-semibold text-ink">{process.env.NEXT_PUBLIC_META_APP_ID || "Configured"}</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2">
              <p className="text-xs text-muted">Database</p>
              <p className="text-xs font-semibold text-good">Connected</p>
            </div>
          </div>

          
        </div>
     <div className="studio-tile shadow-sm p-5 mt-6">
  <h3 className="text-sm font-black text-ink mb-1">Appearance</h3>
  <p className="text-xs text-muted mb-5">
    Choose how Meridian looks across your workspace.
  </p>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    {(["light", "dark"] as const).map((mode) => {
      const Icon = mode === "light" ? Sun : Moon;
      return (
        <button
          key={mode}
          type="button"
          aria-pressed={theme === mode}
          onClick={() => setTheme(mode)}
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium capitalize ${theme === mode ? "border-coral bg-accent-wash text-accent-ink" : "border-edge hover:bg-sunken"}`}
        >
          <Icon size={17} />
          {mode}
        </button>
      );
    })}
  </div>
</div>
        </div>
        
      </main>
    </div>
  );
}
