"use client";

import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Suspense } from "react";

function SelectPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const pendingId = searchParams.get("pending");

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [loading, setLoading] = useState(true);
const [assets, setAssets] = useState<any[]>([]);
const [selectedAssets, setSelectedAssets] = useState<string[]>([]);  
const [clientId, setClientId] = useState("");
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && pendingId) {
      fetch(`/api/meta/pending-pages?pending=${pendingId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.error) {
            setError(data.error);
          } else {
            setAssets(data.assets || []);
            setClientId(data.clientId || "");
          }
          setLoading(false);
        })
        .catch(() => {
          setError("Failed to load pages");
          setLoading(false);
        });
    }
  }, [status, pendingId]);

  const toggleAsset = (assetId: string) => {
  setSelectedAssets((prev) =>
    prev.includes(assetId)
      ? prev.filter((id) => id !== assetId)
      : [...prev, assetId]
  );
};

const handleConnect = async () => {
  if (!pendingId) return;

  if (selectedAssets.length === 0) {
    setError("Please select at least one asset");
    return;
  }

  setSubmitting("selected");
  setError("");

  try {
    const res = await fetch("/api/meta/confirm-page", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pendingId, selectedAssets }),
    });

    const data = await res.json();

    if (data.error) {
      setError(data.error);
      setSubmitting(null);
      return;
    }

    router.push(`/dashboard/clients?connected=facebook&clientId=${clientId}`);
  } catch {
    setError("Failed to connect selected assets");
    setSubmitting(null);
  }
};
  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-tile">
        <div className="text-muted text-sm">Loading pages...</div>
      </div>
    );
  }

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
        <div className="mb-6">
          <h1 className="studio-heading break-words">
            Select Assets
          </h1>
          <p className="text-xs text-muted mt-0.5">
Choose which Facebook and Instagram assets to connect to this client          </p>
        </div>

        {error && (
          <div className="bg-accent-wash border border-edge rounded-lg px-4 py-2 mb-4">
            <p className="text-accent-ink text-xs">{error}</p>
          </div>
        )}

        <div className="studio-tile shadow-sm">
          {assets.length === 0 ? (
  <div className="px-5 py-12 text-center">
    <p className="text-muted text-sm">No assets available.</p>
  </div>
) : (
  <div>
    <div className="divide-y divide-edge">
      {assets.map((asset) => {
        const isSelected = selectedAssets.includes(asset.id);

        return (
          <button
            key={asset.id}
            type="button"
            onClick={() => toggleAsset(asset.id)}
            className={`w-full px-5 py-4 flex items-center justify-between text-left transition ${
              isSelected ? "bg-accent-wash" : "hover:bg-canvas"
            }`}
          >
            <div>
              <p className="text-sm font-semibold text-ink">
                {asset.assetName}
              </p>

              <p className="text-xs text-muted">
                {asset.platform === "facebook"
                  ? "Facebook Page"
                  : "Instagram Account"}{" "}
                • Connected through {asset.pageName}
              </p>
            </div>

            <div
              className={`w-5 h-5 rounded border flex items-center justify-center ${
                isSelected
                  ? "bg-action border-accent-ink"
                  : "border-outline"
              }`}
            >
              {isSelected && (
                <span className="text-on-action text-xs font-bold">✓</span>
              )}
            </div>
          </button>
        );
      })}
    </div>

    <div className="px-5 py-4 border-t border-edge flex justify-end">
      <button
        onClick={handleConnect}
        disabled={submitting === "selected"}
        className="px-4 py-2 rounded-lg bg-action text-on-action text-xs font-semibold hover:bg-action-hover transition disabled:opacity-50"
      >
        {submitting === "selected"
          ? "Connecting..."
          : `Connect ${selectedAssets.length} Selected Asset${
              selectedAssets.length === 1 ? "" : "s"
            }`}
      </button>
    </div>
  </div>
)}
          
        </div>
      </main>
    </div>
  );
}
export default function SelectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-tile">
          <div className="text-sm text-muted">Loading...</div>
        </div>
      }
    >
      <SelectPageContent />
    </Suspense>
  );
}