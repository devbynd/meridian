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
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="text-3xl font-black text-gray-900 mb-2">BYND</div>
          <div className="text-gray-400 text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
       <Sidebar
                    collapsed={sidebarCollapsed}
                    onToggle={() => setSidebarCollapsed((prev) => !prev)}
                  />
          
                  <main
                    className={`flex-1 p-6 transition-all duration-300 ${
                      sidebarCollapsed ? "ml-20" : "ml-56"
                    }`}
                  >
        <div className="mb-6">
          <h1 className="text-lg font-black text-gray-900">
            Dashboard / <span className="text-gray-400 font-normal">Settings</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Manage your account settings</p>
        </div>

        {/* Profile Settings */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-4">Profile</h3>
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
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Email
            </label>
            <input
              type="email"
              value={session?.user?.email || ""}
              disabled
              className="w-full max-w-md border border-gray-100 rounded-lg px-4 py-2.5 text-sm bg-gray-50 text-gray-400 cursor-not-allowed"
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
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-4">Change Password</h3>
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
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="••••••••"
            />
          </div>
          <div className="mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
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
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-black text-gray-900 mb-4">App Information</h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <p className="text-xs text-gray-500">App Name</p>
              <p className="text-xs font-semibold text-gray-900">BYND Analytics Dashboard</p>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <p className="text-xs text-gray-500">Version</p>
              <p className="text-xs font-semibold text-gray-900">1.0.0</p>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-50">
              <p className="text-xs text-gray-500">Meta App ID</p>
              <p className="text-xs font-semibold text-gray-900">{process.env.NEXT_PUBLIC_META_APP_ID || "Configured"}</p>
            </div>
            <div className="flex justify-between items-center py-2">
              <p className="text-xs text-gray-500">Database</p>
              <p className="text-xs font-semibold text-green-600">Connected</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}