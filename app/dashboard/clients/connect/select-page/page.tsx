"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Suspense } from "react";

function SelectPageContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const pendingId = searchParams.get("pending");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<any[]>([]);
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
            setPages(data.pages || []);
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

  const handleConnect = async (pageId: string) => {
    if (!pendingId) return;

    setSubmitting(pageId);
    setError("");

    try {
      const res = await fetch("/api/meta/confirm-page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pendingId, pageId }),
      });

      const data = await res.json();

      if (data.error) {
        setError(data.error);
        setSubmitting(null);
        return;
      }

      router.push(`/dashboard/clients?connected=facebook&clientId=${clientId}`);
    } catch {
      setError("Failed to connect selected page");
      setSubmitting(null);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-gray-400 text-sm">Loading pages...</div>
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
            Select Facebook Page
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Choose which Facebook Page to connect to this client
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-lg px-4 py-2 mb-4">
            <p className="text-red-600 text-xs">{error}</p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          {pages.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-gray-400 text-sm">No pages available.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {pages.map((page) => (
                <div
                  key={page.id}
                  className="px-5 py-4 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{page.name}</p>
                    <p className="text-xs text-gray-400">{page.id}</p>
                  </div>

                  <button
                    onClick={() => handleConnect(page.id)}
                    disabled={submitting === page.id}
                    className="px-4 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition disabled:opacity-50"
                  >
                    {submitting === page.id ? "Connecting..." : "Use this Page"}
                  </button>
                </div>
              ))}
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
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="text-sm text-gray-400">Loading...</div>
        </div>
      }
    >
      <SelectPageContent />
    </Suspense>
  );
}