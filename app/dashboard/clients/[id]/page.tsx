"use client";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function ClientDetailPage() {
  const { status } = useSession();
  const router = useRouter();
  const params = useParams();
  const clientId = params.id as string;
  const [client, setClient] = useState<any>(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  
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
      <div className="min-h-screen flex items-center justify-center bg-tile">
        <div className="text-center">
          <div className="text-3xl font-black text-ink mb-2">BYND</div>
          <div className="text-muted text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex min-h-screen bg-canvas">
       <Sidebar
               collapsed={sidebarCollapsed}
               onToggle={() => setSidebarCollapsed((prev) => !prev)}
             />
     
             <main
               className={`flex-1 p-6 transition-all duration-300 ${
                 sidebarCollapsed ? "ml-20" : "ml-56"
               }`}
             >
          <p className="text-muted">Client not found.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />
      <main className={`ml-56 flex-1 p-6 transition-all duration-300 ${sidebarCollapsed ? "ml-20" : "ml-56"}`}>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="studio-heading break-words">
              Dashboard / <span className="text-muted font-normal">{client.name}</span>
            </h1>
            <p className="text-xs text-muted mt-0.5">Client overview and connected assets</p>
          </div>
          
           <a href="/api/meta/connect"
            className="px-4 py-2 rounded-full bg-action text-on-action text-xs font-semibold hover:bg-action-hover transition"
          >
            + Connect Facebook Page
          </a>
        </div>

        {/* Client Info */}
        <div className="studio-tile shadow-sm p-5 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-action flex items-center justify-center">
              <span className="text-on-action font-black text-lg">{client.name.charAt(0)}</span>
            </div>
            <div>
              <h2 className="text-base font-black text-ink">{client.name}</h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-good-wash text-good">
                {client.status}
              </span>
            </div>
          </div>
          <p className="text-xs text-muted">Created {new Date(client.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
        </div>

        {/* Connected Assets */}
        <div className="studio-tile shadow-sm">
          <div className="px-5 py-4 border-b border-edge flex justify-between items-center">
            <h3 className="text-sm font-black text-ink">Connected Assets</h3>
            <span className="text-xs text-muted">{client.assets?.length || 0} assets</span>
          </div>
          {!client.assets || client.assets.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-muted text-sm mb-2">No assets connected yet.</p>
              <p className="text-muted text-xs mb-4">Connect a Facebook Page or Instagram account to start pulling data.</p>
              
               <a href="/api/meta/connect"
                className="px-4 py-2 rounded-full bg-action text-on-action text-xs font-semibold hover:bg-action-hover transition"
              >
                + Connect Facebook Page
              </a>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-edge">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase">Asset</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase">Platform</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase">Asset ID</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase">Connected</th>
                </tr>
              </thead>
              <tbody>
                {client.assets.map((asset: any) => (
                  <tr key={asset.id} className="border-b border-edge last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-ink">{asset.assetName}</td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-info-wash text-info capitalize">
                        {asset.platform}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">{asset.assetId}</td>
                    <td className="px-5 py-3 text-xs text-muted">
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