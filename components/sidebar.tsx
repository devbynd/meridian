"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Users,
  Link2,
  RefreshCcw,
  FolderKanban,
  Settings,
  ChevronLeft,
  ChevronRight,
  Building2,
  LogOut,
} from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { data: session } = useSession(); 
  const isAdmin = (session?.user as any)?.role === "admin";
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeClientId = searchParams.get("clientId");
  const [clients, setClients] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/clients")
      .then((res) => res.json())
      .then((data) => setClients(data.clients || []))
      .catch(() => setClients([]));
  }, []);

  const navItems = [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { label: "Performance", href: "/dashboard/performance", icon: BarChart3 },
    { label: "Audience", href: "/dashboard/audience", icon: Users },
    { label: "Connections", href: "/dashboard/connections", icon: Link2 },
    { label: "Sync Logs", href: "/dashboard/sync-logs", icon: RefreshCcw },
  ];

 const managementItems = isAdmin
  ? [
      { label: "All Clients", href: "/dashboard/clients", icon: FolderKanban },
      { label: "Users", href: "/dashboard/users", icon: Users },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ]
  : [];

  const buildHref = (baseHref: string) => {
    if (!activeClientId || baseHref === "/dashboard/clients" || baseHref === "/dashboard/settings") {
      return baseHref;
    }
    return `${baseHref}?clientId=${activeClientId}`;
  };

  return (
    <aside
      className={`fixed h-full bg-white border-r border-gray-100 flex flex-col z-40 transition-all duration-300 ${
        collapsed ? "w-20" : "w-56"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="absolute -right-3 top-6 w-7 h-7 rounded-md border border-gray-200 bg-white shadow-md flex items-center justify-center text-gray-500 hover:text-gray-800 hover:scale-105 transition z-50"
      >
        {collapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
      </button>

      <div className="px-4 py-5 border-b border-gray-100">
        <div className={`flex items-center ${collapsed ? "justify-center" : "justify-start gap-2"}`}>
          <div className="w-8 h-8 rounded bg-red-500 flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-black">BY</span>
          </div>
          {!collapsed && (
            <span className="font-black text-gray-900 text-sm truncate">BYND.Digital</span>
          )}
        </div>
      </div>

      <div className="px-3 py-4">
        {!collapsed && (
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">
            Navigation
          </p>
        )}

        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.label}
                href={buildHref(item.href)}
                title={collapsed ? item.label : undefined}
                className={`flex items-center rounded-lg text-sm font-medium transition ${
                  collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-red-50 text-red-600"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </div>

{isAdmin && (
      <div className="px-3 py-2">
        {!collapsed && (
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">
            Management
          </p>
        )}

        <div className="space-y-1">
          {managementItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.label}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center rounded-lg text-sm font-medium transition ${
                  collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-red-50 text-red-600"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </div>
)}

      <div className="px-3 py-2">
        {!collapsed && (
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-2">
            Clients
          </p>
        )}

        <div className="space-y-1">
          {clients.map((client) => {
            const isActive = pathname === "/dashboard" && activeClientId === client.id;

            return (
              <Link
                key={client.id}
                href={`/dashboard?clientId=${client.id}`}
                title={collapsed ? client.name : undefined}
                className={`rounded-lg flex items-center transition ${
                  collapsed ? "justify-center px-2 py-3" : "gap-3 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-red-50 text-red-600"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <div className="w-7 h-7 rounded bg-red-500 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-white" />
                </div>

                {!collapsed && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-gray-900 truncate">
                      {client.name}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      {client.assets?.length > 0
                        ? `${client.assets.length} asset${client.assets.length > 1 ? "s" : ""}`
                        : "No assets"}
                    </p>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto px-3 py-4 border-t border-gray-100">
        <div
          className={`mb-2 ${collapsed ? "flex justify-center" : "flex items-center gap-2 px-2"}`}
          title={collapsed ? session?.user?.name || "User" : undefined}
        >
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-gray-600">
              {session?.user?.name?.charAt(0) || "U"}
            </span>
          </div>

          {!collapsed && (
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-900 truncate">
                {session?.user?.name}
              </p>
              <p className="text-xs text-gray-400">Account Manager</p>
            </div>
          )}
        </div>

        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          title={collapsed ? "Log out" : undefined}
          className={`w-full rounded-lg text-sm text-gray-500 hover:bg-gray-50 transition flex items-center ${
            collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
          }`}
        >
          
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </aside>
  );
}