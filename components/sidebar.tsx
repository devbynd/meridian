"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronsUpDown,
  Check,
  Search,
  LayoutDashboard,
  PanelsTopLeft,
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
import { ThemeToggle } from "@/components/theme-provider";
import { StudioAvatar } from "@/components/studio-avatar";

let sidebarCollapsed = true;
const sidebarListeners = new Set<() => void>();

function subscribeToSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  return () => { sidebarListeners.delete(listener); };
}

function setSidebarCollapsed(update: SetStateAction<boolean>) {
  const next = typeof update === "function" ? update(sidebarCollapsed) : update;
  if (next === sidebarCollapsed) return;
  sidebarCollapsed = next;
  sidebarListeners.forEach((listener) => listener());
}

export function useSidebarCollapse() {
  const collapsed = useSyncExternalStore(
    subscribeToSidebar,
    () => sidebarCollapsed,
    () => true,
  );
  return [collapsed, setSidebarCollapsed] as const;
}

interface SidebarProps {
  workspaces?: { id: string; name: string }[];
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  headerTitle?: ReactNode;
  headerTabs?: ReactNode;
  headerActions?: ReactNode;
}

export default function Sidebar({
  workspaces,
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  headerTitle,
  headerTabs,
  headerActions,
}: SidebarProps) {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const isAdmin = (session?.user as any)?.role === "admin";
  const accountName = session?.user?.name?.trim() || "User";
  const accountInitials = accountName
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => name.charAt(0))
    .join("")
    .toUpperCase();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeClientId = searchParams.get("clientId");
  const [loadedClients, setClients] = useState<any[]>([]);
  const clients = workspaces ?? loadedClients;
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
    if (workspaces || status !== "authenticated") return;
    let active = true;
    fetchAnalytics(userId, "/api/clients")
      .then((res) => res.json())
      .then((data) => { if (active) setClients(data.clients || []); })
      .catch(() => { if (active) setClients([]); });
    return () => { active = false; };
  }, [workspaces, status, userId]);

  useEffect(() => {
    if (pathname === "/dashboard/ads" || pathname.startsWith("/dashboard/ads/")) {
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
    { label: "Client Overview", href: "/dashboard/client-overview", icon: PanelsTopLeft, activePaths: ["/dashboard", "/dashboard/client-overview"] },
    {
      label: "Analytics",
      href: "/dashboard/performance",
      icon: LayoutDashboard,
      activePaths: [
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
    ...(isAdmin ? [{ label: "Users", href: "/dashboard/users", icon: Users }] : []),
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

  const topbar = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pickerTrigger = useRef<HTMLElement | null>(null);
  const activeClient = clients.find((client) => client.id === activeClientId);
  const [searchPages, setSearchPages] = useState(false);

  function closePicker(restoreFocus = false) {
    setWorkspaceOpen(false);
    setClientSearch("");
    if (restoreFocus) pickerTrigger.current?.focus();
  }

  useEffect(() => {
    if (workspaceOpen) searchInput.current?.focus();
  }, [workspaceOpen]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return;
        event.preventDefault();
        if (!workspaceOpen) pickerTrigger.current = document.activeElement as HTMLElement | null;
        setSearchPages(true);
        setWorkspaceOpen(true);
        searchInput.current?.focus();
      }
      if (event.key === "Escape" && workspaceOpen) closePicker(true);
    }

    function handleOutside(event: PointerEvent) {
      if (workspaceOpen && event.target instanceof Node && !topbar.current?.contains(event.target))
        closePicker();
    }

    window.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [workspaceOpen]);

  function openPicker(event: React.MouseEvent<HTMLButtonElement>, includePages: boolean) {
    if (workspaceOpen && includePages === searchPages) {
      closePicker();
      return;
    }
    pickerTrigger.current = event.currentTarget;
    setSearchPages(includePages);
    setWorkspaceOpen(true);
    if (workspaceOpen) searchInput.current?.focus();
  }

  const highlighted = (item: (typeof navItems)[number]) =>
    item.children?.length
      ? pathname === "/dashboard/ads" || pathname.startsWith("/dashboard/ads/")
      : (item.activePaths?.includes(pathname) ?? pathname === item.href);

  const pageResults = [
    ...navItems.flatMap((item) =>
      item.children?.length
        ? item.children.flatMap(
            (child) =>
              child.children?.map((page) => ({
                ...page,
                label: `${child.label} ${page.label}`,
              })) ?? [child],
          )
        : [item],
    ),
    { label: "Performance", href: "/dashboard/performance" },
    { label: "Audience", href: "/dashboard/audience" },
    ...managementItems,
  ].filter((item) => item.label.toLowerCase().includes(clientSearch.trim().toLowerCase()));

  const renderAdLinks = (items: NavChild[]) =>
    items.map((item) =>
      item.children?.length ? (
        <div key={item.label}>
          <div className="px-3 pt-2 pb-1 text-xs font-medium text-muted">{item.label}</div>
          {renderAdLinks(item.children)}
        </div>
      ) : (
        <Link
          key={item.href}
          href={buildHref(item.href)}
          onClick={() => document.getElementById("studio-ads-menu")?.hidePopover?.()}
          className={`block rounded-lg px-3 py-2 text-sm ${pathname === item.href || (item.href !== "/dashboard/ads/google" && pathname.startsWith(`${item.href}/`)) ? "bg-accent-wash text-accent-ink" : "text-muted hover:bg-sunken hover:text-ink"}`}
        >
          {item.label}
        </Link>
      ),
    );

  return (
    <>
      {mobileOpen === undefined && !isMobileOpen && (
        <button
          type="button"
          onClick={() => setUncontrolledMobileOpen(true)}
          aria-label="Open navigation"
          className="studio-menu-trigger"
        >
          <Menu size={18} />
        </button>
      )}

      {isMobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
          className="fixed inset-0 z-40 bg-veil backdrop-blur-[1px] min-[1201px]:hidden"
        />
      )}

      <header ref={topbar} className="studio-topbar">
        <div className="studio-topbar-leading">
          {headerTitle ?? (
            <button
              type="button"
              onClick={(event) => openPicker(event, false)}
              aria-expanded={workspaceOpen && !searchPages}
              aria-controls={workspaceOpen ? "studio-workspace-picker" : undefined}
              className="studio-switcher"
            >
              {activeClient ? (
                <StudioAvatar name={activeClient.name} className="size-8" />
              ) : (
                <span className="studio-switcher-mark">
                  <Building2 size={15} />
                </span>
              )}
              <span className="truncate">{activeClient?.name || "Select workspace"}</span>
              <ChevronsUpDown size={15} className="ml-auto shrink-0 text-muted" />
            </button>
          )}
        </div>
        {headerTabs && <div className="studio-topbar-tabs">{headerTabs}</div>}
        <button
          type="button"
          onClick={(event) => openPicker(event, true)}
          aria-label="Search Meridian"
          aria-expanded={workspaceOpen && searchPages}
          aria-controls={workspaceOpen ? "studio-workspace-picker" : undefined}
          className="studio-search-trigger"
        >
          <Search size={17} className="shrink-0" />
          <span className="studio-search-label">Search pages and workspaces</span>
          <kbd className="studio-search-shortcut">⌘K</kbd>
        </button>
        {headerActions && <div className="studio-topbar-actions">{headerActions}</div>}
        <div className="studio-topbar-mobile-theme">
          <ThemeToggle />
        </div>
        {workspaceOpen && (
          <section
            id="studio-workspace-picker"
            aria-label={searchPages ? "Search Meridian" : "Choose workspace"}
            className={`studio-workspace-picker ${searchPages ? "studio-workspace-search" : ""}`}
          >
            <div className="border-b border-edge p-3">
              <label htmlFor="client-search" className="sr-only">
                {searchPages ? "Search pages and workspaces" : "Search workspaces"}
              </label>
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute top-3.5 left-3 text-muted"
                />
                <input
                  ref={searchInput}
                  id="client-search"
                  type="search"
                  value={clientSearch}
                  onChange={(event) => setClientSearch(event.target.value)}
                  placeholder={searchPages ? "Search pages and workspaces…" : "Search workspaces…"}
                  className="studio-field pl-9"
                />
              </div>
            </div>
            <div className="max-h-[min(52dvh,24rem)] overflow-y-auto p-2">
              {searchPages && pageResults.length > 0 && (
                <>
                  <p className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted">
                    Pages
                  </p>
                  {pageResults.map((item) => (
                    <Link
                      key={item.label}
                      href={buildHref(item.href)}
                      onClick={() => closePicker()}
                      className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-sunken"
                    >
                      {item.label}
                      <ArrowUpRight size={14} className="shrink-0 text-muted" />
                    </Link>
                  ))}
                </>
              )}
              {filteredClients.length > 0 && (
                <p className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted">
                  Workspaces
                </p>
              )}
              {filteredClients.map((client) => (
                <Link
                  key={client.id}
                  href={`/dashboard/client-overview?clientId=${client.id}`}
                  onClick={() => closePicker()}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${client.id === activeClientId ? "bg-accent-wash text-accent-ink" : "hover:bg-sunken"}`}
                >
                  <Building2 size={15} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{client.name}</span>
                  {client.id === activeClientId && <Check size={15} className="shrink-0" />}
                </Link>
              ))}
              {!filteredClients.length && (!searchPages || !pageResults.length) && (
                <p className="px-3 py-4 text-sm text-muted">
                  {clientSearch ? "No matching results." : "No workspaces available."}
                </p>
              )}
            </div>
            {!searchPages && (
              <Link
                href="/dashboard/clients"
                onClick={() => closePicker()}
                className="block rounded-b-[20px] border-t border-edge px-4 py-3 text-sm font-medium hover:bg-sunken"
              >
                Manage clients
              </Link>
            )}
          </section>
        )}
      </header>

      <aside
        className="studio-rail"
        data-compact={isCollapsed}
        data-open={isMobileOpen}
        inert={isCompactViewport && !isMobileOpen}
        aria-label="Meridian navigation"
        onClick={(event) => {
          if (isCompactViewport && event.target instanceof Element && event.target.closest("a"))
            closeMobileNavigation();
        }}
      >
        <div className="studio-rail-brand">
          <Link
            href={buildHref("/dashboard/client-overview")}
            className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight"
            aria-label="Meridian dashboard"
          >
            <span className="studio-mark" aria-hidden="true">
              M
            </span>
            <span className="studio-rail-label">Meridian</span>
          </Link>
          <button
            type="button"
            onClick={closeMobileNavigation}
            aria-label="Close navigation"
            className="studio-mobile-close"
          >
            <X size={19} />
          </button>
        </div>
        <nav id="studio-rail-navigation" className="studio-rail-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = highlighted(item);
            const className = `studio-rail-item ${active ? "studio-rail-active" : ""}`;
            return item.children?.length ? (
              <div key={item.label}>
                <button
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  aria-haspopup="true"
                  popoverTarget="studio-ads-menu"
                  className={`${className} studio-desktop-item`}
                >
                  <Icon size={18} />
                  <span className="studio-rail-label">{item.label}</span>
                </button>
                <div
                  id="studio-ads-menu"
                  popover="auto"
                  className="studio-ads-menu max-[1200px]:hidden"
                  aria-label="Ad platforms"
                >
                  <p className="px-3 pt-1 pb-2 text-xs font-semibold text-muted">Ad platforms</p>
                  {renderAdLinks(item.children)}
                </div>
                <button
                  type="button"
                  onClick={() => setAdsOpen((previous) => !previous)}
                  aria-expanded={adsOpen}
                  className={`${className} studio-mobile-item`}
                >
                  <Icon size={18} />
                  <span className="flex-1 text-left">{item.label}</span>
                  <ChevronDown size={15} />
                </button>
                {adsOpen && (
                  <div className="ml-4 border-l border-edge pl-2 min-[1201px]:hidden">
                    {renderAdLinks(item.children)}
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={item.label}
                href={buildHref(item.href)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "location" : undefined}
                className={className}
              >
                <Icon size={18} />
                <span className="studio-rail-label">{item.label}</span>
              </Link>
            );
          })}
          <div className="studio-rail-divider" />
          {managementItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/dashboard/clients" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "location" : undefined}
                className={`studio-rail-item ${active ? "studio-rail-active" : ""}`}
              >
                <Icon size={18} />
                <span className="studio-rail-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
          <button
            type="button"
            onClick={onToggle}
            className="studio-rail-collapse studio-desktop-item"
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
            aria-controls="studio-rail-navigation"
          >
            {isCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
        <div className="studio-rail-footer">
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            title="Log out"
            aria-label="Log out"
            className="studio-rail-item"
          >
            <LogOut size={18} />
            <span className="studio-rail-label">Log out</span>
          </button>
          <ThemeToggle variant="sidebar" />
          <Link
            href="/dashboard/settings"
            title={`Account settings for ${accountName}`}
            aria-label={`Account settings for ${accountName}`}
            className="studio-rail-item studio-desktop-item studio-rail-account"
          >
            <span className="studio-rail-account-avatar" aria-hidden="true">
              {accountInitials}
            </span>
            <span className="studio-rail-label font-semibold text-ink">{accountName}</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
