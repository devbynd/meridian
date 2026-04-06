"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import Sidebar from "@/components/sidebar";

export default function ConnectionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/meta/connections")
        .then((res) => res.json())
        .then((data) => {
          setConnections(data.connections || []);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [status]);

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
            <Sidebar/>

      {}
      <main className="ml-56 flex-1 p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard / <span className="text-gray-400 font-normal">Connections</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Manage your Meta asset connections and token health</p>
          </div>
          
           <a href="/api/meta/connect"
            className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition"
          >
            + Connect Facebook Page
          </a>
        </div>

        {/* Connections Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-black text-gray-900">Connected Assets</h3>
          </div>
          {connections.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-gray-400 text-sm mb-4">No connected assets yet.</p>
              
               <a href="/api/meta/connect"
                className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition"
              >
                + Connect Facebook Page
              </a>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Asset</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Platform</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Status</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Last Sync</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Action</th>
                </tr>
              </thead>
              <tbody>
                {connections.map((conn) => (
                  <tr key={conn.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-gray-900">{conn.assetName}</td>
                    <td className="px-5 py-3 text-sm text-gray-500 capitalize">{conn.platform}</td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-600">
                        Connected
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-400">
                      {new Date(conn.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <a href="/api/meta/connect" className="text-xs text-red-500 hover:underline font-medium">
                        Reconnect
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm mt-4 p-5">
          <h3 className="text-sm font-black text-gray-900 mb-3">Token Health</h3>
          <div className="bg-yellow-50 border border-yellow-100 rounded-lg px-4 py-3">
            <p className="text-xs text-yellow-700">
              ⚠️ Page Access Tokens expire periodically. Once full page access is granted, tokens will be stored and refreshed automatically.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}