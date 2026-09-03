"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import UsersSkeleton from "@/components/skeletons/UsersSkeleton";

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
                            sidebarCollapsed ? "ml-20" : "ml-56"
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
                          sidebarCollapsed ? "ml-20" : "ml-56"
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
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {clients.map((client) => {
                    const selected = form.clientIds.includes(client.id);

                    return (
                      <label
                        key={client.id}
                        className={`group flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition ${
                          selected
                            ? "border-[var(--primary)] bg-[var(--primary)]/5 text-[var(--text-main)]"
                            : "border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-muted)] hover:border-[var(--primary)]/40 hover:text-[var(--text-main)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleClient(client.id)}
                          className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                        />
                        <span className="min-w-0 truncate font-medium">{client.name}</span>
                      </label>
                    );
                  })}
                </div>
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
              {filteredUsers.map((user) => (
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                  {clients.map((client) => (
                    <label
                      key={client.id}
className="flex items-center gap-2 border border-[var(--border-soft)] rounded-lg px-3 py-2 text-sm text-[var(--text-muted)]"                    >
                      <input
                        type="checkbox"
                        checked={editForm.clientIds.includes(client.id)}
                        onChange={() => toggleEditClient(client.id)}
                      />
                      {client.name}
                    </label>
                  ))}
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
