"use client";

import { fetchAnalytics, clearDashboardCache } from "@/lib/analytics-request-cache";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import ClientsSkeleton from "@/components/skeletons/ClientsSkeleton";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { StudioAvatar } from "@/components/studio-avatar";
import {
  ClientOverviewCards,
  useClientSources,
  type ClientSource,
} from "@/components/studio-client-overview";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";

const CLIENT_PAGE_SIZE_OPTIONS = [10, 25, 50];
const DEFAULT_CLIENT_PAGE_SIZE = 10;

const platformName: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  ads: "Meta Ads",
  ga4: "GA4",
  google_ads: "Google Ads",
  tiktok_ads: "TikTok Ads",
};
const platformMark: Record<string, string> = {
  facebook: "f",
  instagram: "ig",
  ads: "M",
  ga4: "GA",
  google_ads: "G",
  tiktok_ads: "T",
};

function sourceHealth(source: ClientSource) {
  if (source.health) return source.health;
  if (source.status && source.status !== "active") return "attention";
  const expiration = source.token?.expiresAt ? Date.parse(source.token.expiresAt) : null;
  if (expiration !== null && expiration < Date.now()) return "expired";
  if (expiration !== null && expiration - Date.now() < 7 * 86400000) return "attention";
  return source.token ? "healthy" : "unknown";
}

const healthPresentation = {
  expired: { label: "Expired", className: "bg-accent-wash text-accent-ink" },
  attention: { label: "Needs attention", className: "bg-warning-wash text-warning" },
  healthy: { label: "Healthy", className: "bg-good-wash text-good" },
  unknown: { label: "Unverified", className: "bg-sunken text-muted" },
};

function SourceStatus({ source }: { source: ClientSource }) {
  const { label, className } = healthPresentation[sourceHealth(source)];
  return <span className={`studio-source-status ${className}`}>{label}</span>;
}

function clientHealth(assets: ClientSource[] = []) {
  if (assets.some((source) => sourceHealth(source) === "expired"))
    return { label: "Needs reconnect", color: "bg-coral", issue: true };
  if (assets.some((source) => sourceHealth(source) === "attention"))
    return { label: "Needs attention", color: "bg-warning", issue: true };
  if (!assets.length) return { label: "No sources", color: "bg-outline", issue: false };
  if (assets.some((source) => sourceHealth(source) === "unknown"))
    return { label: "Unverified", color: "bg-outline", issue: false };
  return { label: "Healthy", color: "bg-good", issue: false };
}

function ClientsPageContent() {
  const { status, data: session } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";
  const router = useRouter();
  const searchParams = useSearchParams();

  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [searchQuery, setSearchQuery] = useState("");
  const [clientFilter, setClientFilter] = useState<"all" | "active" | "paused" | "issues" | "archived">("all");
  const [changingStatus, setChangingStatus] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_CLIENT_PAGE_SIZE);

  const [editingClient, setEditingClient] = useState<any | null>(null);
  const [editClientName, setEditClientName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const editor = useRef<HTMLDialogElement>(null);
  const archiveDialog = useRef<HTMLDialogElement>(null);
  const facebookConnectStarted = useRef(false);
  const [archiveTarget, setArchiveTarget] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (archiveTarget) archiveDialog.current?.showModal();
  }, [archiveTarget]);

  useEffect(() => {
    const dialog = editor.current;
    if (!dialog) return;
    if (editingClient && !dialog.open) dialog.showModal();
    if (!editingClient && dialog.open) dialog.close();
  }, [editingClient]);

  const connected = searchParams.get("connected");
  const connectedClientId = searchParams.get("clientId");

  const successMessage = useMemo(() => {
    if (connected === "facebook") {
      return "Facebook connected successfully. Linked Instagram was also added if available.";
    }
    return "";
  }, [connected]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchClients();
      const refreshAfterConnect = () => {
        if (facebookConnectStarted.current) {
          void fetchClients(true);
        }
      };
      window.addEventListener("focus", refreshAfterConnect);
      return () => window.removeEventListener("focus", refreshAfterConnect);
    }
  }, [status, isAdmin, userId]);

  const fetchClients = async (refresh = false) => {
    if (refresh) clearDashboardCache();
    const res = await fetchAnalytics(userId, isAdmin ? "/api/clients?includeArchived=1" : "/api/clients");
    const data = await res.json();
    setClients(data.clients || []);
    setLoading(false);
  };

  const visibleClients = clients.filter((client) => client.status !== "archived");
  const matchesSearch = (client: { name: string }) =>
    client.name.toLowerCase().includes(searchQuery.toLowerCase());
  const matchingClients = visibleClients.filter(matchesSearch);
  const archivedClients = clients.filter((client) => client.status === "archived" && matchesSearch(client));
  const counts = {
    all: matchingClients.length,
    archived: archivedClients.length,
    active: matchingClients.filter((client) => client.status === "active").length,
    paused: matchingClients.filter((client) => client.status === "paused").length,
    issues: matchingClients.filter((client) => clientHealth(client.assets).issue).length,
  };
  const filteredClients = clientFilter === "archived" ? archivedClients : matchingClients.filter(
    (client) =>
      clientFilter === "all" ||
      (clientFilter === "issues"
        ? clientHealth(client.assets).issue
        : client.status === clientFilter),
  );
  const totalPages = Math.max(1, Math.ceil(filteredClients.length / pageSize));
  const activePage = Math.min(page, totalPages);
  const pageStartIndex = filteredClients.length ? (activePage - 1) * pageSize : 0;
  const pageEndIndex = Math.min(pageStartIndex + pageSize, filteredClients.length);
  const currentClients = filteredClients.slice(pageStartIndex, pageEndIndex);

  const paginationItems = useMemo(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
    const pages = new Set([1, totalPages, activePage, activePage - 1, activePage + 1]);
    if (activePage <= 4) [2, 3, 4, 5].forEach((item) => pages.add(item));
    if (activePage >= totalPages - 3)
      [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1].forEach((item) =>
        pages.add(item),
      );
    const sorted = Array.from(pages)
      .filter((item) => item >= 1 && item <= totalPages)
      .sort((a, b) => a - b);
    return sorted.flatMap((item, index) =>
      index > 0 && item - sorted[index - 1] > 1 ? (["ellipsis", item] as const) : [item],
    );
  }, [activePage, totalPages]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const handleAddClient = async () => {
    if (!newClientName.trim()) {
      setError("Please enter a client name");
      return;
    }

    setAdding(true);
    setError("");

    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newClientName }),
    });

    const data = await res.json();

    if (data.error) {
      setError(data.error);
    } else {
      setNewClientName("");
      setShowForm(false);
      fetchClients(true);
    }

    setAdding(false);
  };
  const openEditModal = (client: any) => {
    setEditingClient(client);
    setEditClientName(client.name);
  };

  const handleSaveEdit = async () => {
    if (!editingClient) return;

    try {
      setSavingEdit(true);

      const res = await fetch(`/api/clients/${editingClient.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: editClientName,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update client");
      }

      setEditingClient(null);

      fetchClients(true);
    } catch (err) {
      console.error(err);
      setError("Failed to update client");
    } finally {
      setSavingEdit(false);
    }
  };
  const changeArchiveStatus = async (client: { id: string; name: string }, archive: boolean) => {
    if (!isAdmin || changingStatus) return;

    setChangingStatus(true);
    setError("");
    setNotice("");
    const nextStatus = archive ? "archived" : "active";
    try {
      const res = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Unable to update client status. Please try again.");
      clearDashboardCache();
      setClients((previous) => previous.map((item) =>
        item.id === client.id ? { ...item, status: nextStatus } : item,
      ));
      setNotice(archive
        ? `${client.name} archived. Select Archived to restore this client.`
        : `${client.name} restored. Syncing is enabled again.`);
      if (archive && connectedClientId === client.id) router.replace("/dashboard/clients");
    } catch {
      setError("Unable to update client status. Please try again.");
    } finally {
      setChangingStatus(false);
    }
  };

  const handleDeleteClient = async (id: string) => {
    const confirmed = confirm(
      "This will permanently delete this client and all related data. Continue?",
    );

    if (!confirmed) return;

    const res = await fetch(`/api/clients/${id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to delete client");
      return;
    }

    fetchClients(true);
  };

  const handleRemoveAsset = async (assetId: string) => {
    if (!editingClient) return;

    const confirmed = confirm(
      "Remove this asset from this client? This will stop showing its data in the dashboard.",
    );

    if (!confirmed) return;

    try {
      const res = await fetch(`/api/clients/${editingClient.id}/assets/${assetId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to remove asset");
        return;
      }

      const updatedAssets = editingClient.assets.filter((asset: any) => asset.id !== assetId);

      setEditingClient({
        ...editingClient,
        assets: updatedAssets,
      });

      fetchClients(true);
    } catch {
      setError("Failed to remove asset");
    }
  };

  const selectedClient =
    currentClients.find((client) => client.id === selectedClientId) ??
    currentClients.find((client) => client.id === connectedClientId) ??
    currentClients[0];
  const extraSources = useClientSources(clientFilter === "archived" ? undefined : selectedClient?.id);
  const sources: ClientSource[] = [...(selectedClient?.assets ?? []), ...extraSources];
  const expiredSources = sources.filter((source) => sourceHealth(source) === "expired");
  const reconnectFacebook = expiredSources.length === 1 && expiredSources[0].platform === "facebook";
  const markFacebookConnectStarted = () => { facebookConnectStarted.current = true; };
  const hasFacebook = sources.some((source) => source.platform === "facebook");

  if (status === "loading" || loading) {
    return <ClientsSkeleton />;
  }

  const addClientButton = (
    <button
      type="button"
      onClick={() => setShowForm(!showForm)}
      aria-expanded={showForm}
      className="studio-primary"
    >
      <Plus size={17} />
      New client
    </button>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        workspaces={visibleClients}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        headerTitle={
          <h1 className="studio-home-title">
            Clients <span>{visibleClients.length}</span>
          </h1>
        }
        headerActions={addClientButton}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-clients-page">
          <div className="studio-compact-toolbar justify-end">{addClientButton}</div>

          {(notice || successMessage) && (
            <p role="status" className="mb-4 rounded-xl bg-good-wash px-4 py-3 text-sm text-good">
              {notice || successMessage}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-accent-wash px-4 py-3 text-sm text-accent-ink"
            >
              {error}
            </p>
          )}
          {showForm && (
            <form
              className="studio-tile mb-5 p-5"
              onSubmit={(event) => {
                event.preventDefault();
                if (!adding) void handleAddClient();
              }}
            >
              <label htmlFor="new-client" className="mb-2 block text-sm font-semibold">
                Client name
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="new-client"
                  className="studio-field flex-1"
                  value={newClientName}
                  onChange={(event) => setNewClientName(event.target.value)}
                  placeholder="Company name"
                />
                <button type="submit" disabled={adding} className="studio-primary">
                  {adding ? "Adding…" : "Add client"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="studio-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="studio-client-grid">
            <section aria-label="Client directory" className="studio-tile studio-client-directory">
              <div className="studio-client-directory-tools">
                <div className="studio-segments studio-client-filters" aria-label="Filter clients">
                  {(
                    [
                      ["all", "All"],
                      ["active", "Active"],
                      ["paused", "Paused"],
                      ["issues", "Issues"],
                      ["archived", "Archived"],
                    ] as const
                  )
                    .filter(([key]) => key === "archived" ? isAdmin : key !== "paused" || counts.paused > 0)
                    .map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        aria-pressed={clientFilter === key}
                        onClick={() => {
                          setClientFilter(key);
                          setNotice("");
                          setPage(1);
                        }}
                      >
                        {label} {counts[key]}
                      </button>
                    ))}
                </div>
                <div className="relative">
                  <Search
                    size={15}
                    className="pointer-events-none absolute top-3 left-3 text-muted"
                  />
                  <input
                    type="search"
                    aria-label="Search clients"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Filter clients…"
                    className="studio-field pl-9"
                  />
                </div>
              </div>
              <ul className="studio-client-list">
                {currentClients.map((client) => {
                  const health = client.status === "archived"
                    ? { label: "Archived", color: "bg-outline" }
                    : clientHealth(client.assets);
                  return (
                    <li key={client.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedClientId(client.id)}
                        aria-pressed={client.id === selectedClient?.id}
                        className="studio-client-row"
                      >
                        <StudioAvatar
                          name={client.name}
                          single
                          className="studio-client-row-avatar"
                        />
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate">{client.name}</strong>
                          <span className="studio-client-health">
                            <i className={health.color} />
                            {health.label} · {client.assets?.length || 0} Meta sources
                          </span>
                        </span>
                        <ChevronRight size={15} className="shrink-0 text-muted" />
                      </button>
                    </li>
                  );
                })}
                {!currentClients.length && (
                  <li className="px-4 py-6 text-sm text-muted">
                    {clients.length ? "No clients match this filter." : "No clients yet."}
                  </li>
                )}
              </ul>
              {filteredClients.length > pageSize && (
                <footer className="space-y-3 border-t border-edge p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      Showing {pageStartIndex + 1}–{pageEndIndex} of {filteredClients.length}
                    </span>
                    <label className="flex items-center gap-1.5">
                      Rows{" "}
                      <select
                        value={pageSize}
                        onChange={(event) => {
                          setPageSize(Number(event.target.value));
                          setPage(1);
                        }}
                        className="rounded-md border border-edge bg-canvas p-1 text-ink"
                      >
                        {CLIENT_PAGE_SIZE_OPTIONS.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-1" aria-label="Client pages">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={activePage === 1}
                      onClick={() => setPage(activePage - 1)}
                      className="client-page-button"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    {paginationItems.map((item, index) =>
                      item === "ellipsis" ? (
                        <span key={`ellipsis-${index}`} className="px-1 text-xs text-muted">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          aria-label={`Page ${item}`}
                          aria-current={activePage === item ? "page" : undefined}
                          onClick={() => setPage(item)}
                          className="client-page-button"
                        >
                          {item}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={activePage === totalPages}
                      onClick={() => setPage(activePage + 1)}
                      className="client-page-button"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </footer>
              )}
            </section>

            {selectedClient && isAdmin && selectedClient.status === "archived" ? (
              <section className="studio-tile studio-client-profile self-start">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold">{selectedClient.name}</h2>
                    <p className="mt-1 text-sm text-muted">Archived. History is saved and syncing is off.</p>
                  </div>
                  <button type="button" className="studio-secondary" disabled={changingStatus}
                    onClick={() => void changeArchiveStatus(selectedClient, false)}>
                    <ArchiveRestore size={15} />
                    Restore client
                  </button>
                </div>
              </section>
            ) : selectedClient ? (
              <div className="studio-client-detail">
                <section
                  className="studio-tile studio-client-profile"
                  aria-labelledby="selected-client-name"
                >
                  <header className="studio-client-profile-header">
                    <div className="flex min-w-0 items-center gap-3">
                      <StudioAvatar
                        name={selectedClient.name}
                        single
                        className="studio-client-profile-avatar"
                      />
                      <div className="min-w-0">
                        <h2 id="selected-client-name">{selectedClient.name}</h2>
                        <p>
                          <span className="capitalize">{selectedClient.status}</span> · Client since{" "}
                          {new Date(selectedClient.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="studio-secondary"
                        onClick={() => openEditModal(selectedClient)}
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                      <Link
                        href={`/dashboard/client-overview?clientId=${selectedClient.id}`}
                        className="studio-primary"
                      >
                        Open dashboard
                        <ArrowUpRight size={15} />
                      </Link>
                    </div>
                  </header>

                  {expiredSources.length > 0 && (
                    <div className="studio-client-reconnect" role="status">
                      <CircleAlert size={20} />
                      <p>
                        <strong>Reconnect required.</strong> Authorization expired for{" "}
                        {expiredSources.map((source) => source.assetName).join(", ")}.
                      </p>
                      <a
                        href={
                          reconnectFacebook
                            ? `/api/meta/connect?clientId=${selectedClient.id}`
                            : `/dashboard/connections?clientId=${selectedClient.id}`
                        }
                        className="studio-primary studio-accent-action"
                        target={reconnectFacebook ? "_blank" : undefined}
                        rel="noopener"
                        onClick={reconnectFacebook ? markFacebookConnectStarted : undefined}
                      >
                        {reconnectFacebook
                          ? "Reconnect Facebook"
                          : "Reconnect sources"}
                        <ArrowUpRight size={14} />
                      </a>
                    </div>
                  )}

                  <div className="studio-client-source-section" aria-labelledby="client-sources">
                    <h3 id="client-sources">
                      <Link2 size={16} />
                      Connected sources <span>{sources.length}</span>
                    </h3>
                    {sources.length ? (
                      <ul className="studio-client-sources">
                        {sources.map((source) => (
                          <li key={source.id} data-expired={sourceHealth(source) === "expired"}>
                            <div className="studio-source-heading">
                              <span
                                className={`studio-channel-badge studio-platform-${source.platform}`}
                              >
                                {platformMark[source.platform] ??
                                  source.platform.slice(0, 2).toUpperCase()}
                              </span>
                              <strong>{platformName[source.platform] ?? source.platform}</strong>
                              <SourceStatus source={source} />
                            </div>
                            <p className="truncate" title={source.assetName}>
                              {source.assetName}
                            </p>
                            <div className="studio-source-sync">
                              <span>Last sync</span>
                              {source.latestSync ? (
                                <time dateTime={source.latestSync}>
                                  {new Date(source.latestSync).toLocaleString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    hour: "numeric",
                                    minute: "2-digit",
                                  })}
                                </time>
                              ) : (
                                <span>Never synced</span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="studio-overview-empty">No sources connected yet.</p>
                    )}
                    <div className="studio-add-source">
                      <span>
                        <Plus size={16} />
                        Add a source
                      </span>
                      <a
                        href={`/api/meta/connect?clientId=${selectedClient.id}`}
                        className="studio-secondary"
                        target="_blank"
                        rel="noopener"
                        title="Open Facebook authorization in a new tab"
                        onClick={markFacebookConnectStarted}
                      >
                        {hasFacebook ? "Reconnect Facebook" : "Connect Facebook"}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                      <Link
                        href={`/dashboard/connections?clientId=${selectedClient.id}`}
                        className="studio-secondary"
                      >
                        Manage connections
                        <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  </div>
                </section>

                <ClientOverviewCards
                  clientId={selectedClient.id}
                  assets={sources}
                  isAdmin={isAdmin}
                />

                {isAdmin && (
                  <section
                    className="studio-tile studio-client-danger"
                    aria-labelledby="client-danger-title"
                  >
                    <h3 id="client-danger-title">
                      <CircleAlert size={17} />
                      Danger zone<span>Admins only</span>
                    </h3>
                    <div className="studio-client-danger-action">
                      <div>
                        <strong>Archive client</strong>
                        <p>Hides the client from lists and stops syncing. You can restore the client and its history anytime.</p>
                      </div>
                      <button
                        type="button"
                        className="studio-secondary"
                        disabled={changingStatus}
                        onClick={() => setArchiveTarget(selectedClient)}
                      >
                        <Archive size={15} />
                        Archive
                      </button>
                    </div>
                    <div className="studio-client-danger-action">
                      <div>
                        <strong>Delete permanently</strong>
                        <p>Erases the client and its history. You’ll be asked to confirm.</p>
                      </div>
                      <button
                        type="button"
                        className="studio-secondary studio-client-delete"
                        disabled={changingStatus}
                        onClick={() => void handleDeleteClient(selectedClient.id)}
                      >
                        <Trash2 size={15} />
                        Delete client…
                      </button>
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <div className="studio-tile grid min-h-56 place-items-center p-6 text-center">
                <div>
                  <Building2 size={25} className="mx-auto mb-3 text-muted" />
                  <h2 className="font-semibold">No client selected</h2>
                  <p className="mt-1 text-sm text-muted">Choose a client to see its details.</p>
                </div>
              </div>
            )}
          </div>

          <dialog
            ref={archiveDialog}
            className="studio-edit-dialog"
            aria-labelledby="archive-client-title"
            aria-describedby="archive-client-description"
            onClose={() => setArchiveTarget(null)}
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken">
                <Archive size={19} aria-hidden="true" />
              </span>
              <h2 id="archive-client-title" className="min-w-0 break-words text-xl font-semibold tracking-tight">
                Archive {archiveTarget?.name}?
              </h2>
            </div>
            <p id="archive-client-description" className="mt-4 text-sm leading-relaxed text-muted">
              This client will disappear from workspace lists and stop syncing. You can restore
              the client and its history anytime from <strong>All Clients → Archived</strong>.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-edge pt-4">
              <button type="button" className="studio-secondary" onClick={() => archiveDialog.current?.close()}>
                Cancel
              </button>
              <button
                type="button"
                className="studio-primary"
                disabled={!archiveTarget || changingStatus}
                onClick={() => {
                  if (!archiveTarget) return;
                  archiveDialog.current?.close();
                  void changeArchiveStatus(archiveTarget, true);
                }}
              >
                Archive client
              </button>
            </div>
          </dialog>

          <dialog
            ref={editor}
            className="studio-edit-dialog"
            aria-labelledby="edit-client-title"
            onClose={() => setEditingClient(null)}
          >
            {editingClient && (
              <>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="edit-client-title" className="text-xl font-semibold tracking-tight">
                    Edit client
                  </h2>
                  <button
                    type="button"
                    className="studio-secondary size-10 px-0"
                    aria-label="Close"
                    onClick={() => setEditingClient(null)}
                  >
                    <X size={17} />
                  </button>
                </div>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!savingEdit) void handleSaveEdit();
                  }}
                >
                  <label htmlFor="edit-client-name" className="mb-2 block text-sm font-medium">
                    Client name
                  </label>
                  <input
                    id="edit-client-name"
                    value={editClientName}
                    onChange={(event) => setEditClientName(event.target.value)}
                    className="studio-field"
                  />
                  <div className="mt-6">
                    <header className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">Connected sources</h3>
                      <a
                        href={`/api/meta/connect?clientId=${editingClient.id}`}
                        className="studio-tile-link"
                      >
                        <Plus size={15} />
                        Add source
                      </a>
                    </header>
                    {editingClient.assets?.length ? (
                      <ul className="divide-y divide-edge border-y border-edge">
                        {editingClient.assets.map((source: ClientSource) => (
                          <li
                            key={source.id}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium">{source.assetName}</p>
                              <p className="text-xs text-muted capitalize">
                                {platformName[source.platform] ?? source.platform}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveAsset(source.id)}
                              className="shrink-0 text-xs font-semibold text-accent-ink hover:underline"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted">No sources connected yet.</p>
                    )}
                  </div>
                  <footer className="mt-6 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingClient(null)}
                      className="studio-secondary"
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={savingEdit} className="studio-primary">
                      {savingEdit ? "Saving…" : "Save changes"}
                    </button>
                  </footer>
                </form>
              </>
            )}
          </dialog>
        </div>
      </main>
    </div>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<ClientsSkeleton />}>
      <ClientsPageContent />
    </Suspense>
  );
}
