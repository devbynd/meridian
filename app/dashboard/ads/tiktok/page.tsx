"use client";

export const dynamic = "force-dynamic";

import Sidebar from "@/components/sidebar";
import AudienceSkeleton from "@/components/skeletons/AudienceSkeleton";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

type Campaign = {
  campaignId: string;
  campaignName: string;
  status?: string | null;
  objective?: string | null;
  budget?: number | null;
  budgetMode?: string | null;
};

const PREVIEW_CAMPAIGNS: Campaign[] = [
  { campaignId: "1846502384019281", campaignName: "August Hotel Awareness", status: "ENABLE", objective: "REACH", budget: 1800, budgetMode: "BUDGET_MODE_DAY" },
  { campaignId: "1846502384019282", campaignName: "Direct Booking Retargeting", status: "ENABLE", objective: "WEB_CONVERSIONS", budget: 1200, budgetMode: "BUDGET_MODE_DAY" },
  { campaignId: "1846502384019283", campaignName: "Villa Experience Video Views", status: "ENABLE", objective: "VIDEO_VIEWS", budget: 900, budgetMode: "BUDGET_MODE_DAY" },
  { campaignId: "1846502384019284", campaignName: "Rainy Season Offer", status: "DISABLE", objective: "TRAFFIC", budget: 750, budgetMode: "BUDGET_MODE_DAY" },
  { campaignId: "1846502384019285", campaignName: "Local Dining Discovery", status: "ENABLE", objective: "TRAFFIC", budget: 600, budgetMode: "BUDGET_MODE_DAY" },
];

function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function reportRange() {
  const end = new Date(); end.setDate(end.getDate() - 1);
  const start = new Date(end); start.setDate(start.getDate() - 29);
  return { start: dateString(start), end: dateString(end) };
}
function label(value?: string | null) {
  return value ? value.toLowerCase().split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ") : "—";
}
function statusClass(value?: string | null) {
  return ["ENABLE", "ACTIVE"].includes(value?.toUpperCase() || "")
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

function TikTokCampaignList() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId") || "";
  const preview = searchParams.get("preview") === "1";
  const dates = useMemo(reportRange, []);
  const [collapsed, setCollapsed] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [connected, setConnected] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => { if (status === "unauthenticated") router.push("/login"); }, [status, router]);
  const load = useCallback(async () => {
    if (status !== "authenticated" || !clientId) { setLoading(false); return; }
    if (preview) {
      setCampaigns(PREVIEW_CAMPAIGNS); setConnected(true); setLoading(false); setError(""); return;
    }
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams({ clientId, start: dates.start, end: dates.end });
      const response = await fetch(`/api/tiktok-ads/campaigns?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "Unable to load TikTok campaigns.");
      setConnected(Boolean(data.connected)); setCampaigns(data.campaigns || []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load TikTok campaigns.");
    } finally { setLoading(false); }
  }, [status, clientId, preview, dates]);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? campaigns.filter((campaign) => [campaign.campaignName, campaign.campaignId, campaign.status, campaign.objective].some((value) => value?.toLowerCase().includes(needle))) : campaigns;
  }, [campaigns, query]);

  if (status === "loading") return <AudienceSkeleton />;
  return <div className="flex min-h-screen bg-[var(--app-bg)]">
    <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
    <main className={`ml-0 min-w-0 w-full transition-all duration-300 ${collapsed ? "lg:ml-20 lg:w-[calc(100%-5rem)]" : "lg:ml-56 lg:w-[calc(100%-14rem)]"}`}>
      <div className="p-4 sm:p-6">
        <header className="mb-6">
          <h1 className="text-lg font-black text-[var(--text-main)]">Dashboard / Ads / <span className="font-normal text-[var(--text-muted)]">TikTok Ads</span></h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">Search campaigns and open one to view its complete performance breakdown.</p>
        </header>
        {preview && <div className="mb-4 flex flex-col gap-2 rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-800 sm:flex-row sm:items-center sm:justify-between"><span><strong>Preview mode:</strong> Campaigns use sample data while TikTok developer access is under review.</span><Link href={`/dashboard/ads/tiktok?clientId=${encodeURIComponent(clientId)}`} className="font-bold underline">Exit preview</Link></div>}
        {error && <div className="mb-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>}
        {!clientId ? <Empty title="No client selected" text="Select a client from the sidebar to view TikTok Ads campaigns." /> : !connected && !loading ?
          <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm"><h2 className="text-lg font-black text-[var(--text-main)]">TikTok Ads is not connected</h2><p className="mx-auto my-3 max-w-xl text-sm text-[var(--text-muted)]">Connect an advertiser account before syncing campaign data.</p><div className="flex flex-wrap justify-center gap-2"><Link href={`/dashboard/connections?clientId=${encodeURIComponent(clientId)}`} className="rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white">Connect TikTok Ads</Link><Link href={`/dashboard/ads/tiktok?clientId=${encodeURIComponent(clientId)}&preview=1`} className="rounded-full border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)]">Preview campaigns</Link></div></div>
        : <>
          <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] px-5 py-4 shadow-sm">
            <label className="flex max-w-xl items-center gap-3 text-xs font-semibold text-[var(--text-main)]">Search Campaigns:<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, ID, status, or objective..." className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs font-normal outline-none focus:ring-2 focus:ring-[var(--primary)]" /></label>
          </section>
          <section className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
            <div className="mb-4 flex items-end justify-between"><div><h2 className="text-sm font-black text-[var(--text-main)]">TikTok Campaigns</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Click a campaign to open its detailed metrics, chart, ad groups, and ads.</p></div><p className="text-xs font-semibold text-[var(--text-muted)]">{filtered.length} campaigns</p></div>
            {loading ? <AudienceSkeleton /> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-xs"><thead><tr className="border-b border-[var(--border-soft)] text-[var(--text-muted)]"><th className="px-3 py-2 text-left">Campaign</th><th className="px-3 py-2 text-left">Status</th><th className="px-3 py-2 text-left">Objective</th><th className="px-3 py-2 text-right">Budget</th></tr></thead><tbody>{filtered.length ? filtered.map((campaign) => {
              const href = `/dashboard/ads/tiktok/campaigns/${encodeURIComponent(campaign.campaignId)}?${new URLSearchParams({ clientId, start: dates.start, end: dates.end, ...(preview ? { preview: "1" } : {}) })}`;
              return <tr key={campaign.campaignId} onClick={() => router.push(href)} className="cursor-pointer border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--app-bg)]"><td className="px-3 py-3"><Link href={href} className="font-semibold text-black hover:underline">{campaign.campaignName}</Link><p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{campaign.campaignId}</p></td><td className="px-3 py-3"><span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusClass(campaign.status)}`}>{label(campaign.status)}</span></td><td className="px-3 py-3 text-[var(--text-main)]">{label(campaign.objective)}</td><td className="px-3 py-3 text-right text-[var(--text-main)]">{campaign.budget == null ? "—" : campaign.budget.toLocaleString()}</td></tr>;
            }) : <tr><td colSpan={4} className="py-12 text-center text-[var(--text-muted)]">No campaigns match your search.</td></tr>}</tbody></table></div>}
          </section>
        </>}
      </div>
    </main>
  </div>;
}

function Empty({ title, text }: { title: string; text: string }) { return <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-8 text-center shadow-sm"><h2 className="text-base font-black text-[var(--text-main)]">{title}</h2><p className="mt-2 text-sm text-[var(--text-muted)]">{text}</p></div>; }

export default function TikTokAdsPage() { return <Suspense fallback={<AudienceSkeleton />}><TikTokCampaignList /></Suspense>; }
