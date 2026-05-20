"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function ClientDetailPage() {
  const { status } = useSession();
  const router = useRouter();
  const params = useParams();
  const clientId = params.id as string;
  const [client, setClient] = useState<any>(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && clientId) {
      fetch(`/api/clients/${clientId}`)
        .then((res) => res.json())
        .then((data) => {
          setClient(data.client);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [status, clientId]);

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

  if (!client) {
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
          <p className="text-gray-400">Client not found.</p>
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
      <main className={`ml-56 flex-1 p-6 transition-all duration-300 ${sidebarCollapsed ? "ml-20" : "ml-56"}`}>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Dashboard / <span className="text-gray-400 font-normal">{client.name}</span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Client overview and connected assets</p>
          </div>
          
           <a href="/api/meta/connect"
            className="px-4 py-2 rounded-full bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition"
          >
            + Connect Facebook Page
          </a>
        </div>

        {/* Client Info */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center">
              <span className="text-white font-black text-lg">{client.name.charAt(0)}</span>
            </div>
            <div>
              <h2 className="text-base font-black text-gray-900">{client.name}</h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-600">
                {client.status}
              </span>
            </div>
          </div>
          <p className="text-xs text-gray-400">Created {new Date(client.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
        </div>

        {/* Connected Assets */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="text-sm font-black text-gray-900">Connected Assets</h3>
            <span className="text-xs text-gray-400">{client.assets?.length || 0} assets</span>
          </div>
          {!client.assets || client.assets.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-gray-400 text-sm mb-2">No assets connected yet.</p>
              <p className="text-gray-300 text-xs mb-4">Connect a Facebook Page or Instagram account to start pulling data.</p>
              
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
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Asset ID</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase">Connected</th>
                </tr>
              </thead>
              <tbody>
                {client.assets.map((asset: any) => (
                  <tr key={asset.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-gray-900">{asset.assetName}</td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 capitalize">
                        {asset.platform}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-400">{asset.assetId}</td>
                    <td className="px-5 py-3 text-xs text-gray-400">
                      {new Date(asset.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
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