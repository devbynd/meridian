"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import UsersSkeleton from "@/components/skeletons/UsersSkeleton";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useMemo } from "react";

const USER_PAGE_SIZE_OPTIONS = [10, 25, 50];
const DEFAULT_USER_PAGE_SIZE = 10;

export default function UsersPage() {
  const { data: session, status } = useSession();

  const [users, setUsers] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
      const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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
  }, [status, isAdmin]);

  const fetchData = async () => {
    setLoading(true);

    const [usersRes, clientsRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/clients"),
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
    fetchData();
  };

  const openEditUser = (user: any) => {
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
    fetchData();
  };

if (status === "loading" || (isAdmin && loading)) {
  return <UsersSkeleton />;
}

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen bg-[var(--app-bg)]">
        <Sidebar
                          collapsed={sidebarCollapsed}
                          onToggle={() => setSidebarCollapsed((prev) => !prev)}
                        />
                
                        <main
                          className={`flex-1 p-6 transition-all duration-300 ${
                            sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
                          }`}
                        >
                            <div className="p-4 sm:p-6">
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-8 text-center">
            <h2 className="text-lg font-black text-[var(--text-main)] mb-2">Unauthorized</h2>
            <p className="text-sm text-[var(--text-muted)]">Only admins can manage users.</p>
          </div>
          </div>
        </main>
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
                        className={`flex-1 p-6 transition-all duration-300 ${
                          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
                        }`}
                      >
                                                    <div className="p-4 sm:p-6">

        <div className="mb-6">
          <h1 className="text-lg font-black text-[var(--text-main)]">
            Dashboard / <span className="text-[var(--text-muted)] font-normal">Users</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Manage user access and assigned clients
          </p>
        </div>

        {message && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-blue-400">{message}</p>
          </div>
        )}

        <section className="mb-6 overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-sm">
          <div className="flex items-start gap-3 border-b border-[var(--border-soft)] px-5 py-5 sm:px-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.1a8.4 8.4 0 0 0-3-.5c-3.3 0-6 1.8-6 4M12 14.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM19 8v6M22 11h-6" />
              </svg>
            </div>

            <div>
              <h3 className="text-sm font-black text-[var(--text-main)]">Add a new user</h3>
              <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                Create their login and choose which client workspaces they can access.
              </p>
            </div>
          </div>

          <div className="space-y-6 px-5 py-6 sm:px-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[var(--text-main)]">
                  Full name
                </span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter full name"
                  autoComplete="name"
                  className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-[var(--card-bg)] focus:ring-4 focus:ring-[var(--primary)]/10"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[var(--text-main)]">
                  Email address
                </span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-[var(--card-bg)] focus:ring-4 focus:ring-[var(--primary)]/10"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[var(--text-main)]">
                  Temporary password
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Create a secure password"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] py-3 pl-4 pr-20 text-sm text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:bg-[var(--card-bg)] focus:ring-4 focus:ring-[var(--primary)]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)] transition hover:bg-[var(--card-bg)] hover:text-[var(--text-main)]"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-[var(--text-main)]">
                  Account role
                </span>
                <select
                  value={form.role}
                  onChange={(e) => changeRole(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-3 text-sm text-[var(--text-main)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--card-bg)] focus:ring-4 focus:ring-[var(--primary)]/10"
                >
                  <option value="user">User — assigned clients only</option>
                  <option value="admin">Admin — full management access</option>
                </select>
              </label>
            </div>

            {form.role === "admin" ? (
              <div className="flex items-start gap-3 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary)]/5 p-4 sm:p-5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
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
                  <h4 className="text-xs font-black text-[var(--text-main)]">
                    Full client access
                  </h4>
                  <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                    Administrators automatically have access to all client workspaces. No client selection is required.
                  </p>
                </div>
              </div>
            ) : (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--app-bg)] p-4 sm:p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black text-[var(--text-main)]">Client access</h4>
                    <span className="rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                      {form.clientIds.length} selected
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Select the client dashboards this user is allowed to view.
                  </p>
                </div>

                {clients.length > 0 && (
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={selectAllClients}
                      className="text-[var(--primary)] transition hover:opacity-75"
                    >
                      Select all
                    </button>
                    <span className="h-3 w-px bg-[var(--border-soft)]" />
                    <button
                      type="button"
                      onClick={clearSelectedClients}
                      className="text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {clients.length > 0 ? (
                <>
                  <div className="relative mb-3">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="search"
                      value={clientSearchQuery}
                      onChange={(event) => setClientSearchQuery(event.target.value)}
                      placeholder="Search clients..."
                      className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] py-2 pl-9 pr-3 text-xs text-[var(--text-main)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                    />
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)]">
                    <table className="w-full min-w-[420px] text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-soft)] text-left text-[10px] uppercase text-[var(--text-muted)]">
                          <th className="w-12 px-3 py-2">Select</th>
                          <th className="px-3 py-2">Client</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredClientOptions.length ? filteredClientOptions.map((client) => {
                          const selected = form.clientIds.includes(client.id);
                          return (
                            <tr key={client.id} className="border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]">
                              <td className="px-3 py-2.5">
                                <input type="checkbox" checked={selected} onChange={() => toggleClient(client.id)} className="h-4 w-4 accent-[var(--primary)]" />
                              </td>
                              <td className="px-3 py-2.5 font-medium text-[var(--text-main)]">{client.name}</td>
                            </tr>
                          );
                        }) : (
                          <tr><td colSpan={2} className="px-3 py-6 text-center text-[var(--text-muted)]">No clients match your search.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-8 text-center">
                  <p className="text-xs font-semibold text-[var(--text-main)]">No clients available</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Add a client first, then return here to assign access.
                  </p>
                </div>
              )}
            </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--border-soft)] bg-[var(--app-bg)]/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-xs text-[var(--text-muted)]">
              The user can be edited or reassigned at any time.
            </p>
            <button
              type="button"
              onClick={createUser}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--primary-hover)] focus:outline-none focus:ring-4 focus:ring-[var(--primary)]/20"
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
      placeholder="Search users..."
className="w-full border border-[var(--border-soft)] rounded-xl pl-11 pr-4 py-2.5 text-sm bg-[var(--app-bg)] text-[var(--text-main)] focus:bg-[var(--card-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition"    />
  </div>
</div>

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm">
          <div className="px-5 py-4 border-b border-[var(--border-soft)]">
            <h3 className="text-sm font-black text-[var(--text-main)]">Existing Users</h3>
          </div>

<div className="overflow-x-auto">
  <table className="min-w-[900px] w-full">            <thead>
              <tr className="border-b border-[var(--border-soft)]">
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Name</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Email</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Role</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Clients</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Actions</th>
              </tr>
            </thead>

            <tbody>
              {currentUsers.map((user) => (
                <tr key={user.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-5 py-3 text-sm font-medium text-[var(--text-main)]">
                    {user.name}
                  </td>
                  <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                    {user.email}
                  </td>
                  <td className="px-5 py-3">
                    <span
  className={`px-2 py-1 rounded-full text-xs font-semibold ${
    user.role === "admin"
      ? "bg-purple-500/15 text-purple-600"
      : "bg-green-500/15 text-green-600"
  }`}
>
  {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
</span>
                  </td>

                  
                  <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                    {user.role === "admin"
                      ? "All clients"
                      : user.assignedClients?.length
                      ? user.assignedClients.map((client: any) => client.name).join(", ")
                      : "No clients assigned"}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openEditUser(user)}
                        className="text-xs font-semibold text-[var(--text-muted)]
 hover:underline"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteUser(user.id)}
                        className="text-xs font-semibold text-red-500 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {!loading && filteredUsers.length > pageSize && (
            <div className="flex flex-col gap-3 border-t border-[var(--border-soft)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                Showing {(pageStartIndex + 1).toLocaleString()}-{pageEndIndex.toLocaleString()} of {filteredUsers.length.toLocaleString()}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                  Rows
                  <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }} className="h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-2 text-xs text-[var(--text-main)]">
                    {USER_PAGE_SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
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
        </div>

        {editingUser && (
          <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center px-4">
            <div className="bg-white rounded-xl shadow-lg border border-[var(--border-soft)] w-full max-w-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-sm font-black text-[var(--text-main)]">Edit User</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Update user details and assigned clients
                  </p>
                </div>

                <button
                  onClick={() => setEditingUser(null)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                <input
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, name: e.target.value })
                  }
                  placeholder="Name"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"                />

                <input
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  placeholder="Email"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"                />

                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) =>
                    setEditForm({ ...editForm, password: e.target.value })
                  }
                  placeholder="New password, leave blank to keep current"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"                />

                <select
                  value={editForm.role}
                  onChange={(e) => changeEditRole(e.target.value)}
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {editForm.role === "admin" ? (
                <div className="mb-5 rounded-xl border border-[var(--primary)]/25 bg-[var(--primary)]/5 px-4 py-3">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Full client access
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Administrators automatically have access to all client workspaces.
                  </p>
                </div>
              ) : (
              <div className="mb-5">
                <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                  Visible Clients
                </p>

                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={editClientSearchQuery}
                    onChange={(event) => setEditClientSearchQuery(event.target.value)}
                    placeholder="Search clients..."
                    className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] py-2 pl-9 pr-3 text-xs text-[var(--text-main)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                  />
                </div>
                <div className="max-h-56 overflow-auto rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)]">
                  <table className="w-full min-w-[420px] text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-soft)] text-left text-[10px] uppercase text-[var(--text-muted)]">
                        <th className="w-12 px-3 py-2">Select</th>
                        <th className="px-3 py-2">Client</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEditClientOptions.length ? filteredEditClientOptions.map((client) => (
                        <tr key={client.id} className="border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]">
                          <td className="px-3 py-2.5">
                            <input type="checkbox" checked={editForm.clientIds.includes(client.id)} onChange={() => toggleEditClient(client.id)} className="h-4 w-4 accent-[var(--primary)]" />
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[var(--text-main)]">{client.name}</td>
                        </tr>
                      )) : (
                        <tr><td colSpan={2} className="px-3 py-6 text-center text-[var(--text-muted)]">No clients match your search.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setEditingUser(null)}
            className="px-4 py-2 rounded-full border border-[var(--border-soft)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                >
                  Cancel
                </button>

                <button
                  onClick={updateUser}
className="px-4 py-2 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold transition"                >
                  Save Changes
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
