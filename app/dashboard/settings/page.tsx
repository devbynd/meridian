"use client";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useTheme } from "@/components/theme-provider";
import { CircleUserRound, Info, LockKeyhole, Menu, Moon, Palette, Sun } from "lucide-react";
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
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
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

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((previous) => !previous)} mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          <button type="button" aria-label="Open navigation" onClick={() => setMobileSidebarOpen(true)} className="studio-menu-trigger min-[1201px]:hidden"><Menu size={18} /></button>
          <header className="studio-analytics-heading"><div><h1 className="studio-heading">Settings</h1><p className="mt-1.5 text-sm text-muted">Manage your account and appearance.</p></div></header>
          {status === "loading" ? <p role="status" className="studio-tile studio-analytics-panel p-8 text-center text-sm text-muted">Loading settings...</p> : (
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
              <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
                <header className="studio-overview-card-header mb-5"><h2><CircleUserRound size={17} /> Profile</h2></header>
                {nameSuccess && <p role="status" className="studio-analytics-notice mb-4 bg-good-wash text-good">{nameSuccess}</p>}
                {nameError && <p role="alert" className="studio-analytics-notice mb-4 bg-accent-wash text-accent-ink">{nameError}</p>}
                <div className="space-y-4">
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">Full name<input type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="studio-field border-edge" /></label>
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">Email<input type="email" value={session?.user?.email || ""} disabled className="studio-field border-edge text-muted disabled:cursor-not-allowed" /><span className="font-normal text-muted">Email cannot be changed.</span></label>
                  <button type="button" onClick={handleSaveName} disabled={savingName} className="studio-primary">{savingName ? "Saving..." : "Save changes"}</button>
                </div>
              </section>
              <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
                <header className="studio-overview-card-header mb-5"><h2><LockKeyhole size={17} /> Change password</h2></header>
                {passwordSuccess && <p role="status" className="studio-analytics-notice mb-4 bg-good-wash text-good">{passwordSuccess}</p>}
                {passwordError && <p role="alert" className="studio-analytics-notice mb-4 bg-accent-wash text-accent-ink">{passwordError}</p>}
                <div className="space-y-4">
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="studio-field border-edge" /></label>
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">New password<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="studio-field border-edge" /></label>
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="studio-field border-edge" /></label>
                  <button type="button" onClick={handleSavePassword} disabled={savingPassword} className="studio-primary">{savingPassword ? "Updating..." : "Update password"}</button>
                </div>
              </section>
              <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
                <header className="studio-overview-card-header mb-4"><h2><Palette size={17} /> Appearance</h2></header>
                <p className="mb-4 text-sm text-muted">Choose how Meridian looks across your workspace.</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["light", "dark"] as const).map((mode) => { const Icon = mode === "light" ? Sun : Moon; return <button key={mode} type="button" aria-pressed={theme === mode} onClick={() => setTheme(mode)} className={`flex min-h-12 items-center gap-2 rounded-xl border px-4 text-sm font-semibold capitalize transition-colors ${theme === mode ? "border-[var(--studio-coral-edge)] bg-accent-wash text-accent-ink" : "border-edge text-ink hover:bg-sunken"}`}><Icon size={17} />{mode}</button>; })}
                </div>
              </section>
              <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
                <header className="studio-overview-card-header mb-4"><h2><Info size={17} /> App information</h2></header>
                <dl className="divide-y divide-edge text-sm">
                  <div className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted">App name</dt><dd className="font-medium text-ink">BYND Analytics Dashboard</dd></div>
                  <div className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted">Version</dt><dd className="font-medium text-ink">1.0.0</dd></div>
                  <div className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted">Meta App ID</dt><dd className="break-all font-medium text-ink">{process.env.NEXT_PUBLIC_META_APP_ID || "Configured"}</dd></div>
                  <div className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted">Database</dt><dd className="font-medium text-good">Connected</dd></div>
                </dl>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
