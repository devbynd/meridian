"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

export default function ClientsPage() {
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
      body: JSON.stringify({
        name: newClientName,
      }),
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

  const handleArchive = async (id: string) => {
    await fetch(`/api/clients/${id}`, {
      method: "DELETE",
    });
    fetchClients();
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="text-3xl font-black text-gray-900 mb-2">BYND</div>
          <div className="text-gray-400 text-sm">Loading...</div>
        </div>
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
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard / <span className="text-gray-400 font-normal">All Clients</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Manage your agency clients</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowForm(!showForm)}
              className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition"
            >
              + Add Client
            </button>
          </div>
        </div>

        {successMessage && (
          <div className="bg-green-50 border border-green-100 rounded-lg px-4 py-2.5 mb-6">
            <p className="text-xs text-green-700">{successMessage}</p>
          </div>
        )}

        {showForm && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-gray-900 mb-4">Add New Client</h3>

            {error && (
              <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2 mb-3">
                <p className="text-red-600 text-xs">{error}</p>
              </div>
            )}

            <div className="flex gap-3">
              <input
                type="text"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddClient()}
                placeholder="Client name e.g. Acme Corp"
                className="flex-1 border border-gray-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <button
                onClick={handleAddClient}
                disabled={adding}
                className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition disabled:opacity-50"
              >
                {adding ? "Adding..." : "Add"}
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>

            <p className="text-xs text-gray-400 mt-3">
              Add the client first, then connect Facebook from the client row to automatically attach Facebook and any linked Instagram account.
            </p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-sm font-black text-gray-900">Active Clients</h3>
            <span className="text-xs text-gray-400">{clients.length} clients</span>
          </div>

          {clients.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-gray-400 text-sm mb-2">No clients yet.</p>
              <p className="text-gray-300 text-xs">Click "Add Client" to get started.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                 <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Client</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Status</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Connections</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Token Health</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Last Sync</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Created</th>
<th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Action</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => {
                  const facebookAsset = client.assets?.find(
                    (asset: any) => asset.platform === "facebook"
                  );
                  const instagramAsset = client.assets?.find(
                    (asset: any) => asset.platform === "instagram"
                  );

                  const isJustConnected = connectedClientId === client.id;

                  return (
                  <tr key={client.id} className="border-b border-gray-50 last:border-0">
  <td className="px-5 py-3">
    <div className="flex items-center gap-2">
      <div className="w-7 h-7 rounded bg-red-500 flex items-center justify-center">
        <span className="text-white text-xs font-bold">
          {client.name.charAt(0)}
        </span>
      </div>
      <span className="text-sm font-medium text-gray-900">{client.name}</span>
    </div>
  </td>

  <td className="px-5 py-3">
    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-600">
      {client.status}
    </span>
  </td>

  <td className="px-5 py-3">
    <div className="flex flex-wrap gap-2">
      <span
        className={`px-2 py-1 rounded-full text-xs font-semibold ${
          facebookAsset
            ? "bg-blue-50 text-blue-600"
            : "bg-gray-100 text-gray-500"
        }`}
      >
        Facebook {facebookAsset ? "Connected" : "Not Connected"}
      </span>

      <span
        className={`px-2 py-1 rounded-full text-xs font-semibold ${
          instagramAsset
            ? "bg-pink-50 text-pink-600"
            : "bg-gray-100 text-gray-500"
        }`}
      >
        Instagram {instagramAsset ? "Connected" : "Not Connected"}
      </span>

      {isJustConnected && (
        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-600">
          Updated
        </span>
      )}
    </div>
  </td>

  <td className="px-5 py-3">
    <div className="flex flex-col gap-2">
      {client.assets?.length > 0 ? (
        client.assets.map((asset: any) => {
          const isExpired =
            asset.token?.expiresAt && new Date(asset.token.expiresAt) < new Date();

          return (
            <span
              key={asset.id}
              className={`inline-flex w-fit px-2 py-1 rounded-full text-xs font-semibold ${
                asset.token
                  ? isExpired
                    ? "bg-red-50 text-red-600"
                    : "bg-green-50 text-green-600"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {asset.platform.charAt(0).toUpperCase() + asset.platform.slice(1)}{" "}
              {asset.token ? (isExpired ? "Token Expired" : "Healthy") : "No Token"}
            </span>
          );
        })
      ) : (
        <span className="text-xs text-gray-400">No token data</span>
      )}
    </div>
  </td>

  <td className="px-5 py-3">
    <div className="flex flex-col gap-2">
      {client.assets?.length > 0 ? (
        client.assets.map((asset: any) => (
          <span key={asset.id} className="text-xs text-gray-500">
            {asset.platform.charAt(0).toUpperCase() + asset.platform.slice(1)}:{" "}
            {asset.latestSync
              ? new Date(asset.latestSync).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "Never synced"}
          </span>
        ))
      ) : (
        <span className="text-xs text-gray-400">No sync history</span>
      )}
    </div>
  </td>

  <td className="px-5 py-3 text-xs text-gray-400">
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
        className="text-xs text-gray-600 hover:underline font-medium"
      >
        {facebookAsset ? "Reconnect Facebook" : "Connect Facebook"}
      </button>

      <button
        onClick={() => handleArchive(client.id)}
        className="text-xs text-red-500 hover:underline font-medium"
      >
        Archive
      </button>
    </div>
  </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}