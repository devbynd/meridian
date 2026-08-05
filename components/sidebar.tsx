"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Check,
  Search,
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
  Menu,
  Megaphone,
  X,
} from "lucide-react";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === "admin";
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeClientId = searchParams.get("clientId");
  const [clients, setClients] = useState<any[]>([]);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [adsOpen, setAdsOpen] = useState(
    pathname === "/dashboard/ads" || pathname.startsWith("/dashboard/ads/"),
  );
  const [clientSearch, setClientSearch] = useState("");
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [uncontrolledMobileOpen, setUncontrolledMobileOpen] = useState(false);
  const isMobileOpen = mobileOpen ?? uncontrolledMobileOpen;

  const closeMobileNavigation = () => {
    onMobileClose?.();
    if (mobileOpen === undefined) setUncontrolledMobileOpen(false);
    setWorkspaceOpen(false);
    setClientSearch("");
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1200px)");
    const updateViewport = () => {
      setIsCompactViewport(mediaQuery.matches);
      if (!mediaQuery.matches) setUncontrolledMobileOpen(false);
    };

    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);

    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  const isCollapsed = collapsed && !isCompactViewport;

  useEffect(() => {
    if (!isCompactViewport || !isMobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isCompactViewport, isMobileOpen]);

  useEffect(() => {
    fetch("/api/clients")
      .then((res) => res.json())
      .then((data) => setClients(data.clients || []))
      .catch(() => setClients([]));
  }, []);

  useEffect(() => {
    if (
      pathname === "/dashboard/ads" ||
      pathname.startsWith("/dashboard/ads/")
    ) {
      setAdsOpen(true);
    }
  }, [pathname]);

  type NavChild = {
    label: string;
    href: string;
    children?: NavChild[];
  };

  const navItems: Array<{
    label: string;
    href: string;
    icon: typeof LayoutDashboard;
    activePaths?: string[];
    children?: NavChild[];
  }> = [
    {
      label: "Analytics",
      href: "/dashboard",
      icon: LayoutDashboard,
      activePaths: [
        "/dashboard",
        "/dashboard/performance",
        "/dashboard/audience",
        "/dashboard/report",
      ],
    },
    {
      label: "Traffic Acquisition",
      href: "/dashboard/traffic-acquisition",
      icon: BarChart3,
    },
    {
      label: "Ads",
      href: "/dashboard/ads/meta",
      icon: Megaphone,
      children: [
        { label: "Meta Ads", href: "/dashboard/ads/meta" },
        {
          label: "Google Ads",
          href: "/dashboard/ads/google",
          children: [
            { label: "Campaigns", href: "/dashboard/ads/google" },
            { label: "Keyword List", href: "/dashboard/ads/google/keywords" },
          ],
        },
        { label: "TikTok Ads", href: "/dashboard/ads/tiktok" },
      ],
    },
    { label: "Connections", href: "/dashboard/connections", icon: Link2 },
    { label: "Sync Logs", href: "/dashboard/sync-logs", icon: RefreshCcw },
  ];

  const managementItems = [
    { label: "All Clients", href: "/dashboard/clients", icon: FolderKanban },
    ...(isAdmin
      ? [{ label: "Users", href: "/dashboard/users", icon: Users }]
      : []),
    { label: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  const buildHref = (baseHref: string) => {
    if (
      !activeClientId ||
      baseHref === "/dashboard/clients" ||
      baseHref === "/dashboard/settings"
    ) {
      return baseHref;
    }
    return `${baseHref}?clientId=${activeClientId}`;
  };

  const filteredClients = clients.filter((client) =>
    client.name?.toLowerCase().includes(clientSearch.trim().toLowerCase()),
  );

  return (
    <>
      {mobileOpen === undefined && !isMobileOpen && (
        <button
          type="button"
          onClick={() => setUncontrolledMobileOpen(true)}
          aria-label="Open navigation"
          className="fixed left-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)] min-[1201px]:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      )}

      {isMobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] min-[1201px]:hidden"
        />
      )}

      <aside
        aria-hidden={isCompactViewport && !isMobileOpen}
        onClick={(event) => {
          if (isCompactViewport && (event.target as HTMLElement).closest("a")) {
            closeMobileNavigation();
          }
        }}
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-[var(--border-soft)] bg-[var(--card-bg)] shadow-xl transition-[width,transform] duration-300 min-[1201px]:z-40 min-[1201px]:h-full min-[1201px]:max-w-none min-[1201px]:translate-x-0 min-[1201px]:shadow-none ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${isCollapsed ? "min-[1201px]:w-20" : "min-[1201px]:w-56"}`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-6 z-50 hidden h-7 w-7 items-center justify-center rounded-md border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-muted)] shadow-md transition hover:scale-105 hover:bg-[var(--app-bg)] hover:text-[var(--text-main)] min-[1201px]:flex"
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={closeMobileNavigation}
          aria-label="Close navigation"
          className="absolute right-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--text-main)] min-[1201px]:hidden"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="px-4 py-5 border-b border-[var(--border-soft)]">
          {!isCollapsed && (
            <div className="mb-5">
              <h1 className="text-xl font-black tracking-[0.08em] leading-none">
                <span className="text-[var(--text-main)] font-black tracking-tight">
                  MERIDI
                </span>
                <span className="text-[var(--primary)] font-black tracking-tight">
                  AN
                </span>
              </h1>

              <div className="mt-1 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                <p className="text-xs text-[var(--text-muted)]">
                  Analytics Platform
                </p>
              </div>
            </div>
          )}

          <div>
            <div className="relative">
              <button
                onClick={() =>
                  setWorkspaceOpen((prev) => {
                    const nextOpen = !prev;
                    if (!nextOpen) setClientSearch("");
                    return nextOpen;
                  })
                }
                className={`w-full flex items-center transition ${
                  isCollapsed ? "justify-center" : "justify-between"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-lg bg-black flex items-center justify-center shrink-0 shadow-sm">
                    <Building2 className="w-5 h-5 text-white" />
                  </div>

                  {!isCollapsed && (
                    <div className="min-w-0 text-left">
                      <div className="flex items-center gap-1">
                        <p className="text-sm font-bold text-[var(--text-main)] truncate">
                          {clients.find((c) => c.id === activeClientId)?.name ||
                            "Select Workspace"}
                        </p>

                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[var(--text-muted)] transition ${
                            workspaceOpen ? "rotate-180" : ""
                          }`}
                        />
                      </div>

                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {clients.find((c) => c.id === activeClientId)?.assets
                          ?.length || 0}{" "}
                        assets
                      </p>
                    </div>
                  )}
                </div>
              </button>

              {workspaceOpen && (
                <div className="absolute left-0 top-full z-50 mt-3 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-lg min-[1201px]:left-full min-[1201px]:top-0 min-[1201px]:ml-4 min-[1201px]:mt-0 min-[1201px]:w-72">
                  <div className="p-3 border-b border-[var(--border-soft)]">
                    <label htmlFor="client-search" className="sr-only">
                      Search clients
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="client-search"
                        type="search"
                        value={clientSearch}
                        onChange={(event) =>
                          setClientSearch(event.target.value)
                        }
                        placeholder="Search clients..."
                        autoFocus
                        className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] py-2 pl-9 pr-3 text-xs text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                      />
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto py-1">
                    {filteredClients.map((client) => {
                      const isActive = activeClientId === client.id;

                      return (
                        <Link
                          key={client.id}
                          href={`/dashboard?clientId=${client.id}`}
                          onClick={() => {
                            setWorkspaceOpen(false);
                            setClientSearch("");
                          }}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl mx-1 transition ${
                            isActive
                              ? "bg-[var(--nav-active-bg)]"
                              : "hover:bg-[var(--nav-hover-bg)]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-[var(--primary)] flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4 text-white" />
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                                {client.name}
                              </p>

                              <p className="text-xs text-[var(--text-muted)] truncate">
                                {client.assets?.length > 0
                                  ? `${client.assets.length} asset${
                                      client.assets.length > 1 ? "s" : ""
                                    }`
                                  : "No assets"}
                              </p>
                            </div>
                          </div>

                          {isActive && (
                            <Check className="w-4 h-4 text-green-500 shrink-0" />
                          )}
                        </Link>
                      );
                    })}

                    {filteredClients.length === 0 && (
                      <div className="px-4 py-8 text-center">
                        <p className="text-xs font-semibold text-[var(--text-main)]">
                          {clients.length === 0
                            ? "No clients available"
                            : "No clients found"}
                        </p>
                        {clients.length > 0 && (
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            Try a different client name.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <Link
                    href="/dashboard/clients"
                    onClick={() => {
                      setWorkspaceOpen(false);
                      setClientSearch("");
                    }}
                    className="flex items-center gap-3 px-3 py-2.5 border-t border-[var(--border-soft)] hover:bg-[var(--nav-hover-bg)] transition"
                  >
                    <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>

                    <span className="text-xs font-medium text-[var(--text-main)]">
                      Manage Clients
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="px-3 py-4">
            {!isCollapsed && (
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider px-2 mb-2">
                Navigation
              </p>
            )}

            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const hasChildren = Boolean(item.children?.length);
                const isActive = hasChildren
                  ? pathname === "/dashboard/ads" ||
                    pathname.startsWith("/dashboard/ads/")
                  : item.activePaths
                    ? item.activePaths.includes(pathname)
                    : pathname === item.href;

                if (hasChildren) {
                  if (isCollapsed) {
                    return (
                      <Link
                        key={item.label}
                        href={buildHref(item.href)}
                        title={item.label}
                        className={`flex items-center justify-center rounded-lg px-2 py-3 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                      </Link>
                    );
                  }

                  return (
                    <div key={item.label}>
                      <button
                        type="button"
                        onClick={() => setAdsOpen((previous) => !previous)}
                        aria-expanded={adsOpen}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate text-left">
                          {item.label}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                            adsOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {adsOpen && (
                        <div className="ml-5 mt-1 space-y-1 border-l border-[var(--border-soft)] pl-3">
                          {item.children?.map((child) => {
                            if (child.children?.length) {
                              return (
                                <div key={child.label}>
                                  <div className="px-3 py-2 text-xs font-semibold text-[var(--text-muted)]">
                                    {child.label}
                                  </div>

                                  <div className="ml-3 space-y-1 border-l border-[var(--border-soft)] pl-3">
                                    {child.children.map((grandchild) => {
                                      const grandchildIsActive =
                                        pathname === grandchild.href ||
                                        (grandchild.href !==
                                          "/dashboard/ads/google" &&
                                          pathname.startsWith(
                                            `${grandchild.href}/`,
                                          ));

                                      return (
                                        <Link
                                          key={grandchild.label}
                                          href={buildHref(grandchild.href)}
                                          className={`block rounded-lg px-3 py-2 text-xs font-medium transition ${
                                            grandchildIsActive
                                              ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                                              : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                                          }`}
                                        >
                                          {grandchild.label}
                                        </Link>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            }

                            const childIsActive =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);

                            return (
                              <Link
                                key={child.label}
                                href={buildHref(child.href)}
                                className={`block rounded-lg px-3 py-2 text-xs font-medium transition ${
                                  childIsActive
                                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                                    : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                                }`}
                              >
                                {child.label}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.label}
                    href={buildHref(item.href)}
                    title={isCollapsed ? item.label : undefined}
                    className={`flex items-center rounded-lg text-sm font-medium transition ${
                      isCollapsed
                        ? "justify-center px-2 py-3"
                        : "gap-3 px-3 py-2.5"
                    } ${
                      isActive
                        ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="px-3 py-2">
            {!isCollapsed && (
              <p className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider px-2 mb-2">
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
                    title={isCollapsed ? item.label : undefined}
                    className={`flex items-center rounded-lg text-sm font-medium transition ${
                      isCollapsed
                        ? "justify-center px-2 py-3"
                        : "gap-3 px-3 py-2.5"
                    } ${
                      isActive
                        ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        <div className="shrink-0 px-3 py-4 border-t border-[var(--border-soft)]">
          <div
            className={`mb-2 ${isCollapsed ? "flex justify-center" : "flex items-center gap-2 px-2"}`}
            title={isCollapsed ? session?.user?.name || "User" : undefined}
          >
            <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-[var(--text-muted)]">
                {session?.user?.name?.charAt(0) || "U"}
              </span>
            </div>

            {!isCollapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                  {session?.user?.name}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Account Manager
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            title={isCollapsed ? "Log out" : undefined}
            className={`w-full rounded-lg text-sm text-[var(--text-muted)] hover:bg-[var(--nav-hover-bg)] hover:text-[var(--nav-hover-text)] transition flex items-center ${
              isCollapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5"
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}