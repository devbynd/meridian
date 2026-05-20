"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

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
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-sm text-gray-400">Loading users...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar
                          collapsed={sidebarCollapsed}
                          onToggle={() => setSidebarCollapsed((prev) => !prev)}
                        />
                
                        <main
                          className={`flex-1 p-6 transition-all duration-300 ${
                            sidebarCollapsed ? "ml-20" : "ml-56"
                          }`}
                        >
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center">
            <h2 className="text-lg font-black text-gray-900 mb-2">Unauthorized</h2>
            <p className="text-sm text-gray-500">Only admins can manage users.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
                        collapsed={sidebarCollapsed}
                        onToggle={() => setSidebarCollapsed((prev) => !prev)}
                      />
              
                      <main
                        className={`flex-1 p-6 transition-all duration-300 ${
                          sidebarCollapsed ? "ml-20" : "ml-56"
                        }`}
                      >
        <div className="mb-6">
          <h1 className="text-lg font-black text-gray-900">
            Dashboard / <span className="text-gray-400 font-normal">Users</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Manage user access and assigned clients
          </p>
        </div>

        {message && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-blue-700">{message}</p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-4">Add User</h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Name"
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />

            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />

            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Password"
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />

            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-500 mb-2">
              Visible Clients
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {clients.map((client) => (
                <label
                  key={client.id}
                  className="flex items-center gap-2 border border-gray-100 rounded-lg px-3 py-2 text-sm text-gray-600"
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
            className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold"
          >
            Create User
          </button>
        </div>

          {/* Search Bar */}
<div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4">
  <div className="relative w-full">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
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
      className="w-full border border-gray-200 rounded-xl pl-11 pr-4 py-2.5 text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500 transition"
    />
  </div>
</div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-black text-gray-900">Existing Users</h3>
          </div>

          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Name</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Email</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Role</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Clients</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-5 py-3 text-sm font-medium text-gray-900">
                    {user.name}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-500">
                    {user.email}
                  </td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                      {user.role}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-500">
                    {user.assignedClients?.length
                      ? user.assignedClients.map((client: any) => client.name).join(", ")
                      : "No clients assigned"}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openEditUser(user)}
                        className="text-xs font-semibold text-gray-600 hover:underline"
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

        {editingUser && (
          <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center px-4">
            <div className="bg-white rounded-xl shadow-lg border border-gray-100 w-full max-w-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-sm font-black text-gray-900">Edit User</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Update user details and assigned clients
                  </p>
                </div>

                <button
                  onClick={() => setEditingUser(null)}
                  className="text-xs text-gray-400 hover:text-gray-700"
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
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />

                <input
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  placeholder="Email"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />

                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) =>
                    setEditForm({ ...editForm, password: e.target.value })
                  }
                  placeholder="New password, leave blank to keep current"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />

                <select
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value })
                  }
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="mb-5">
                <p className="text-xs font-semibold text-gray-500 mb-2">
                  Visible Clients
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                  {clients.map((client) => (
                    <label
                      key={client.id}
                      className="flex items-center gap-2 border border-gray-100 rounded-lg px-3 py-2 text-sm text-gray-600"
                    >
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
                  className="px-4 py-2 rounded-full border border-gray-200 text-xs font-semibold text-gray-600"
                >
                  Cancel
                </button>

                <button
                  onClick={updateUser}
                  className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}