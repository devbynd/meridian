"use client";

import { clearDashboardCache, fetchAnalytics } from "@/lib/analytics-request-cache";

import { StudioAvatar } from "@/components/studio-avatar";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import UsersSkeleton from "@/components/skeletons/UsersSkeleton";
import { ChevronDown, ChevronLeft, ChevronRight, Search, Menu, Users, UserPlus } from "lucide-react";
import { useMemo } from "react";

const USER_PAGE_SIZE_OPTIONS = [10, 25, 50];
const DEFAULT_USER_PAGE_SIZE = 10;

export default function UsersPage() {
  const { data: session, status } = useSession();
  const sessionUserId = (session?.user as { id?: string } | undefined)?.id;

  const [users, setUsers] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
      const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
    clientIds: [] as string[],
  });

  const [editingUser, setEditingUser] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
    clientIds: [] as string[],
  });
    const [searchQuery, setSearchQuery] = useState("");
    const [clientSearchQuery, setClientSearchQuery] = useState("");
    const [editClientSearchQuery, setEditClientSearchQuery] = useState("");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(DEFAULT_USER_PAGE_SIZE);

const filteredUsers = users.filter((user) => {
  const query = searchQuery.toLowerCase();

  return (
    user.name?.toLowerCase().includes(query) ||
    user.email?.toLowerCase().includes(query) ||
    user.role?.toLowerCase().includes(query) ||
    user.assignedClients?.some((client: any) =>
      client.name?.toLowerCase().includes(query)
    )
  );
});

const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
const activePage = Math.min(page, totalPages);
const pageStartIndex = filteredUsers.length ? (activePage - 1) * pageSize : 0;
const pageEndIndex = Math.min(pageStartIndex + pageSize, filteredUsers.length);
const currentUsers = filteredUsers.slice(pageStartIndex, pageEndIndex);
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

const filteredClientOptions = clients.filter((client) =>
  client.name?.toLowerCase().includes(clientSearchQuery.toLowerCase()),
);
const filteredEditClientOptions = clients.filter((client) =>
  client.name?.toLowerCase().includes(editClientSearchQuery.toLowerCase()),
);

useEffect(() => {
  setPage(1);
}, [searchQuery]);

  const isAdmin = (session?.user as any)?.role === "admin";

  useEffect(() => {
    if (status === "authenticated" && isAdmin) {
      fetchData();
    }
  }, [status, isAdmin, sessionUserId]);

  const fetchData = async () => {
    setLoading(true);

    const [usersRes, clientsRes] = await Promise.all([
      fetchAnalytics(sessionUserId, "/api/admin/users"),
      fetchAnalytics(sessionUserId, "/api/clients"),
    ]);

    const usersData = await usersRes.json();
    const clientsData = await clientsRes.json();

    setUsers(usersData.users || []);
    setClients(clientsData.clients || []);
    setLoading(false);
  };

  const toggleClient = (clientId: string) => {
    setForm((prev) => ({
      ...prev,
      clientIds: prev.clientIds.includes(clientId)
        ? prev.clientIds.filter((id) => id !== clientId)
        : [...prev.clientIds, clientId],
    }));
  };

  const selectAllClients = () => {
    setForm((prev) => ({
      ...prev,
      clientIds: clients.map((client) => client.id),
    }));
  };

  const clearSelectedClients = () => {
    setForm((prev) => ({ ...prev, clientIds: [] }));
  };

  const changeRole = (role: string) => {
    setForm((prev) => ({
      ...prev,
      role,
      clientIds: role === "admin" ? clients.map((client) => client.id) : [],
    }));
  };

  const createUser = async () => {
    setMessage("");

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        clientIds:
          form.role === "admin"
            ? clients.map((client) => client.id)
            : form.clientIds,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      setMessage(data.error || "Failed to create user");
      return;
    }

    setForm({
      name: "",
      email: "",
      password: "",
      role: "user",
      clientIds: [],
    });

    setMessage("User created successfully");
    clearDashboardCache();
    fetchData();
  };

  const openEditUser = (user: any) => {
    setMessage("");
    setEditClientSearchQuery("");
    setEditingUser(user);
    setEditForm({
      name: user.name || "",
      email: user.email || "",
      password: "",
      role: user.role || "user",
      clientIds: user.assignedClients?.map((client: any) => client.id) || [],
    });
  };

  const toggleEditClient = (clientId: string) => {
    setEditForm((prev) => ({
      ...prev,
      clientIds: prev.clientIds.includes(clientId)
        ? prev.clientIds.filter((id) => id !== clientId)
        : [...prev.clientIds, clientId],
    }));
  };

  const changeEditRole = (role: string) => {
    setEditForm((prev) => ({
      ...prev,
      role,
      clientIds: role === "admin" ? clients.map((client) => client.id) : [],
    }));
  };

  const updateUser = async () => {
    if (!editingUser) return;

    setMessage("");

    const res = await fetch(`/api/admin/users/${editingUser.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editForm,
        clientIds:
          editForm.role === "admin"
            ? clients.map((client) => client.id)
            : editForm.clientIds,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      setMessage(data.error || "Failed to update user");
      return;
    }

    setEditingUser(null);
    setMessage("User updated successfully");
    clearDashboardCache();
    fetchData();
  };

  const deleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return;

    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "DELETE",
    });

    const data = await res.json();

    if (!res.ok) {
      setMessage(data.error || "Failed to delete user");
      return;
    }

    setMessage("User deleted successfully");
    clearDashboardCache();
    fetchData();
  };

if (status === "loading" || (isAdmin && loading)) {
  return <UsersSkeleton />;
}

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen bg-canvas">
        <Sidebar
                          collapsed={sidebarCollapsed}
                          onToggle={() => setSidebarCollapsed((prev) => !prev)}
                          mobileOpen={mobileSidebarOpen}
                          onMobileClose={() => setMobileSidebarOpen(false)}
                        />

                        <main className="min-w-0 flex-1">
                            <div className="studio-page studio-analytics-page">
          <button type="button" aria-label="Open navigation" onClick={() => setMobileSidebarOpen(true)} className="studio-menu-trigger min-[1201px]:hidden"><Menu size={18} /></button>
          <div className="studio-tile shadow-sm p-8 text-center">
            <h2 className="text-lg font-black text-ink mb-2">Unauthorized</h2>
            <p className="text-sm text-muted">Only admins can manage users.</p>
          </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
                        collapsed={sidebarCollapsed}
                        onToggle={() => setSidebarCollapsed((prev) => !prev)}
                          mobileOpen={mobileSidebarOpen}
                          onMobileClose={() => setMobileSidebarOpen(false)}
                      />

                      <main className="min-w-0 flex-1">
                                                    <div className="studio-page studio-analytics-page">
          <button type="button" aria-label="Open navigation" onClick={() => setMobileSidebarOpen(true)} className="studio-menu-trigger min-[1201px]:hidden"><Menu size={18} /></button>

        <header className="studio-analytics-heading"><div><h1 className="studio-heading">Users</h1><p className="mt-1.5 text-sm text-muted">Manage user access and assigned clients.</p></div></header>

        {message && (
          <div role="status" className="studio-analytics-notice bg-info-wash">
            <p className="text-xs text-info">{message}</p>
          </div>
        )}

        <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(360px,1fr)]">
        <section className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
          <header className="studio-overview-card-header">
            <h2><Users size={17} /> Users</h2>
            <span className="text-xs text-muted">{filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"}</span>
          </header>
          <div className="relative my-4">
            <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="Search users" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search users or clients..." className="studio-field min-h-10 border-edge pl-9" />
          </div>
          {currentUsers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-muted">
              {searchQuery ? "No users match your search." : "No users yet."}
            </p>
          ) : (
            <ul role="list" className="divide-y divide-edge border-t border-edge">
              {currentUsers.map((user) => (
                <li key={user.id} className="flex flex-wrap items-start gap-3 py-4">
                  <StudioAvatar name={user.name || user.email || "User"} className="studio-client-row-avatar" />
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words text-sm font-semibold text-ink">{user.name || user.email}</h3>
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${user.role === "admin" ? "bg-info-wash text-info" : "bg-good-wash text-good"}`}>
                        {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                      </span>
                    </div>
                    <p className="mt-1 break-all text-xs text-muted">{user.email}</p>
                    <p className="mt-1 break-words text-xs text-muted">
                      {user.role === "admin" ? "All clients" : user.assignedClients?.length ? user.assignedClients.map((client: any) => client.name).join(", ") : "No clients assigned"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => openEditUser(user)} aria-label={`Edit ${user.name || user.email}`} className="studio-secondary min-h-8 px-3 py-1 text-xs">Edit</button>
                    <button type="button" onClick={() => deleteUser(user.id)} aria-label={`Delete ${user.name || user.email}`} className="studio-secondary min-h-8 px-3 py-1 text-xs text-accent-ink">Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {filteredUsers.length > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
              <p className="text-xs text-muted">Showing {pageStartIndex + 1}-{pageEndIndex} of {filteredUsers.length}</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-muted">Rows
                  <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }} className="rounded-lg border border-edge bg-sunken px-2 py-1.5 text-xs text-ink">
                    {USER_PAGE_SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
                <button type="button" aria-label="Previous page" onClick={() => setPage(activePage - 1)} disabled={activePage === 1} className="studio-secondary size-8 min-h-0 p-0"><ChevronLeft size={15} /></button>
                {paginationItems.map((item, index) => item === "ellipsis" ? <span key={`ellipsis-${index}`} className="px-1 text-xs text-muted">...</span> : <button key={item} type="button" aria-label={`Go to page ${item}`} aria-current={activePage === item ? "page" : undefined} onClick={() => setPage(item)} className={`studio-secondary size-8 min-h-0 p-0 text-xs ${activePage === item ? "bg-sunken" : ""}`}>{item}</button>)}
                <button type="button" aria-label="Next page" onClick={() => setPage(activePage + 1)} disabled={activePage === totalPages} className="studio-secondary size-8 min-h-0 p-0"><ChevronRight size={15} /></button>
              </div>
            </div>
          )}
        </section>
        <section className="studio-tile studio-analytics-panel overflow-hidden">
          <div className="studio-overview-card-header border-b border-edge px-5 py-5 sm:px-6">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><UserPlus size={16} /> Add a new user</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Create their login and choose which client workspaces they can access.
              </p>
            </div>
          </div>

          <div className="space-y-5 px-5 py-5 sm:px-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-ink">
                  Full name
                </span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter full name"
                  autoComplete="name"
                  className="studio-field border-edge"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-ink">
                  Email address
                </span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.com"
                  autoComplete="email"
                  className="studio-field border-edge"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-ink">
                  Temporary password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Create a secure password"
                    autoComplete="new-password"
                    className="studio-field border-edge pr-20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-semibold text-muted transition hover:bg-tile hover:text-ink"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-ink">
                  Account role
                </span>
                <div className="relative">
                <select
                  value={form.role}
                  onChange={(e) => changeRole(e.target.value)}
                  className="studio-field appearance-none border-edge pr-10"
                >
                  <option value="user">User — assigned clients only</option>
                  <option value="admin">Admin — full management access</option>
                </select>
                <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                </div>
              </label>
            </div>

            {form.role === "admin" ? (
              <div className="flex items-start gap-3 rounded-2xl border border-coral/25 bg-action/5 p-4 sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-action/10 text-accent-ink">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4.5 w-4.5"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M12 3l7.5 3v5.25c0 4.7-3.2 8.7-7.5 9.75-4.3-1.05-7.5-5.05-7.5-9.75V6L12 3Z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-xs font-black text-ink">
                    Full client access
                  </h4>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Administrators automatically have access to all client workspaces. No client selection is required.
                  </p>
                </div>
              </div>
            ) : (
            <fieldset aria-label="Client access" className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">Client access</span>
                {clients.length > 0 && (
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="text-muted">{form.clientIds.length} selected</span>
                    <button type="button" onClick={selectAllClients} className="text-accent-ink hover:underline">Select all</button>
                    <button type="button" onClick={clearSelectedClients} className="text-muted hover:text-ink">Clear</button>
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-muted">Choose the workspaces this user can access.</p>
              {clients.length > 0 ? (
                <>
                  {clients.length > 5 && (
                    <div className="relative mt-3">
                      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input type="search" aria-label="Search clients" value={clientSearchQuery} onChange={(event) => setClientSearchQuery(event.target.value)} placeholder="Search clients..." className="studio-field min-h-10 border-edge pl-9" />
                    </div>
                  )}
                  <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-edge">
                    {filteredClientOptions.length ? filteredClientOptions.map((client) => (
                      <label key={client.id} className="flex cursor-pointer items-center gap-3 border-b border-edge px-3 py-2.5 last:border-0 hover:bg-sunken">
                        <StudioAvatar name={client.name || "Client"} className="studio-client-row-avatar" />
                        <span className="min-w-0 flex-1 break-words text-sm font-medium text-ink">{client.name}</span>
                        <input type="checkbox" checked={form.clientIds.includes(client.id)} onChange={() => toggleClient(client.id)} className="h-4 w-4 shrink-0 accent-coral" />
                      </label>
                    )) : (
                      <p className="px-3 py-6 text-center text-xs text-muted">No clients match your search.</p>
                    )}
                  </div>
                </>
              ) : (
                <p className="mt-3 rounded-xl border border-dashed border-edge px-4 py-6 text-center text-xs text-muted">No clients available. Add a client to assign access.</p>
              )}
            </fieldset>
            )}
          </div>

          <div className="flex justify-end border-t border-edge px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={createUser}
              className="studio-primary"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
              </svg>
              Create user
            </button>
          </div>
        </section>

        </div>

        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-veil p-4 backdrop-blur-[2px]">
            <div role="dialog" aria-modal="true" aria-labelledby="edit-user-title" className="studio-tile flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden shadow-lg">
              <header className="studio-overview-card-header border-b border-edge px-5 py-5 sm:px-6">
                <div>
                  <h2 id="edit-user-title"><Users size={17} /> Edit user</h2>
                  <p className="mt-1 text-xs text-muted">Update account details and client access.</p>
                </div>
              </header>
              <div className="space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                {message && <p role="alert" className="studio-analytics-notice bg-accent-wash text-accent-ink">{message}</p>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Full name
                    <input value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} autoComplete="name" className="studio-field border-edge" />
                  </label>
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Email address
                    <input type="email" value={editForm.email} onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} autoComplete="email" className="studio-field border-edge" />
                  </label>
                  <label className="grid content-start gap-1.5 text-xs font-semibold text-ink">
                    New password
                    <input type="password" value={editForm.password} onChange={(event) => setEditForm({ ...editForm, password: event.target.value })} autoComplete="new-password" aria-describedby="edit-password-hint" className="studio-field border-edge" />
                    <span id="edit-password-hint" className="font-normal text-muted">Leave blank to keep current password</span>
                  </label>
                  <label className="grid content-start gap-1.5 text-xs font-semibold text-ink">
                    Account role
                    <span className="relative block">
                    <select value={editForm.role} onChange={(event) => changeEditRole(event.target.value)} className="studio-field appearance-none border-edge pr-10">
                      <option value="user">User - assigned clients only</option>
                      <option value="admin">Admin - full management access</option>
                    </select>
                    <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
                    </span>
                  </label>
                </div>
                {editForm.role === "admin" ? (
                  <div className="rounded-xl border border-[var(--studio-coral-edge)] bg-accent-wash px-4 py-3">
                    <p className="text-sm font-semibold text-ink">Full client access</p>
                    <p className="mt-1 text-xs text-muted">Administrators automatically have access to all client workspaces.</p>
                  </div>
                ) : (
                  <fieldset aria-label="Client access" className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">Client access</span>
                      <span className="text-xs text-muted">{editForm.clientIds.length} selected</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">Choose the workspaces this user can access.</p>
                    {clients.length > 5 && (
                      <div className="relative mt-3">
                        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                        <input type="search" aria-label="Search clients" value={editClientSearchQuery} onChange={(event) => setEditClientSearchQuery(event.target.value)} placeholder="Search clients..." className="studio-field min-h-10 border-edge pl-9" />
                      </div>
                    )}
                    {clients.length > 0 ? (
                      <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-edge">
                        {filteredEditClientOptions.length ? filteredEditClientOptions.map((client) => (
                          <label key={client.id} className="flex cursor-pointer items-center gap-3 border-b border-edge px-3 py-2.5 last:border-0 hover:bg-sunken">
                            <StudioAvatar name={client.name || "Client"} className="studio-client-row-avatar" />
                            <span className="min-w-0 flex-1 break-words text-sm font-medium text-ink">{client.name}</span>
                            <input type="checkbox" checked={editForm.clientIds.includes(client.id)} onChange={() => toggleEditClient(client.id)} className="h-4 w-4 shrink-0 accent-coral" />
                          </label>
                        )) : <p className="px-3 py-6 text-center text-xs text-muted">No clients match your search.</p>}
                      </div>
                    ) : <p className="mt-3 rounded-xl border border-dashed border-edge px-4 py-6 text-center text-xs text-muted">No clients available.</p>}
                  </fieldset>
                )}
              </div>
              <footer className="flex flex-wrap justify-end gap-2 border-t border-edge px-5 py-4 sm:px-6">
                <button type="button" onClick={() => setEditingUser(null)} className="studio-secondary">Cancel</button>
                <button type="button" onClick={updateUser} className="studio-primary">Save changes</button>
              </footer>
            </div>
          </div>
        )}
        </div>
      </main>
    </div>
  );
}

