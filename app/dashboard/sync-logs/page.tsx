"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function SyncLogsPage() {
  const { status } = useSession();
  const router = useRouter();

  const [logs, setLogs] = useState<any[]>([]);
      const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/sync-logs")
        .then((res) => res.json())
        .then((data) => {
          setLogs(data.logs || []);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [status]);

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-gray-400 text-sm">Loading sync logs...</div>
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
            Dashboard / <span className="text-gray-400 font-normal">Sync Logs</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Monitor recent Meta sync attempts across all active client assets
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-sm font-black text-gray-900">Recent Sync Activity</h3>
            <span className="text-xs text-gray-400">{logs.length} logs</span>
          </div>

          {logs.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-gray-400">No sync logs yet.</p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Client
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Platform
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Asset
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Status
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Message
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Started
                  </th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">
                    Finished
                  </th>
                </tr>
              </thead>

              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-gray-900">
                      {log.clientName}
                    </td>

                    <td className="px-5 py-3 text-sm text-gray-500 capitalize">
                      {log.platform}
                    </td>

                    <td className="px-5 py-3 text-sm text-gray-500">
                      {log.assetName}
                    </td>

                    <td className="px-5 py-3">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          log.status === "success"
                            ? "bg-green-50 text-green-600"
                            : log.status === "failed"
                            ? "bg-red-50 text-red-600"
                            : "bg-yellow-50 text-yellow-600"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-xs text-gray-500 max-w-xs">
                      {log.message || "No message"}
                    </td>

                    <td className="px-5 py-3 text-xs text-gray-400">
                      {new Date(log.startedAt).toLocaleString()}
                    </td>

                    <td className="px-5 py-3 text-xs text-gray-400">
                      {log.finishedAt ? new Date(log.finishedAt).toLocaleString() : "Running"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}