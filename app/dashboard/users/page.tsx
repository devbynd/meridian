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

  const createUser = async () => {
    setMessage("");

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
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

  const updateUser = async () => {
    if (!editingUser) return;

    setMessage("");

    const res = await fetch(`/api/admin/users/${editingUser.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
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

if (status === "loading" || loading) {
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

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-[var(--text-main)] mb-4">Add User</h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Name"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"            />

            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"            />

            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Password"
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"            />

            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="mb-4">
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
              Visible Clients
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {clients.map((client) => (
                <label
                  key={client.id}
className="flex items-center gap-2 border border-[var(--border-soft)] rounded-lg px-3 py-2 text-sm text-[var(--text-muted)]"
                >
                  <input
                    type="checkbox"
                    checked={form.clientIds.includes(client.id)}
                    onChange={() => toggleClient(client.id)}
                  />
                  {client.name}
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={createUser}
className="px-4 py-2 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold transition"          >
            Create User
          </button>
        </div>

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
                    {user.assignedClients?.length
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
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value })
                  }
className="border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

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