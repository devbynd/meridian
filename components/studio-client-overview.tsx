"use client";

import Link from "next/link";
import { ArrowUpRight, TrendingUp, Users } from "lucide-react";
import { StudioAvatar } from "@/components/studio-avatar";
import { StudioSparkline } from "@/components/studio-sparkline";
import {
  studioCompact,
  studioDate,
  studioNumber,
  studioParams,
  useStudioResource,
  type StudioTraffic,
} from "@/components/studio-readouts";

export type ClientSource = {
  id: string;
  platform: string;
  assetName: string;
  latestSync?: string | null;
  status?: string;
  token?: { expiresAt: string | null } | null;
  health?: "healthy" | "expired" | "attention" | "unknown";
};

export function useClientSources(clientId: string | undefined) {
  const query = clientId ? studioParams(clientId) : null;
  const { value: ga } = useStudioResource<{
    gaProperties: {
      id: string;
      propertyId: string;
      propertyName?: string | null;
      status: string;
      lastSyncedAt?: string;
    }[];
  }>(query ? `/api/ga4/property?${query}` : null);
  const { value: google } = useStudioResource<{
    account?: {
      id: string;
      accountName?: string;
      customerId: string;
      status: string;
      lastSyncedAt?: string;
    };
    oauth?: { connected: boolean };
  }>(query ? `/api/google-ads/account?${query}` : null);
  const { value: tiktok } = useStudioResource<{
    connected: boolean;
    account?: {
      id: string;
      advertiserName?: string;
      advertiserId: string;
      connectionMode?: string;
      tokenExpiresAt?: string;
      lastSyncedAt?: string;
    };
  }>(query ? `/api/tiktok-ads/account?${query}` : null);
  const sources: ClientSource[] = (ga?.gaProperties ?? [])
    .filter((property) => property.status === "active")
    .map((property) => ({
      id: `ga-${property.id}`,
      platform: "ga4",
      assetName: property.propertyName || property.propertyId,
      latestSync: property.lastSyncedAt,
      health: property.lastSyncedAt ? "healthy" : "unknown",
    }));
  if (google?.account?.status === "active")
    sources.push({
      id: `google-${google.account.id}`,
      platform: "google_ads",
      assetName: google.account.accountName || google.account.customerId,
      latestSync: google.account.lastSyncedAt,
      health: google.oauth?.connected ? "healthy" : "attention",
    });
  if (tiktok?.connected && tiktok.account)
    sources.push({
      id: `tiktok-${tiktok.account.id}`,
      platform: "tiktok_ads",
      assetName: tiktok.account.advertiserName || tiktok.account.advertiserId,
      latestSync: tiktok.account.lastSyncedAt,
      health:
        tiktok.account.tokenExpiresAt && Date.parse(tiktok.account.tokenExpiresAt) < Date.now()
          ? "expired"
          : tiktok.account.lastSyncedAt
            ? "healthy"
            : "unknown",
    });
  return sources;
}

export function ClientOverviewCards({
  clientId,
  assets,
  isAdmin,
}: {
  clientId: string;
  assets: ClientSource[];
  isAdmin: boolean;
}) {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 29);
  const query = studioParams(clientId, studioDate(start), studioDate(today));
  const platform = assets.some((asset) => asset.platform === "instagram")
    ? "instagram"
    : assets.some((asset) => asset.platform === "facebook")
      ? "facebook"
      : null;
  const { value: metrics } = useStudioResource<{ metrics: Record<string, unknown>[] }>(
    platform ? `/api/meta/metrics?${query}&platform=${platform}` : null,
  );
  const { value: traffic } = useStudioResource<StudioTraffic>(
    `/api/ga4/traffic-acquisition?${query}`,
  );
  const { value: access, loading: accessLoading } = useStudioResource<{
    users: { id: string; name: string; role: string; assignedClients: { id: string }[] }[];
  }>(isAdmin ? "/api/admin/users" : null);
  const users =
    access?.users?.filter(
      (user) =>
        user.role === "admin" || user.assignedClients?.some((client) => client.id === clientId),
    ) ?? [];
  const visibilityKey = platform === "instagram" ? "reach" : "page_views_total";
  const engagementKey = platform === "instagram" ? "accounts_engaged" : "page_post_engagements";
  const days = [...(metrics?.metrics ?? [])].sort((first, second) =>
    String(first.date).localeCompare(String(second.date)),
  );
  const series = days.map((day) =>
    typeof day[visibilityKey] === "number" ? (day[visibilityKey] as number) : null,
  );
  const sum = (values: (number | null)[]) =>
    values.some((value) => value !== null)
      ? values.reduce<number>((total, value) => total + (value ?? 0), 0)
      : null;
  const visibility = sum(series);
  const engagement = sum(
    days.map((day) =>
      typeof day[engagementKey] === "number" ? (day[engagementKey] as number) : null,
    ),
  );

  return (
    <div className="studio-client-insights">
      <section className="studio-tile" aria-label="Last 30 days">
        <h3>
          <TrendingUp size={16} />
          Last 30 days
        </h3>
        <dl className="studio-client-snapshot">
          <div>
            <dt>{platform === "instagram" ? "Daily reach total" : "Page views"}</dt>
            <dd>{visibility === null ? "—" : studioCompact.format(visibility)}</dd>
          </div>
          <div>
            <dt>Engagements</dt>
            <dd>{engagement === null ? "—" : studioNumber.format(engagement)}</dd>
          </div>
          <div>
            <dt>Site sessions</dt>
            <dd>{traffic?.summary ? studioNumber.format(traffic.summary.sessions) : "—"}</dd>
          </div>
        </dl>
        <StudioSparkline values={series} />
      </section>
      <section className="studio-tile" aria-label="Who can see this client">
        <h3>
          <Users size={16} />
          Who can see this client
        </h3>
        {users.length ? (
          <ul className="studio-client-access">
            {users.map((user) => (
              <li key={user.id}>
                <StudioAvatar name={user.name} className="size-8" />
                <span>{user.name}</span>
                <small>{user.role === "admin" ? "Admin" : "Assigned"}</small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="studio-overview-empty mt-3">
            {isAdmin
              ? accessLoading
                ? "Loading access…"
                : "No access details available."
              : "Your agency admin manages workspace access."}
          </p>
        )}
        {isAdmin && (
          <Link className="studio-tile-link mt-3" href="/dashboard/users">
            Manage users
            <ArrowUpRight size={13} />
          </Link>
        )}
      </section>
    </div>
  );
}
