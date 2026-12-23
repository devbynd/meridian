"use client";

import { fetchAnalytics } from "@/lib/analytics-request-cache";

import { Activity, Menu } from "lucide-react";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import SyncLogsSkeleton from "@/components/skeletons/SyncLogsSkeleton";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type SyncLogRow = {
  id: string;
  clientId: string;
  clientName: string;
  platform: string;
  assetName: string;
  status: string;
  message?: string | null;
  startedAt: string;
  finishedAt?: string | null;
};

function platformLabel(platform: string) {
  switch (platform) {
    case "ads":
      return "Meta Ads";
    case "google_ads":
      return "Google Ads";
    case "ga4":
      return "Google Analytics 4";
    case "tiktok_ads":
      return "TikTok Ads";
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    default:
      return platform;
  }
}

export default function SyncLogsPage() {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");

  const [logs, setLogs] = useState<SyncLogRow[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [loading, setLoading] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;

    if (!clientId) {
      setLogs([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchLogs = async () => {
      setLoading(true);
      setLogs([]);

      try {
        const params = new URLSearchParams({ clientId });
        const res = await fetchAnalytics(userId, `/api/sync-logs?${params.toString()}`);
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || "Failed to load sync logs.");
        }

        const selectedClientLogs = Array.isArray(data.logs)
          ? data.logs.filter((log: SyncLogRow) => log.clientId === clientId)
          : [];

        setLogs(selectedClientLogs);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to load sync logs:", error);
          setLogs([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchLogs();

    return () => controller.abort();
  }, [status, userId, clientId]);

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <main className="min-w-0 flex-1">
        <div className="studio-page studio-analytics-page">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open navigation"
            className="studio-menu-trigger min-[1201px]:hidden"
          >
            <Menu size={18} />
          </button>
          <header className="studio-analytics-heading">
            <div>
              <h1 className="studio-heading">Sync Logs</h1>
              <p className="mt-1.5 text-sm text-muted">
                Monitor sync activity for the selected workspace.
              </p>
            </div>
          </header>
          {status === "loading" || loading ? (
            <div role="status" className="studio-tile studio-analytics-panel p-8 text-center text-sm text-muted">
              Loading sync activity...
            </div>
          ) : (
            <section aria-labelledby="sync-activity-title" className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5">
              <header className="studio-overview-card-header mb-4">
                <h2 id="sync-activity-title"><Activity size={17} /> Recent sync activity</h2>
                <span className="text-xs text-muted">{logs.length} {logs.length === 1 ? "log" : "logs"}</span>
              </header>
              {error ? (
                <p role="alert" className="studio-analytics-notice bg-accent-wash text-accent-ink">{error}</p>
              ) : logs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-muted">
                  {clientId ? "No sync logs yet." : "Select a workspace to view sync activity."}
                </p>
              ) : (
                <ul role="list" className="divide-y divide-edge border-t border-edge">
                  {logs.map((log) => {
                    const tone = ["success", "reconnected"].includes(log.status)
                      ? "bg-good-wash text-good"
                      : ["failed", "revoked"].includes(log.status)
                        ? "bg-accent-wash text-accent-ink"
                        : log.status === "disconnected"
                          ? "bg-sunken text-muted"
                          : "bg-warning-wash text-warning";
                    return (
                      <li key={log.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-sm font-semibold text-ink">{log.assetName}</h3>
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>
                              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                              {log.status.replaceAll("_", " ")}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">{platformLabel(log.platform)} {"\u00b7"} {log.clientName}</p>
                          {log.message && <p className="mt-2 break-words text-sm leading-5 text-muted">{log.message}</p>}
                        </div>
                        <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs sm:min-w-[250px]">
                          <div><dt className="text-muted">Started</dt><dd className="mt-1 text-ink"><time dateTime={log.startedAt}>{new Date(log.startedAt).toLocaleString()}</time></dd></div>
                          <div><dt className="text-muted">Finished</dt><dd className="mt-1 text-ink">{log.finishedAt ? <time dateTime={log.finishedAt}>{new Date(log.finishedAt).toLocaleString()}</time> : "Running"}</dd></div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
