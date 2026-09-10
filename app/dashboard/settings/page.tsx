"use client";

import Sidebar from "@/components/sidebar";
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
      const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
      const [theme, setTheme] = useState("light");


  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (session?.user?.name) {
      setName(session.user.name);
    }
  }, [session]);
useEffect(() => {
  const savedTheme = localStorage.getItem("theme") || "light";

  setTheme(savedTheme);
  document.documentElement.setAttribute("data-theme", savedTheme);
}, []);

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
      <div className="min-h-screen flex items-center justify-center bg-[var(--card-bg)]">
        <div className="text-center">
          <div className="text-3xl font-black text-[var(--text-main)] mb-2">BYND</div>
          <div className="text-[var(--text-muted)] text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
<div className="flex min-h-screen bg-[var(--app-bg)]">       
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
          <h1 className="text-lg font-black text-[var(--text-main)]">
            Dashboard / <span className="text-[var(--text-muted)] font-normal">Settings</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">Manage your account settings</p>
        </div>

        {/* Profile Settings */}
        <div className="bg-[var(--card-bg)] rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-4">Profile</h3>
          {nameSuccess && (
            <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2 mb-3">
              <p className="text-green-600 text-xs">{nameSuccess}</p>
            </div>
          )}
          {nameError && (
            <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2 mb-3">
              <p className="text-red-600 text-xs">{nameError}</p>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">
              Email
            </label>
            <input
              type="email"
              value={session?.user?.email || ""}
              disabled
              className="w-full max-w-md border border-gray-100 rounded-lg px-4 py-2.5 text-sm bg-[var(--app-bg)] text-[var(--text-muted)] cursor-not-allowed"
            />
            <p className="text-xs text-gray-300 mt-1">Email cannot be changed</p>
          </div>
          <button
            onClick={handleSaveName}
            disabled={savingName}
            className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition disabled:opacity-50"
          >
            {savingName ? "Saving..." : "Save Changes"}
          </button>
        </div>

        {/* Password Settings */}
        <div className="bg-[var(--card-bg)] rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-4">Change Password</h3>
          {passwordSuccess && (
            <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2 mb-3">
              <p className="text-green-600 text-xs">{passwordSuccess}</p>
            </div>
          )}
          {passwordError && (
            <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2 mb-3">
              <p className="text-red-600 text-xs">{passwordError}</p>
            </div>
          )}
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-[var(--text-main)] focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-[var(--text-main)]focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5 uppercase tracking-wide">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-[var(--text-main)]focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="••••••••"
            />
          </div>
          <button
            onClick={handleSavePassword}
            disabled={savingPassword}
            className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition disabled:opacity-50"
          >
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>

        {/* App Info */}
        <div className="bg-[var(--card-bg)] rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-4">App Information</h3>
          <div className="space-y-2">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-gray-50">
              <p className="text-xs text-[var(--text-muted)]">App Name</p>
              <p className="text-xs font-semibold text-[var(--text-main)]">BYND Analytics Dashboard</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-gray-50">
              <p className="text-xs text-[var(--text-muted)]">Version</p>
              <p className="text-xs font-semibold text-[var(--text-main)]">1.0.0</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2 border-b border-gray-50">
              <p className="text-xs text-[var(--text-muted)]">Meta App ID</p>
              <p className="text-xs font-semibold text-[var(--text-main)]">{process.env.NEXT_PUBLIC_META_APP_ID || "Configured"}</p>
            </div>
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between py-2">
              <p className="text-xs text-[var(--text-muted)]">Database</p>
              <p className="text-xs font-semibold text-green-600">Connected</p>
            </div>
          </div>

          
        </div>
     <div className="bg-[var(--card-bg)] rounded-xl border border-gray-100 shadow-sm p-5 mt-6">
  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">Appearance</h3>
  <p className="text-xs text-[var(--text-muted)] mb-5">
    Choose how Meridian looks across your workspace.
  </p>

  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    {[
      {
        id: "light",
        name: "Meridian Light",
        description: "Clean white interface with BYND red accents.",
        colors: ["#FFFFFF", "#F5F5F5", "#EF4444", "#1A0A2E"],
      },
      {
        id: "dark",
        name: "Meridian Dark",
        description: "Dark dashboard view for focused analysis.",
        colors: ["#1A0A2E", "#111827", "#EF4444", "#FFFFFF"],
      },
      {
        id: "bynd-red",
        name: "BYND Red",
        description: "Stronger red accent across key actions.",
        colors: ["#FFFFFF", "#FFF1F1", "#FF5851", "#1D1C20"],
      },
      {
        id: "bynd-purple",
        name: "BYND Purple",
        description: "Deep purple interface with refined contrast.",
        colors: ["#FFFFFF", "#F8F5FB", "#6B2D8B", "#1A0A2E"],
      },
    ].map((item) => {
      const isActive = theme === item.id;

      const handleThemeChange = (newTheme: string) => {
  setTheme(newTheme);
  localStorage.setItem("theme", newTheme);
  document.documentElement.setAttribute("data-theme", newTheme);
};
      return (
        <button
          key={item.id}
          onClick={() => handleThemeChange(item.id)}
          className={`text-left rounded-xl border p-4 transition hover:shadow-sm ${
            isActive
              ? "border-red-500 ring-2 ring-red-100"
              : "border-gray-200 hover:border-gray-300"
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <p className="text-sm font-bold text-[var(--text-main)]">{item.name}</p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {item.description}
              </p>
            </div>

            {isActive && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-red-500">
                Active
              </span>
            )}
          </div>

          <div className="flex overflow-hidden rounded-lg border border-gray-100 h-8">
            {item.colors.map((color) => (
              <div
                key={color}
                className="flex-1"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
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
