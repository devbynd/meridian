"use client";

import Sidebar from "@/components/sidebar";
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
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");

  const [logs, setLogs] = useState<SyncLogRow[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);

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
        const res = await fetch(`/api/sync-logs?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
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
  }, [status, clientId]);

  if (status === "loading" || loading) {
    return <SyncLogsSkeleton />;
  }

  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
      />

      <main
        className={`flex-1 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <div className="mb-6">
            <h1 className="text-lg font-black text-[var(--text-main)]">
              Dashboard /{" "}
              <span className="text-[var(--text-muted)] font-normal">
                Sync Logs
              </span>
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Monitor recent sync activity for the selected client
            </p>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm">
            <div className="px-5 py-4 border-b border-[var(--border-soft)] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-black text-[var(--text-main)]">
                Recent Sync Activity
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                {logs.length} logs
              </span>
            </div>

            {logs.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm text-[var(--text-muted)]">
                  No sync logs yet.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-4 lg:hidden">
                  {logs.map((log) => (
                    <article
                      key={log.id}
                      className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-[var(--text-main)]">
                            {log.assetName}
                          </p>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            {log.clientName} · {platformLabel(log.platform)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                            log.status === "success"
                              ? "bg-green-500/10 text-green-400"
                              : log.status === "reconnected"
                                ? "bg-green-500/10 text-green-600"
                                : log.status === "failed"
                                  ? "bg-red-500/10 text-red-400"
                                  : log.status === "revoked"
                                    ? "bg-red-500/10 text-red-500"
                                    : log.status === "disconnected"
                                      ? "bg-slate-500/10 text-slate-500"
                                      : "bg-yellow-500/10 text-yellow-400"
                          }`}
                        >
                          {log.status}
                        </span>
                      </div>

                      <div className="mt-4 space-y-3 text-xs">
                        <div>
                          <p className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            Message
                          </p>
                          <p className="mt-1 break-words leading-5 text-[var(--text-main)]">
                            {log.message || "No message"}
                          </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              Started
                            </p>
                            <p className="mt-1 text-[var(--text-main)]">
                              {new Date(log.startedAt).toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              Finished
                            </p>
                            <p className="mt-1 text-[var(--text-main)]">
                              {log.finishedAt
                                ? new Date(log.finishedAt).toLocaleString()
                                : "Running"}
                            </p>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                <table className="min-w-[1100px] w-full">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)]">
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Client
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Platform
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Asset
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Status
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Message
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Started
                      </th>
                      <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Finished
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-b border-[var(--border-soft)] last:border-0"
                      >
                        <td className="px-5 py-3 text-sm font-medium text-[var(--text-main)]">
                          {log.clientName}
                        </td>

                        <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                          {platformLabel(log.platform)}
                        </td>

                        <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                          {log.assetName}
                        </td>

                        <td className="px-5 py-3">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-semibold ${
                              log.status === "success"
                                ? "bg-green-500/10 text-green-400"
                                : log.status === "reconnected"
                                  ? "bg-green-500/10 text-green-600"
                                : log.status === "failed"
                                  ? "bg-red-500/10 text-red-400"
                                  : log.status === "revoked"
                                    ? "bg-red-500/10 text-red-500"
                                    : log.status === "disconnected"
                                      ? "bg-slate-500/10 text-slate-500"
                                  : "bg-yellow-500/10 text-yellow-400"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>

                        <td className="px-5 py-3 text-xs text-[var(--text-muted)] max-w-xs">
                          {log.message || "No message"}
                        </td>

                        <td className="px-5 py-3 text-xs text-[var(--text-muted)]">
                          {new Date(log.startedAt).toLocaleString()}
                        </td>

                        <td className="px-5 py-3 text-xs text-[var(--text-muted)]">
                          {log.finishedAt
                            ? new Date(log.finishedAt).toLocaleString()
                            : "Running"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
