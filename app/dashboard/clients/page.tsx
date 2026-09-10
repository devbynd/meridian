"use client";

import Sidebar from "@/components/sidebar";
import ClientsSkeleton from "@/components/skeletons/ClientsSkeleton";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Suspense } from "react";

const CLIENT_PAGE_SIZE_OPTIONS = [10, 25, 50];
const DEFAULT_CLIENT_PAGE_SIZE = 10;

function ClientsPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_CLIENT_PAGE_SIZE);

  const [editingClient, setEditingClient] = useState<any | null>(null);
const [editClientName, setEditClientName] = useState("");
const [savingEdit, setSavingEdit] = useState(false);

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
    }
  }, [status]);

  const fetchClients = async () => {
    const res = await fetch("/api/clients");
    const data = await res.json();
    setClients(data.clients || []);
    setLoading(false);
  };

  const filteredClients = clients.filter((client) =>
    client.name.toLowerCase().includes(searchQuery.toLowerCase())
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
      [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1].forEach((item) => pages.add(item));
    const sorted = Array.from(pages).filter((item) => item >= 1 && item <= totalPages).sort((a, b) => a - b);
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
      fetchClients();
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
        status: editingClient.status,
      }),
    });

    if (!res.ok) {
      throw new Error("Failed to update client");
    }

    setEditingClient(null);

    fetchClients();
  } catch (err) {
    console.error(err);
    setError("Failed to update client");
  } finally {
    setSavingEdit(false);
  }
};
  const handleDeleteClient = async (id: string) => {
    const confirmed = confirm(
      "This will permanently delete this client and all related data. Continue?"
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

    fetchClients();
  };

  const handleRemoveAsset = async (assetId: string) => {
  if (!editingClient) return;

  const confirmed = confirm(
    "Remove this asset from this client? This will stop showing its data in the dashboard."
  );

  if (!confirmed) return;

  try {
    const res = await fetch(
      `/api/clients/${editingClient.id}/assets/${assetId}`,
      {
        method: "DELETE",
      }
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to remove asset");
      return;
    }

    const updatedAssets = editingClient.assets.filter(
      (asset: any) => asset.id !== assetId
    );

    setEditingClient({
      ...editingClient,
      assets: updatedAssets,
    });

    fetchClients();
  } catch {
    setError("Failed to remove asset");
  }
};

 if (status === "loading" || loading) {
  return <ClientsSkeleton />;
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
  <div className="p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-lg font-black text-[var(--text-main)]">
              Dashboard / <span className="text-[var(--text-muted)] font-normal">All Clients</span>
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Manage your agency clients
            </p>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2 rounded-full bg-[var(--primary)] text-white text-xs font-semibold hover:bg-[var(--primary-hover)] transition"
          >
            + Add Client
          </button>
        </div>

        {successMessage && (
          <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-green-700">{successMessage}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        {showForm && (
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-4">
              Add New Client
            </h3>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddClient()}
                placeholder="Client name e.g. Acme Corp"
                className="flex-1 border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />

              <button
                onClick={handleAddClient}
                disabled={adding}
className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-semibold hover:bg-[var(--primary-hover)] transition disabled:opacity-50"              >
                {adding ? "Adding..." : "Add"}
              </button>

              <button
                onClick={() => setShowForm(false)}
className="px-4 py-2 rounded-lg border border-[var(--border-soft)] text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--app-bg)] transition"              >
                Cancel
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)] mt-3">
              Add the client first, then connect Facebook from the client row to automatically attach Facebook and any linked Instagram account.
            </p>
          </div>
        )}

    {/* Search Bar */}
<div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-4 mb-4">
  <div className="relative w-full">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    </svg>

    <input
      type="text"
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
      placeholder="Search clients..."
className="w-full border border-[var(--border-soft)] rounded-xl pl-11 pr-4 py-2.5 text-sm bg-[var(--app-bg)] text-[var(--text-main)] focus:bg-[var(--card-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition"    />
  </div>
</div>

<div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm">
  <div className="px-5 py-4 border-b border-[var(--border-soft)] flex justify-between items-center">
            <div>
              <h3 className="text-sm font-black text-[var(--text-main)]">Active Clients</h3>
              <span className="text-xs text-[var(--text-muted)]">
                {filteredClients.length} of {clients.length} clients
              </span>
            </div>
</div>
          {filteredClients.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[var(--text-muted)] text-sm mb-2">
                {clients.length === 0 ? "No clients yet." : "No clients found."}
              </p>
              <p className="text-[var(--text-muted)] text-xs">
                {clients.length === 0
                  ? 'Click "Add Client" to get started.'
                  : "Try a different search term."}
              </p>
            </div>
          ) : (
            <>
<div className="space-y-3 p-4 sm:hidden">
  {currentClients.map((client) => {
    const facebookAsset = client.assets?.find(
      (asset: any) => asset.platform === "facebook",
    );
    return (
      <article
        key={client.id}
        className="rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--primary)]">
              <span className="text-xs font-bold text-white">{client.name.charAt(0)}</span>
            </div>
            <div className="min-w-0">
              <h4 className="truncate text-sm font-semibold text-[var(--text-main)]">{client.name}</h4>
              <span className="mt-1 inline-flex rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold text-green-500">
                {client.status}
              </span>
            </div>
          </div>
          <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
            {new Date(client.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-[11px]">
          <div>
            <p className="uppercase text-[9px] font-semibold text-[var(--text-muted)]">Connections</p>
            <div className="mt-1 space-y-1">
              {["facebook", "instagram"].map((platform) => {
                const asset = client.assets?.find((item: any) => item.platform === platform);
                return (
                  <div key={platform} className="flex items-center gap-2 text-[var(--text-main)]">
                    <span className={`h-2 w-2 rounded-full ${asset ? "bg-green-500" : "bg-[var(--primary)]"}`} />
                    <span className="capitalize">{platform}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <p className="uppercase text-[9px] font-semibold text-[var(--text-muted)]">Token health</p>
            <div className="mt-1 space-y-1">
              {client.assets?.length ? client.assets.map((asset: any) => {
                const expired = asset.token?.expiresAt && new Date(asset.token.expiresAt) < new Date();
                return (
                  <span key={asset.id} className={`block w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold ${asset.token ? (expired ? "bg-red-500/10 text-red-500" : "bg-green-500/10 text-green-500") : "bg-gray-100 text-[var(--text-muted)]"}`}>
                    {asset.platform.charAt(0).toUpperCase() + asset.platform.slice(1)} {asset.token ? (expired ? "Expired" : "Healthy") : "No Token"}
                  </span>
                );
              }) : <span className="text-[var(--text-muted)]">No token data</span>}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-[var(--border-soft)] pt-3">
          <button onClick={() => { window.location.href = `/api/meta/connect?clientId=${client.id}`; }} className="text-xs font-medium text-[var(--text-muted)] hover:underline">
            {facebookAsset ? "Reconnect Facebook" : "Connect Facebook"}
          </button>
          <button onClick={() => openEditModal(client)} className="text-xs font-medium text-[var(--text-muted)] hover:underline">Edit</button>
          <button onClick={() => handleDeleteClient(client.id)} className="text-xs font-medium text-[var(--primary)] hover:underline">Delete</button>
        </div>
      </article>
    );
  })}
</div>

<div className="hidden overflow-x-auto sm:block">
<table className="min-w-[1200px] w-full">                
  <thead>
  <tr className="border-b border-[var(--border-soft)]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Client
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Status
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Connections
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Token Health
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Last Sync
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Created
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {currentClients.map((client) => {
                  const facebookAsset = client.assets?.find(
                    (asset: any) => asset.platform === "facebook"
                  );

                  return (
                    <tr
                      key={client.id}
                      className="border-b border-[var(--border-soft)] last:border-0"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded bg-[var(--primary)] flex items-center justify-center">
                            <span className="text-white text-xs font-bold">
                              {client.name.charAt(0)}
                            </span>
                          </div>
                          <span className="text-sm font-medium text-[var(--text-main)]">
                            {client.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-3">
                        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-500/10 text-green-400">
                          {client.status}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                        <div className="flex flex-col gap-1">
                          {["facebook", "instagram"].map((platform) => {
                            const asset = client.assets?.find(
                              (a: any) => a.platform === platform
                            );

                            return (
                              <div key={platform} className="flex items-center gap-2">
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    asset ? "bg-green-500" : "bg-[var(--primary)]"
                                  }`}
                                />
                                <span className="capitalize">{platform}</span>
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-2">
                          {client.assets?.length > 0 ? (
                            client.assets.map((asset: any) => {
                              const isExpired =
                                asset.token?.expiresAt &&
                                new Date(asset.token.expiresAt) < new Date();

                              return (
                                <span
                                  key={asset.id}
                                  className={`inline-flex w-fit px-2 py-1 rounded-full text-xs font-semibold ${
                                    asset.token
                                      ? isExpired
                                        ? "bg-red-500/10 text-red-400"
                                        : "bg-green-500/10 text-green-400"
                                      : "bg-gray-100 text-[var(--text-muted)]"
                                  }`}
                                >
                                  {asset.platform.charAt(0).toUpperCase() +
                                    asset.platform.slice(1)}{" "}
                                  {asset.token
                                    ? isExpired
                                      ? "Token Expired"
                                      : "Healthy"
                                    : "No Token"}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">
                              No token data
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex flex-col gap-2">
                          {client.assets?.length > 0 ? (
                            client.assets.map((asset: any) => (
                              <span key={asset.id} className="text-xs text-[var(--text-muted)]">
                                {asset.platform.charAt(0).toUpperCase() +
                                  asset.platform.slice(1)}
                                :{" "}
                                {asset.latestSync
                                  ? new Date(asset.latestSync).toLocaleString(
                                      "en-US",
                                      {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                        hour: "numeric",
                                        minute: "2-digit",
                                      }
                                    )
                                  : "Never synced"}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">
                              No sync history
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3 text-xs text-[var(--text-muted)]">
                        {new Date(client.createdAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              window.location.href = `/api/meta/connect?clientId=${client.id}`;
                            }}
                            className="text-xs text-[var(--text-muted)] hover:underline font-medium"
                          >
                            {facebookAsset ? "Reconnect Facebook" : "Connect Facebook"}
                          </button>
<button
  onClick={() => openEditModal(client)}
  className="text-xs text-[var(--text-muted)] hover:underline font-medium"
>
  Edit
</button>
                          <button
                            onClick={() => handleDeleteClient(client.id)}
                            className="text-xs text-[var(--primary)] hover:underline font-medium"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              
            </table>
                          </div>

          {!loading && filteredClients.length > pageSize && (
            <div className="flex flex-col gap-3 border-t border-[var(--border-soft)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                Showing {(pageStartIndex + 1).toLocaleString()}-{pageEndIndex.toLocaleString()} of {filteredClients.length.toLocaleString()}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                  Rows
                  <select
                    value={pageSize}
                    onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}
                    className="h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-2 text-xs text-[var(--text-main)]"
                  >
                    {CLIENT_PAGE_SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Previous page" onClick={() => setPage(activePage - 1)} disabled={activePage === 1} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--text-main)] disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                  {paginationItems.map((item, index) => item === "ellipsis" ? <span key={`ellipsis-${index}`} className="flex h-8 min-w-8 items-center justify-center px-1 text-xs text-[var(--text-muted)]">...</span> : <button key={item} type="button" aria-label={`Go to page ${item}`} aria-current={activePage === item ? "page" : undefined} onClick={() => setPage(item)} className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold ${activePage === item ? "border-[var(--primary)] bg-[var(--primary)] text-white" : "border-[var(--border-soft)] text-[var(--text-main)]"}`}>{item}</button>)}
                  <button type="button" aria-label="Next page" onClick={() => setPage(activePage + 1)} disabled={activePage === totalPages} className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--text-main)] disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          )}

            </>
          )}
        </div>
        {editingClient && (
  <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
    <div className="bg-[var(--card-bg)] rounded-2xl shadow-xl w-full max-w-2xl p-6">
      <h2 className="text-xl font-bold text-[var(--text-main)] mb-1">
        Edit Client
      </h2>

      <p className="text-sm text-[var(--text-muted)] mb-5">
        Update workspace details
      </p>

      <div className="mb-5">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Client Name
        </label>

        <input
          type="text"
          value={editClientName}
          onChange={(e) => setEditClientName(e.target.value)}
className="w-full border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"        />
      </div>

      <div className="mb-5">
  <div className="flex items-center justify-between mb-3">
    <div>
      <h3 className="text-sm font-black text-[var(--text-main)]">
        Connected Assets
      </h3>
      <p className="text-xs text-[var(--text-muted)]">
        Manage the Facebook and Instagram assets connected to this client.
      </p>
    </div>

    <button
      type="button"
      onClick={() => {
        window.location.href = `/api/meta/connect?clientId=${editingClient.id}`;
      }}
      className="px-3 py-1.5 rounded-full bg-[var(--primary)] text-white text-xs font-semibold hover:bg-[var(--primary-hover)] transition"
    >
      + Add Asset
    </button>
  </div>

  {editingClient.assets?.length > 0 ? (
    <div className="space-y-2">
      {editingClient.assets.map((asset: any) => (
        <div
          key={asset.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-3"
        >
          <div>
            <p className="text-sm font-semibold text-[var(--text-main)]">
              {asset.assetName}
            </p>
            <p className="text-xs text-[var(--text-muted)] capitalize">
              {asset.platform}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleRemoveAsset(asset.id)}
            className="text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  ) : (
    <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-4 text-center">
      <p className="text-xs text-[var(--text-muted)]">
        No assets connected yet.
      </p>
    </div>
  )}
</div>

      <div className="flex justify-end gap-3">
        <button
          onClick={() => setEditingClient(null)}
className="px-4 py-2 rounded-xl border border-[var(--border-soft)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--app-bg)]"        >
          Cancel
        </button>

        <button
          onClick={handleSaveEdit}
          disabled={savingEdit}
className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold hover:bg-[var(--primary-hover)] disabled:opacity-50"        >
          {savingEdit ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  </div>
)}
</div>
      </main>
    </div>
  );
}
export default function ClientsPage() {
  return (
    <Suspense
      fallback={
        <ClientsSkeleton />
      }
    >
      <ClientsPageContent />
    </Suspense>
  );
}
