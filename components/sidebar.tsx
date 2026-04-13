"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Sidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();

  const navItems = [
    { label: "Overview", href: "/dashboard" },
    { label: "Performance", href: "/dashboard/performance" },
    { label: "Audience", href: "/dashboard/audience" },
    { label: "Connections", href: "/dashboard/connections" },
    { label: "Sync Logs", href: "/dashboard/sync-logs" },
  ];

 const managementItems = [
    { label: "All Clients", href: "/dashboard/clients" },
    { label: "Settings", href: "/dashboard/settings" },
  ];
  return (
    <aside className="w-56 bg-white border-r border-gray-100 flex flex-col fixed h-full">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-red-500 flex items-center justify-center">
            <span className="text-white text-xs font-black">BY</span>
          </div>
          <span className="font-black text-gray-900 text-sm">BYND.Digital</span>
        </div>
      </div>

      {/* Navigation */}
      <div className="px-3 py-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">Navigation</p>
        {navItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium mb-0.5 transition block ${
              pathname === item.href
                ? "bg-red-50 text-red-600"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      {/* Management */}
      <div className="px-3 py-2">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">Management</p>
        {managementItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium mb-0.5 text-gray-600 hover:bg-gray-50 transition block"
          >
            {item.label}
          </Link>
        ))}
      </div>

      {/* Clients */}
      <div className="px-3 py-2">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">Clients</p>
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50">
          <div className="w-6 h-6 rounded bg-red-500 flex items-center justify-center">
            <span className="text-white text-xs font-bold">BD</span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-900">BYND Digital</p>
            <p className="text-xs text-gray-400">Facebook</p>
          </div>
        </div>
      </div>

      {/* User */}
      <div className="mt-auto px-3 py-4 border-t border-gray-100">
        <div className="flex items-center gap-2 px-2 mb-2">
          <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center">
            <span className="text-xs font-bold text-gray-600">
              {session?.user?.name?.charAt(0)}
            </span>
          </div>
          <div>
            <p className="text-xs font-semibold text-gray-900">{session?.user?.name}</p>
            <p className="text-xs text-gray-400">Account Manager</p>
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full text-left px-3 py-2 rounded-lg text-sm text-gray-500 hover:bg-gray-50 transition"
        >
          → Log out
        </button>
      </div>
    </aside>
  );
}