"use client";

import { fetchAnalytics, clearDashboardCache } from "@/lib/analytics-request-cache";

import {
  AlertTriangle,
  CalendarDays,
  Link2,
  Menu,
  RefreshCcw,
  ShieldCheck,
  Trash2,
  Unplug,
  X,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";
import ConnectionsSkeleton from "@/components/skeletons/ConnectionsSkeleton";
import { useTikTokConnection } from "@/components/tiktok-organic-analytics";

type ConnectedAsset = {
  id: string;
  recordId: string;
  assetName: string;
  platform: string;
  status?: string | null;
  credentialStatus?: CredentialStatus;
  reconnectReason?: string | null;
  tokenExpiresAt?: string | null;
  tokenLastRefreshed?: string | null;
  createdAt: string;
  updatedAt?: string;
};

type CredentialStatus = "connected" | "expiring_soon" | "reconnect_required";

type MetaConnection = {
  id: string;
  clientId: string;
  platform: string;
  assetId: string;
  assetName: string;
  status?: string | null;
  credentialStatus?: CredentialStatus;
  reconnectReason?: string | null;
  tokenExpiresAt?: string | null;
  tokenLastRefreshed?: string | null;
  createdAt: string;
};

type GoogleAdsAccount = {
  id: string;
  customerId: string;
  accountName?: string | null;
  managerCustomerId?: string | null;
  status?: string | null;
  createdAt: string;
};

type TikTokAdsAccount = {
  id: string;
  advertiserId: string;
  advertiserName?: string | null;
  status?: string | null;
  createdAt?: string | null;
};

function platformLabel(platform?: string) {
  switch (platform) {
    case "ads":
      return "Meta Ads";
    case "google_ads":
      return "Google Ads";
    case "tiktok_ads":
      return "TikTok Ads";
    case "tiktok":
      return "TikTok Analytics";
    case "ga4":
      return "Google Analytics 4";
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    default:
      return platform || "Unknown";
  }
}

function isAdPlatform(platform?: string) {
  return ["ads", "google_ads", "tiktok_ads"].includes(platform || "");
}

function normalizeConnectionStatus(status?: string | null) {
  return status || "active";
}

function effectiveConnectionStatus(
  status?: string | null,
  credentialStatus?: CredentialStatus,
) {
  const normalized = normalizeConnectionStatus(status);

  if (
    normalized === "active" &&
    (credentialStatus === "reconnect_required" ||
      credentialStatus === "expiring_soon")
  ) {
    return credentialStatus;
  }

  return normalized;
}

function statusLabel(
  status?: string | null,
  credentialStatus?: CredentialStatus,
) {
  switch (effectiveConnectionStatus(status, credentialStatus)) {
    case "active":
      return "Connected";
    case "expiring_soon":
      return "Token expiring soon";
    case "reconnect_required":
      return "Reconnect required";
    case "revoked":
      return "Access revoked";
    default:
      return "Disconnected";
  }
}

function statusBadgeClass(
  status?: string | null,
  credentialStatus?: CredentialStatus,
) {
  switch (effectiveConnectionStatus(status, credentialStatus)) {
    case "active":
      return "bg-good-wash text-good";
    case "expiring_soon":
      return "bg-warning-wash text-warning";
    case "reconnect_required":
      return "bg-accent-wash text-accent-ink";
    case "revoked":
      return "bg-accent-wash text-accent-ink";
    default:
      return "bg-sunken text-muted";
  }
}

function PlatformMark({ platform }: { platform: string }) {
  const initials: Record<string, string> = {
    ga4: "GA",
    ads: "M",
    google_ads: "G",
    tiktok_ads: "T",
    tiktok: "T",
    facebook: "f",
    instagram: "ig",
  };

  return (
    <span
      aria-hidden="true"
      className={`studio-channel-badge studio-platform-${platform} size-9!`}
    >
      {initials[platform] ?? <Link2 size={16} />}
    </span>
  );
}

function ConnectionBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: string;
}) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-4 ${tone}`}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

function ProviderPanel({
  platform,
  description,
  status,
  children,
}: {
  platform: string;
  description: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`connection-provider-${platform}`}
      className="studio-tile studio-analytics-panel @container flex min-w-0 flex-col gap-4 p-4 sm:p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <PlatformMark platform={platform} />
          <div className="min-w-0">
            <h2 id={`connection-provider-${platform}`} className="text-[15px] font-semibold text-ink">
              {platformLabel(platform)}
            </h2>
            <p className="mt-0.5 text-sm text-muted">{description}</p>
          </div>
        </div>
        {status}
      </header>
      {children}
    </section>
  );
}

function ConnectionField({
  label,
  hint,
  className = "",
  ...inputProps
}: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className={`grid min-w-0 content-start gap-1.5 text-xs font-medium text-ink ${className}`}>
      <span>
        {label}
        {hint && <span className="ml-1 font-normal text-muted">{hint}</span>}
      </span>
      <input
        type="text"
        {...inputProps}
        className="studio-field min-h-10 border-edge"
      />
    </label>
  );
}

function ProviderMessage({ message }: { message: string }) {
  if (!message) return null;

  const tone = message.includes("successfully")
    ? "bg-good-wash text-good"
    : "bg-accent-wash text-accent-ink";
  return (
    <p role="status" className={`studio-analytics-notice ${tone}`}>
      {message}
    </p>
  );
}

export default function ConnectionsPage() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  return (
    <ConnectionsContent key={clientId} clientId={clientId} searchParams={searchParams} />
  );
}

function ConnectionsContent({
  clientId,
  searchParams,
}: {
  clientId: string | null;
  searchParams: ReturnType<typeof useSearchParams>;
}) {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const router = useRouter();
  const [organicVersion, setOrganicVersion] = useState(0);
  const organicStatus = useTikTokConnection(clientId, organicVersion);
  const organicConnection = organicStatus?.connection;
  const [connections, setConnections] = useState<MetaConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapse();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [gaPropertyId, setGaPropertyId] = useState("");
  const [gaPropertyName, setGaPropertyName] = useState("");
  const [gaLoading, setGaLoading] = useState(false);
  const [gaMessage, setGaMessage] = useState("");

  const [adAccountId, setAdAccountId] = useState("");
  const [adAccountName, setAdAccountName] = useState("");
  const [adsLoading, setAdsLoading] = useState(false);
  const [adsMessage, setAdsMessage] = useState("");

  const [googleAdsAccount, setGoogleAdsAccount] =
    useState<GoogleAdsAccount | null>(null);
  const [googleCustomerId, setGoogleCustomerId] = useState("");
  const [googleAccountName, setGoogleAccountName] = useState("");
  const [googleManagerCustomerId, setGoogleManagerCustomerId] = useState("");
  const [googleAdsLoading, setGoogleAdsLoading] = useState(false);
  const [googleAdsMessage, setGoogleAdsMessage] = useState("");
  const [googleOAuthStarting, setGoogleOAuthStarting] = useState(false);
  const [googleAdsOAuth, setGoogleAdsOAuth] = useState({
    connected: false,
    googleEmail: null as string | null,
    connectedAt: null as string | null,
  });

  const [tikTokAdsAccount, setTikTokAdsAccount] =
    useState<TikTokAdsAccount | null>(null);
  const [tikTokAdvertiserId, setTikTokAdvertiserId] = useState("");
  const [tikTokAccountName, setTikTokAccountName] = useState("");
  const [tikTokAccessToken, setTikTokAccessToken] = useState("");
  const [tikTokAdsLoading, setTikTokAdsLoading] = useState(false);
  const [tikTokAdsMessage, setTikTokAdsMessage] = useState("");
  const [tikTokAdvertisers, setTikTokAdvertisers] = useState<Array<{ id: string; name: string }>>([]);
  const [tikTokSelection, setTikTokSelection] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");
  const [disconnectAsset, setDisconnectAsset] =
    useState<ConnectedAsset | null>(null);
  const [activeCampaignCount, setActiveCampaignCount] = useState<number | null>(
    null,
  );
  const [loadingCampaignCount, setLoadingCampaignCount] = useState(false);
  const [permanentRevoke, setPermanentRevoke] = useState(false);
  const [revokeConfirmation, setRevokeConfirmation] = useState("");
  const [connectionActionId, setConnectionActionId] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;

    if (!clientId) {
      setConnections([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchConnections = async () => {
      setLoading(true);
      setConnections([]);

      try {
        const params = new URLSearchParams({ clientId });
        const res = await fetchAnalytics(userId, `/api/meta/connections?${params.toString()}`);
        const data = await res.json();
        if (controller.signal.aborted) return;

        if (!res.ok) {
          throw new Error(data?.error || "Failed to load connected assets.");
        }

        const selectedClientConnections = Array.isArray(data.connections)
          ? data.connections.filter(
              (connection: MetaConnection) => connection.clientId === clientId,
            )
          : [];

        setConnections(selectedClientConnections);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to load connected assets:", error);
          setConnections([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchConnections();

    return () => controller.abort();
  }, [status, userId, clientId]);
  useEffect(() => {
    if (!clientId) return;

    const loadGaProperty = async () => {
      try {
        const res = await fetch(`/api/ga4/property?clientId=${clientId}`);

        const data = await res.json();

        if (data.gaProperties?.length > 0) {
          setGaPropertyId(data.gaProperties[0].propertyId);
          setGaPropertyName(data.gaProperties[0].propertyName || "");
        }
      } catch (err) {
        console.error(err);
      }
    };

    loadGaProperty();
  }, [clientId]);

  useEffect(() => {
    if (!clientId) return;

    const loadAdAccount = async () => {
      try {
        const res = await fetch(`/api/meta/ads/connect?clientId=${clientId}`);
        const data = await res.json();

        if (data.asset) {
          setAdAccountId(data.asset.assetId);
          setAdAccountName(data.asset.assetName || "");
        }
      } catch (err) {
        console.error(err);
      }
    };

    loadAdAccount();
  }, [clientId]);

  useEffect(() => {
    setGoogleAdsAccount(null);
    setGoogleCustomerId("");
    setGoogleAccountName("");
    setGoogleManagerCustomerId("");
    setGoogleAdsMessage("");
    setGoogleAdsOAuth({
      connected: false,
      googleEmail: null,
      connectedAt: null,
    });

    if (!clientId) return;

    const loadGoogleAdsAccount = async () => {
      try {
        const res = await fetch(
          `/api/google-ads/account?clientId=${encodeURIComponent(clientId)}`,
          { cache: "no-store" },
        );
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || "Failed to load Google Ads account.");
        }

        if (data.account) {
          setGoogleAdsAccount(data.account);
          setGoogleCustomerId(data.account.customerId || "");
          setGoogleAccountName(data.account.accountName || "");
          setGoogleManagerCustomerId(data.account.managerCustomerId || "");
        }

        setGoogleAdsOAuth({
          connected: Boolean(data.oauth?.connected),
          googleEmail: data.oauth?.googleEmail || null,
          connectedAt: data.oauth?.connectedAt || null,
        });
      } catch (error) {
        console.error(error);
      }
    };

    loadGoogleAdsAccount();
  }, [clientId]);

  useEffect(() => {
    const googleAdsStatus = searchParams.get("googleAds");

    if (googleAdsStatus === "connected") {
      setGoogleAdsMessage(
        "Google Ads authorization updated successfully. You can now save the account details or sync campaigns.",
      );
      return;
    }

    if (googleAdsStatus === "error") {
      setGoogleAdsMessage(
        searchParams.get("message") ||
          "Google Ads authorization failed. Please try again.",
      );
    }
  }, [searchParams]);

  useEffect(() => {
    setTikTokAdsAccount(null);
    setTikTokAdvertiserId("");
    setTikTokAccountName("");
    setTikTokAccessToken("");
    setTikTokAdsMessage("");

    if (!clientId) return;

    const controller = new AbortController();

    const loadTikTokAdsAccount = async () => {
      try {
        const res = await fetch(
          `/api/tiktok-ads/account?clientId=${encodeURIComponent(clientId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || "Failed to load TikTok Ads account.");
        }

        if (data.account) {
          setTikTokAdsAccount(data.account);
          setTikTokAdvertiserId(data.account.advertiserId || "");
          setTikTokAccountName(data.account.advertiserName || "");
        }
      } catch (error) {
        if (!controller.signal.aborted) console.error(error);
      }
    };

    void loadTikTokAdsAccount();
    return () => controller.abort();
  }, [clientId]);

  useEffect(() => {
    if (searchParams.get("tiktokAds") === "error") {
      setTikTokAdsMessage(searchParams.get("message") || "TikTok authorization failed.");
      return;
    }
    if (searchParams.get("tiktokAds") !== "select" || !clientId) return;
    const controller = new AbortController();
    fetch("/api/tiktok-ads/oauth/advertisers", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load TikTok accounts.");
        setTikTokAdvertisers(data.advertisers || []);
        if (!data.advertisers?.length) setTikTokAdsMessage("No authorized advertiser accounts were found. Connect again and select an account in TikTok.");
      })
      .catch((error) => { if (!controller.signal.aborted) setTikTokAdsMessage(error.message); });
    return () => controller.abort();
  }, [searchParams, clientId]);

  const connectTikTokAdvertiser = async () => {
    if (!tikTokSelection) return;
    setTikTokAdsLoading(true);
    setTikTokAdsMessage("");
    try {
      const response = await fetch("/api/tiktok-ads/oauth/advertisers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, advertiserId: tikTokSelection }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to connect TikTok account.");
      setTikTokAdsAccount(data.account);
      setTikTokAdvertiserId(data.account.advertiserId);
      setTikTokAccountName(data.account.advertiserName || "");
      setTikTokAdvertisers([]);
      clearDashboardCache();
      setTikTokAdsMessage("TikTok Ads connected successfully. Data sync has started.");
      router.replace(`/dashboard/connections?clientId=${encodeURIComponent(clientId || "")}`);
    } catch (error) {
      setTikTokAdsMessage(error instanceof Error ? error.message : "Unable to connect TikTok account.");
    } finally { setTikTokAdsLoading(false); }
  };

  const saveGaProperty = async () => {
    if (!clientId) {
      setGaMessage("Please select a client first.");
      return;
    }

    if (!gaPropertyId.trim()) {
      setGaMessage("Please enter a GA4 Property ID.");
      return;
    }

    setGaLoading(true);
    setGaMessage("");

    try {
      const res = await fetch("/api/ga4/property", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId,
          propertyId: gaPropertyId.trim(),
          propertyName: gaPropertyName.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setGaMessage(data?.error || "Failed to save GA4 property.");
        return;
      }

      clearDashboardCache();
      setGaMessage("GA4 property saved successfully.");
    } catch {
      setGaMessage("Failed to save GA4 property.");
    } finally {
      setGaLoading(false);
    }
  };

  const saveAdAccount = async () => {
    if (!clientId) {
      setAdsMessage("Please select a client first.");
      return;
    }

    if (!adAccountId.trim()) {
      setAdsMessage("Please enter an Ad Account ID.");
      return;
    }

    setAdsLoading(true);
    setAdsMessage("");

    try {
      const res = await fetch("/api/meta/ads/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          adAccountId: adAccountId.trim(),
          adAccountName: adAccountName.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setAdsMessage(data?.error || "Failed to save Ad Account.");
        return;
      }

      clearDashboardCache();
      setAdsMessage("Ad Account saved successfully.");
    } catch {
      setAdsMessage("Failed to save Ad Account.");
    } finally {
      setAdsLoading(false);
    }
  };

  const saveGoogleAdsAccount = async () => {
    if (!clientId) {
      setGoogleAdsMessage("Please select a client first.");
      return;
    }

    if (!googleCustomerId.trim()) {
      setGoogleAdsMessage("Please enter a Google Ads Customer ID.");
      return;
    }

    setGoogleAdsLoading(true);
    setGoogleAdsMessage("");

    try {
      const res = await fetch("/api/google-ads/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          customerId: googleCustomerId.trim(),
          accountName: googleAccountName.trim() || null,
          managerCustomerId: googleManagerCustomerId.trim() || null,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setGoogleAdsMessage(
          data?.error || "Failed to save Google Ads account.",
        );
        return;
      }

      setGoogleAdsAccount(data.account);
      setGoogleCustomerId(data.account.customerId || "");
      setGoogleAccountName(data.account.accountName || "");
      setGoogleManagerCustomerId(data.account.managerCustomerId || "");
      clearDashboardCache();
      setGoogleAdsMessage("Google Ads account saved successfully.");
    } catch {
      setGoogleAdsMessage("Failed to save Google Ads account.");
    } finally {
      setGoogleAdsLoading(false);
    }
  };

  const connectGoogleAds = () => {
    if (!clientId) {
      setGoogleAdsMessage("Please select a client first.");
      return;
    }

    setGoogleOAuthStarting(true);
    setGoogleAdsMessage("");
    window.location.assign(
      `/api/google-ads/oauth/start?clientId=${encodeURIComponent(clientId)}&reconnect=1`,
    );
  };

  const saveTikTokAdsAccount = async () => {
    if (!clientId) {
      setTikTokAdsMessage("Please select a client first.");
      return;
    }

    if (!tikTokAdvertiserId.trim()) {
      setTikTokAdsMessage("Please enter a TikTok Advertiser ID.");
      return;
    }

    if (!tikTokAdsAccount && !tikTokAccessToken.trim()) {
      setTikTokAdsMessage("Please enter a TikTok API access token.");
      return;
    }

    setTikTokAdsLoading(true);
    setTikTokAdsMessage("");

    try {
      const res = await fetch("/api/tiktok-ads/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          advertiserId: tikTokAdvertiserId.trim(),
          advertiserName: tikTokAccountName.trim() || null,
          accessToken: tikTokAccessToken.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setTikTokAdsMessage(
          data?.error || "Failed to save TikTok Ads account.",
        );
        return;
      }

      setTikTokAdsAccount(data.account);
      setTikTokAdvertiserId(data.account.advertiserId || "");
      setTikTokAccountName(data.account.advertiserName || "");
      setTikTokAccessToken("");
      clearDashboardCache();
      setTikTokAdsMessage("TikTok Ads account saved successfully.");
    } catch {
      setTikTokAdsMessage("Failed to save TikTok Ads account.");
    } finally {
      setTikTokAdsLoading(false);
    }
  };

  const updateConnectionStatus = (
    asset: ConnectedAsset,
    nextStatus: string,
  ) => {
    if (asset.platform === "google_ads") {
      setGoogleAdsAccount((current) =>
        current ? { ...current, status: nextStatus } : current,
      );
      if (nextStatus === "revoked") {
        setGoogleAdsOAuth({
          connected: false,
          googleEmail: null,
          connectedAt: null,
        });
      }
      return;
    }

    if (asset.platform === "tiktok_ads") {
      setTikTokAdsAccount((current) =>
        current ? { ...current, status: nextStatus } : current,
      );
      return;
    }

    setConnections((current) =>
      current.map((connection) =>
        connection.id === asset.recordId
          ? {
              ...connection,
              status: nextStatus,
              credentialStatus:
                nextStatus === "active" ? "connected" : connection.credentialStatus,
              reconnectReason:
                nextStatus === "active" ? null : connection.reconnectReason,
            }
          : connection,
      ),
    );
  };

  const openDisconnectModal = async (asset: ConnectedAsset) => {
    setDisconnectAsset(asset);
    setPermanentRevoke(false);
    setRevokeConfirmation("");
    setConnectionMessage("");
    setActiveCampaignCount(null);

    if (!clientId || !isAdPlatform(asset.platform)) return;

    setLoadingCampaignCount(true);

    try {
      const params = new URLSearchParams({
        clientId,
        id: asset.recordId,
        platform: asset.platform,
      });
      const res = await fetch(`/api/connections/assets?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (res.ok && data.hasCampaignCount) {
        setActiveCampaignCount(Number(data.activeCampaignCount || 0));
      }
    } catch (error) {
      console.error("Failed to load active campaign count:", error);
    } finally {
      setLoadingCampaignCount(false);
    }
  };

  const closeDisconnectModal = (force = false) => {
    if (disconnecting && !force) return;
    setDisconnectAsset(null);
    setPermanentRevoke(false);
    setRevokeConfirmation("");
    setActiveCampaignCount(null);
  };

  const confirmDisconnect = async () => {
    if (!clientId || !disconnectAsset) return;

    setDisconnecting(true);
    setConnectionMessage("");

    try {
      if (disconnectAsset.platform === "tiktok") {
        const res = await fetch("/api/tiktok/account", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId, accountId: disconnectAsset.recordId, updatedAt: disconnectAsset.updatedAt }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to disconnect TikTok.");
        setOrganicVersion((version) => version + 1);
        clearDashboardCache();
        setConnectionMessage("TikTok Analytics was disconnected.");
        closeDisconnectModal(true);
        return;
      }
      const res = await fetch("/api/connections/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          id: disconnectAsset.recordId,
          platform: disconnectAsset.platform,
          action: "disconnect",
          permanent: permanentRevoke,
          confirmation: revokeConfirmation,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Unable to disconnect asset.");
      }

      clearDashboardCache();
      updateConnectionStatus(
        disconnectAsset,
        permanentRevoke ? "revoked" : "disconnected",
      );
      setConnectionMessage(
        permanentRevoke
          ? `${disconnectAsset.assetName} access was permanently revoked.`
          : `${disconnectAsset.assetName} was disconnected. Syncing is paused until reconnected.`,
      );
      closeDisconnectModal(true);
    } catch (error) {
      setConnectionMessage(
        error instanceof Error
          ? error.message
          : "Unable to disconnect asset.",
      );
    } finally {
      setDisconnecting(false);
    }
  };

  const reconnectAsset = async (asset: ConnectedAsset) => {
    if (!clientId) return;

    setConnectionActionId(asset.id);
    setConnectionMessage("");

    try {
      const res = await fetch("/api/connections/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          id: asset.recordId,
          platform: asset.platform,
          action: "reconnect",
        }),
      });
      const data = await res.json();

      if (data.requiresAuth && data.reconnectUrl) {
        setConnectionMessage(data.message || "Authorization is required.");
        window.location.assign(data.reconnectUrl);
        return;
      }

      if (!res.ok || !data.success) {
        throw new Error(data?.message || data?.error || "Unable to reconnect.");
      }

      clearDashboardCache();
      updateConnectionStatus(asset, "active");
      setConnectionMessage(`${asset.assetName} was reconnected.`);
    } catch (error) {
      setConnectionMessage(
        error instanceof Error ? error.message : "Unable to reconnect.",
      );
    } finally {
      setConnectionActionId("");
    }
  };

  const connectedAssets: ConnectedAsset[] = [
    ...(organicConnection?.account ? [{
      id: `tiktok-${organicConnection.account.id}`,
      recordId: organicConnection.account.id,
      assetName: "TikTok Analytics",
      platform: "tiktok",
      status: "active",
      createdAt: organicConnection.account.createdAt,
      updatedAt: organicConnection.account.updatedAt,
    }] : []),
    ...connections.map((connection) => ({
      id: `${connection.platform}-${connection.id}`,
      recordId: connection.id,
      assetName: connection.assetName,
      platform: connection.platform,
      status: connection.status,
      credentialStatus: connection.credentialStatus,
      reconnectReason: connection.reconnectReason,
      tokenExpiresAt: connection.tokenExpiresAt,
      tokenLastRefreshed: connection.tokenLastRefreshed,
      createdAt: connection.createdAt,
    })),
    ...(googleAdsAccount
      ? [
          {
            id: `google-ads-${googleAdsAccount.id}`,
            recordId: googleAdsAccount.id,
            assetName:
              googleAdsAccount.accountName ||
              `Google Ads ${googleAdsAccount.customerId}`,
            platform: "google_ads",
            status: googleAdsAccount.status,
            createdAt: googleAdsAccount.createdAt,
          },
        ]
      : []),
    ...(tikTokAdsAccount
      ? [
          {
            id: `tiktok-ads-${tikTokAdsAccount.id}`,
            recordId: tikTokAdsAccount.id,
            assetName:
              tikTokAdsAccount.advertiserName ||
              `TikTok Ads ${tikTokAdsAccount.advertiserId}`,
            platform: "tiktok_ads",
            status: tikTokAdsAccount.status,
            createdAt: tikTokAdsAccount.createdAt || new Date().toISOString(),
          },
        ]
      : []),
  ];

  const metaAssets = connectedAssets.filter((asset) =>
    ["facebook", "instagram", "ads"].includes(asset.platform),
  );
  const reconnectRequired = metaAssets.some(
    (asset) => asset.credentialStatus === "reconnect_required",
  );
  const expiringSoon = metaAssets.some(
    (asset) => asset.credentialStatus === "expiring_soon",
  );
  const tokenExpiry = metaAssets
    .map((asset) => asset.tokenExpiresAt)
    .filter((value): value is string => Boolean(value))
    .sort()[0];
  const refreshedDates = metaAssets
    .map((asset) => asset.tokenLastRefreshed)
    .filter((value): value is string => Boolean(value))
    .sort();
  const tokenLastRefreshed = refreshedDates[refreshedDates.length - 1];
  const tokenHealthLabel = !clientId
    ? "Select a workspace"
    : metaAssets.length === 0
      ? "No Meta assets"
      : reconnectRequired
        ? "Reconnect required"
        : expiringSoon
          ? "Refreshing soon"
          : "Active";
  const tokenHealthTone = !clientId || metaAssets.length === 0
    ? "bg-sunken text-muted"
    : reconnectRequired
      ? "bg-accent-wash text-accent-ink"
      : expiringSoon
        ? "bg-warning-wash text-warning"
        : "bg-good-wash text-good";
  const isLoading = status === "loading" || loading;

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
            <div className="min-w-0">
              <h1 className="studio-heading">Connections</h1>
              <p className="mt-1.5 text-sm text-muted">
                Manage analytics properties, ad accounts, and Meta token health.
              </p>
            </div>
          </header>
          {isLoading ? (
            <ConnectionsSkeleton />
          ) : (
            <>
              {!clientId && (
                <p className="studio-analytics-notice flex items-center gap-2 bg-info-wash text-info">
                  <Link2 size={16} className="shrink-0" />
                  Select a workspace to manage its connected assets and accounts.
                </p>
              )}
              <section
                aria-labelledby="connection-token-health"
                className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5"
              >
                <header className="studio-overview-card-header mb-4">
                  <h2 id="connection-token-health">
                    <ShieldCheck size={17} />
                    Meta token health
                  </h2>
                </header>
                <dl className="grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl bg-sunken/65 p-3 sm:p-4">
                    <dt className="mb-1.5 text-xs text-muted">Status</dt>
                    <dd>
                      <ConnectionBadge tone={tokenHealthTone}>{tokenHealthLabel}</ConnectionBadge>
                    </dd>
                  </div>
                  <div className="rounded-xl bg-sunken/65 p-3 sm:p-4">
                    <dt className="flex items-center gap-1.5 text-xs text-muted">
                      <CalendarDays size={14} /> Earliest expiry
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {tokenExpiry ? (
                        <time dateTime={tokenExpiry}>{new Date(tokenExpiry).toLocaleDateString()}</time>
                      ) : "No expiry set"}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-sunken/65 p-3 sm:p-4">
                    <dt className="flex items-center gap-1.5 text-xs text-muted">
                      <RefreshCcw size={14} /> Last refreshed
                    </dt>
                    <dd className="mt-1.5 text-sm font-semibold text-ink">
                      {tokenLastRefreshed ? (
                        <time dateTime={tokenLastRefreshed}>
                          {new Date(tokenLastRefreshed).toLocaleDateString()}
                        </time>
                      ) : "Never"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs leading-5 text-muted">
                  Tokens refresh automatically. Reconnect an asset when Meta requires authorization.
                </p>
              </section>

              <section
                aria-labelledby="connection-assets"
                className="studio-tile studio-analytics-panel min-w-0 p-4 sm:p-5"
              >
                <header className="studio-overview-card-header mb-4">
                  <h2 id="connection-assets">
                    <Link2 size={17} />
                    Connected assets
                  </h2>
                  <span className="text-xs text-muted">
                    {connectedAssets.length} {connectedAssets.length === 1 ? "asset" : "assets"}
                  </span>
                </header>
                {connectionMessage && !disconnectAsset && (
                  <p role="status" className="studio-analytics-notice mb-4 bg-sunken text-ink">
                    {connectionMessage}
                  </p>
                )}
                {connectedAssets.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-edge px-4 py-7 text-center text-sm text-muted">
                    {clientId
                      ? "No connected assets yet."
                      : "Connected assets will appear here after you select a workspace."}
                  </p>
                ) : (
                  <ul role="list" className="@container divide-y divide-edge border-t border-edge">
                    {connectedAssets.map((asset) => {
                      const needsReconnect =
                        effectiveConnectionStatus(asset.status, asset.credentialStatus) ===
                        "reconnect_required";
                      const actionLoading = connectionActionId === asset.id;
                      const canDisconnect =
                        normalizeConnectionStatus(asset.status) === "active" &&
                        !needsReconnect;

                      return (
                        <li
                          key={asset.id}
                          className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-3 @min-[580px]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[580px]:items-center"
                        >
                          <PlatformMark platform={asset.platform} />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold break-words text-ink">
                              {asset.assetName}
                            </h3>
                            <p className="mt-0.5 text-xs break-words text-muted">
                              {platformLabel(asset.platform)}
                              {" \u00b7 Added "}
                              <time dateTime={asset.createdAt}>
                                {new Date(asset.createdAt).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </time>
                            </p>
                            {asset.reconnectReason && (
                              <p className="mt-1 text-xs leading-5 break-words text-muted">
                                {asset.reconnectReason}
                              </p>
                            )}
                          </div>
                          <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-2.5 @min-[580px]:col-start-3 @min-[580px]:grid @min-[580px]:grid-cols-[9rem_8.5rem]">
                            <span>
                              <ConnectionBadge tone={statusBadgeClass(asset.status, asset.credentialStatus)}>
                                {statusLabel(asset.status, asset.credentialStatus)}
                              </ConnectionBadge>
                            </span>
                            {canDisconnect ? (
                              <button
                                type="button"
                                onClick={() => void openDisconnectModal(asset)}
                                aria-label={`Disconnect ${asset.assetName}`}
                                className="studio-secondary min-h-9 px-2.5 py-1 text-xs @min-[580px]:justify-self-end"
                              >
                                <Unplug size={14} /> Disconnect
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => void reconnectAsset(asset)}
                                aria-label={`Reconnect ${asset.assetName}`}
                                className={`studio-secondary min-h-9 px-2.5 py-1 text-xs @min-[580px]:justify-self-end ${needsReconnect ? "border-[var(--studio-coral-edge)] bg-accent-wash text-accent-ink hover:bg-accent-wash/65" : ""}`}
                              >
                                <RefreshCcw
                                  size={14}
                                  className={actionLoading ? "motion-safe:animate-spin" : undefined}
                                />
                                {actionLoading ? "Reconnecting…" : "Reconnect"}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <ProviderPanel platform="ga4" description="Track website traffic and AI referrals.">
                  <div className="grid gap-3 @min-[410px]:grid-cols-2">
                    <ConnectionField
                      label="GA4 property ID"
                      value={gaPropertyId}
                      onChange={(event) => setGaPropertyId(event.target.value)}
                      placeholder="123456789"
                    />
                    <ConnectionField
                      label="Property name"
                      value={gaPropertyName}
                      onChange={(event) => setGaPropertyName(event.target.value)}
                      placeholder="BYND Website"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveGaProperty}
                    disabled={!clientId || gaLoading}
                    className="studio-primary mt-auto self-start"
                  >
                    {gaLoading ? "Saving..." : "Save GA4 property"}
                  </button>
                  <ProviderMessage message={gaMessage} />
                </ProviderPanel>

                <ProviderPanel platform="ads" description="Track ad spend, reach, and clicks.">
                  <div className="grid gap-3 @min-[410px]:grid-cols-2">
                    <ConnectionField
                      label="Ad account ID"
                      value={adAccountId}
                      onChange={(event) => setAdAccountId(event.target.value)}
                      placeholder="act_1234567890"
                    />
                    <ConnectionField
                      label="Account name"
                      value={adAccountName}
                      onChange={(event) => setAdAccountName(event.target.value)}
                      placeholder="BYND Ads Account"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveAdAccount}
                    disabled={!clientId || adsLoading}
                    className="studio-primary mt-auto self-start"
                  >
                    {adsLoading ? "Saving..." : "Save ad account"}
                  </button>
                  <ProviderMessage message={adsMessage} />
                </ProviderPanel>

                <ProviderPanel
                  platform="google_ads"
                  description="Authorize Google, then save the account used for campaign reporting."
                  status={clientId && (
                    <ConnectionBadge tone={googleAdsOAuth.connected ? "bg-good-wash text-good" : "bg-warning-wash text-warning"}>
                      {googleAdsOAuth.connected ? "Google authorized" : "Authorization required"}
                    </ConnectionBadge>
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={connectGoogleAds}
                      disabled={!clientId || googleOAuthStarting}
                      className="studio-secondary"
                    >
                      <Link2 size={15} />
                      {googleOAuthStarting
                        ? "Opening Google..."
                        : googleAdsOAuth.connected
                          ? "Reconnect Google Ads"
                          : "Connect Google Ads"}
                    </button>
                    {googleAdsOAuth.googleEmail && (
                      <p className="min-w-0 text-xs break-words text-muted">
                        Connected as {googleAdsOAuth.googleEmail}
                      </p>
                    )}
                  </div>
                  <div className="grid gap-3 border-t border-edge pt-4 @min-[410px]:grid-cols-2">
                    <ConnectionField
                      label="Customer ID"
                      value={googleCustomerId}
                      onChange={(event) => setGoogleCustomerId(event.target.value)}
                      placeholder="123-456-7890"
                    />
                    <ConnectionField
                      label="Account name"
                      value={googleAccountName}
                      onChange={(event) => setGoogleAccountName(event.target.value)}
                      placeholder="Client Google Ads"
                    />
                    <ConnectionField
                      label="Manager account ID"
                      hint="(optional)"
                      value={googleManagerCustomerId}
                      onChange={(event) => setGoogleManagerCustomerId(event.target.value)}
                      placeholder="987-654-3210"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveGoogleAdsAccount}
                    disabled={!clientId || googleAdsLoading || !googleAdsOAuth.connected}
                    className="studio-primary mt-auto self-start"
                  >
                    {googleAdsLoading ? "Saving..." : "Save Google Ads account"}
                  </button>
                  <ProviderMessage message={googleAdsMessage} />
                </ProviderPanel>

                <ProviderPanel
                  platform="tiktok_ads"
                  description="Sync campaign delivery, video views, and conversions."
                  status={tikTokAdsAccount?.status === "active" && (
                    <ConnectionBadge tone="bg-good-wash text-good">Connected</ConnectionBadge>
                  )}
                >
                  <div>
                    <button
                      type="button"
                      disabled={!clientId}
                      onClick={() => window.location.assign(`/api/tiktok-ads/oauth/start?clientId=${encodeURIComponent(clientId || "")}`)}
                      className="studio-secondary"
                    >
                      <Link2 size={15} /> Connect TikTok Ads
                    </button>
                  </div>
                  {tikTokAdvertisers.length > 0 && (
                    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-edge bg-sunken/50 p-3">
                      <label className="grid min-w-0 flex-1 basis-44 gap-1.5 text-xs font-medium">
                        Advertiser account
                        <select
                          value={tikTokSelection}
                          onChange={(event) => setTikTokSelection(event.target.value)}
                          className="studio-field min-h-10 border-edge"
                        >
                          <option value="">Select an account</option>
                          {tikTokAdvertisers.map((advertiser) => (
                            <option key={advertiser.id} value={advertiser.id}>
                              {advertiser.name ? `${advertiser.name} (${advertiser.id})` : advertiser.id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={!clientId || !tikTokSelection || tikTokAdsLoading}
                        onClick={() => void connectTikTokAdvertiser()}
                        className="studio-primary"
                      >
                        Save account
                      </button>
                    </div>
                  )}
                  <div className="grid gap-3 border-t border-edge pt-4 @min-[410px]:grid-cols-2">
                    <ConnectionField
                      label="Advertiser ID"
                      inputMode="numeric"
                      value={tikTokAdvertiserId}
                      onChange={(event) => setTikTokAdvertiserId(event.target.value)}
                      placeholder="7123456789012345678"
                    />
                    <ConnectionField
                      label="Account name"
                      hint="(optional)"
                      value={tikTokAccountName}
                      onChange={(event) => setTikTokAccountName(event.target.value)}
                      placeholder="Client TikTok Ads"
                    />
                    <ConnectionField
                      label="API access token"
                      hint={tikTokAdsAccount ? "(leave blank to keep current token)" : undefined}
                      type="password"
                      value={tikTokAccessToken}
                      onChange={(event) => setTikTokAccessToken(event.target.value)}
                      placeholder={tikTokAdsAccount ? "Current token is securely stored" : "Paste TikTok API access token"}
                      autoComplete="new-password"
                      className="@min-[410px]:col-span-2"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveTikTokAdsAccount}
                    disabled={!clientId || tikTokAdsLoading}
                    className="studio-primary mt-auto self-start"
                  >
                    {tikTokAdsLoading
                      ? "Saving..."
                      : tikTokAdsAccount
                        ? "Update TikTok Ads account"
                        : "Save TikTok Ads account"}
                  </button>
                  <ProviderMessage message={tikTokAdsMessage} />
                </ProviderPanel>
                <ProviderPanel platform="tiktok" description="View organic post performance and follower insights."
                  status={organicConnection?.connected && (
                    <ConnectionBadge tone="bg-good-wash text-good">Connected</ConnectionBadge>
                  )}
                >
                  {searchParams.get("tiktokOrganic") === "error" && (
                    <p role="alert" className="text-sm text-muted">TikTok could not complete the connection. Try again and allow account insights.</p>
                  )}
                  {organicConnection?.configured && clientId ? (
                    <div className="flex flex-wrap gap-2">
                      <a className={organicConnection.connected ? "studio-secondary" : "studio-primary"}
                        href={`/api/tiktok/oauth/start?${new URLSearchParams({ clientId })}`}>
                        <Link2 size={15} /> {organicConnection.connected || organicConnection.reconnect ? "Reconnect TikTok" : "Connect TikTok"}
                      </a>
                      {organicConnection.connected && (
                        <a className="studio-primary" href={`/dashboard/performance?${new URLSearchParams({ clientId, platform: "tiktok" })}`}>
                          View analytics
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted" role="status">
                      {!clientId ? "Select a client to connect TikTok." : !organicStatus ? "Checking connection…" :
                        organicConnection ? "TikTok Analytics needs to be configured for this website." : "Could not check the TikTok connection."}
                    </p>
                  )}
                </ProviderPanel>
              </div>
            </>
          )}

          {disconnectAsset && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="disconnect-asset-title"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  closeDisconnectModal();
                }
              }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-veil p-4 backdrop-blur-[2px]"
            >
              <div className="studio-tile max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto shadow-xl">
                <div className="flex items-start justify-between gap-4 border-b border-edge px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-wash text-accent-ink">
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 id="disconnect-asset-title" className="text-base font-semibold break-words text-ink">
                        Disconnect {disconnectAsset.assetName}
                      </h2>
                      <p className="mt-1 text-xs text-muted">
                        {platformLabel(disconnectAsset.platform)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close disconnect dialog"
                    disabled={disconnecting}
                    onClick={() => closeDisconnectModal()}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4 px-5 py-4">
                  {connectionMessage && (
                    <p role="alert" className="studio-analytics-notice bg-accent-wash text-accent-ink">
                      {connectionMessage}
                    </p>
                  )}
                  {disconnectAsset.platform === "tiktok" ? (
                    <p className="text-sm leading-6 text-ink">
                      This removes the TikTok Analytics connection and its stored credentials from this workspace.
                      To view TikTok analytics again, reconnect the account.
                    </p>
                  ) : <p className="text-sm leading-6 text-ink">
                    This will stop syncing new data for{" "}
                    <span className="font-semibold">
                      {disconnectAsset.assetName}
                    </span>
                    . Historical data already synced will remain, but no new
                    spend/clicks/conversions will be pulled in until
                    reconnected.
                  </p>}

                  {isAdPlatform(disconnectAsset.platform) && (
                    <div className="rounded-lg border border-edge bg-canvas px-4 py-3">
                      <p className="text-xs text-muted">
                        {loadingCampaignCount
                          ? "Checking active campaigns..."
                          : `This account has ${(activeCampaignCount || 0).toLocaleString()} active campaigns currently reporting.`}
                      </p>
                    </div>
                  )}

                  {disconnectAsset.platform !== "tiktok" && <label className="flex items-start gap-2 rounded-lg border border-edge px-3 py-3 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={permanentRevoke}
                      disabled={disconnecting}
                      onChange={(event) => {
                        setPermanentRevoke(event.target.checked);
                        setRevokeConfirmation("");
                      }}
                      className="mt-0.5 h-4 w-4 accent-coral"
                    />
                    <span>
                      Permanently revoke API credentials instead
                      <span className="mt-1 block text-muted">
                        Use this only when the client wants access fully
                        removed. Reconnect may require a fresh authorization or
                        token.
                      </span>
                    </span>
                  </label>}

                  {permanentRevoke && (
                    <div>
                      <label htmlFor="disconnect-confirmation" className="mb-1 block text-xs font-semibold text-ink">
                        Type DISCONNECT to confirm permanent revoke
                      </label>
                      <input
                        type="text"
                        id="disconnect-confirmation"
                        value={revokeConfirmation}
                        disabled={disconnecting}
                        onChange={(event) =>
                          setRevokeConfirmation(event.target.value)
                        }
                        className="studio-field min-h-10 border-edge disabled:opacity-50"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-edge bg-canvas px-5 py-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={() => closeDisconnectModal()}
                    className="studio-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      disconnecting ||
                      loadingCampaignCount ||
                      (permanentRevoke && revokeConfirmation !== "DISCONNECT")
                    }
                    onClick={() => void confirmDisconnect()}
                    className="studio-primary"
                  >
                    {permanentRevoke ? (
                      <Trash2 className="h-3.5 w-3.5" />
                    ) : (
                      <Unplug className="h-3.5 w-3.5" />
                    )}
                    {disconnecting
                      ? "Disconnecting..."
                      : permanentRevoke
                        ? "Permanently Revoke"
                        : "Confirm Disconnect"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
