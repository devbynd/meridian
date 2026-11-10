"use client";

import { AlertTriangle, RefreshCcw, Trash2, Unplug, X } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/sidebar";
import ConnectionsSkeleton from "@/components/skeletons/ConnectionsSkeleton";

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
      return "bg-green-500/10 text-green-500";
    case "expiring_soon":
      return "bg-amber-500/10 text-amber-600";
    case "reconnect_required":
      return "bg-red-500/10 text-red-500";
    case "revoked":
      return "bg-red-500/10 text-red-500";
    default:
      return "bg-slate-500/10 text-slate-500";
  }
}

export default function ConnectionsPage() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const [connections, setConnections] = useState<MetaConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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
  const [tikTokSyncing, setTikTokSyncing] = useState(false);
  const [tikTokSyncStart, setTikTokSyncStart] = useState("");
  const [tikTokSyncEnd, setTikTokSyncEnd] = useState("");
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
        const res = await fetch(`/api/meta/connections?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await res.json();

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
  }, [status, clientId]);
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
      setTikTokAdsMessage("TikTok Ads connected successfully.");
      router.replace(`/dashboard/connections?clientId=${encodeURIComponent(clientId || "")}`);
    } catch (error) {
      setTikTokAdsMessage(error instanceof Error ? error.message : "Unable to connect TikTok account.");
    } finally { setTikTokAdsLoading(false); }
  };

  const syncTikTokAds = async () => {
    if (!clientId) return;
    if (!tikTokSyncStart || !tikTokSyncEnd || tikTokSyncStart > tikTokSyncEnd) {
      setTikTokAdsMessage("Select a valid start and end date.");
      return;
    }
    setTikTokSyncing(true);
    setTikTokAdsMessage("");
    try {
      const response = await fetch("/api/tiktok-ads/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, start: tikTokSyncStart, end: tikTokSyncEnd }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "TikTok sync failed.");
      setTikTokAdsMessage(data.message || "TikTok Ads synced successfully.");
    } catch (error) {
      setTikTokAdsMessage(error instanceof Error ? error.message : "TikTok sync failed.");
    } finally { setTikTokSyncing(false); }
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
    ? "Select a client"
    : metaAssets.length === 0
      ? "No Meta assets"
      : reconnectRequired
        ? "Reconnect required"
        : expiringSoon
          ? "Refreshing soon"
          : "Active";
  const tokenHealthColor = !clientId || metaAssets.length === 0
    ? "bg-slate-400"
    : reconnectRequired
    ? "bg-red-400"
    : expiringSoon
      ? "bg-amber-400"
      : "bg-green-400";

  if (status === "loading" || loading) {
    return <ConnectionsSkeleton />;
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
            <div>
              <h1 className="text-lg font-black text-[var(--text-main)]">
                Dashboard /{" "}
                <span className="text-[var(--text-muted)] font-normal">
                  Connections
                </span>
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Manage analytics properties, advertising accounts, and Meta
                token health
              </p>
            </div>
          </div>

          {/* Token Health */}
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <h3 className="text-sm font-black text-[var(--text-main)]">
                Token Health
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
                <div className={`w-2 h-2 rounded-full ${tokenHealthColor}`}></div>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Status
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {tokenHealthLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
                <div className="w-2 h-2 rounded-full bg-blue-400"></div>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Expires At
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {tokenExpiry
                      ? new Date(tokenExpiry).toLocaleDateString()
                      : "No expiry set"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
                <div className="w-2 h-2 rounded-full bg-purple-400"></div>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Last Refreshed
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {tokenLastRefreshed
                      ? new Date(tokenLastRefreshed).toLocaleDateString()
                      : "Never"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3">
              <p className="text-xs text-[var(--text-muted)]">
                Token refresh is handled automatically. Reconnect through this
                page only if Meta requires new authorization.
              </p>
            </div>
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              Google Analytics 4
            </h3>

            <p className="text-xs text-[var(--text-muted)] mb-4">
              Connect a GA4 property to track website traffic and AI referral
              sources.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  GA4 Property ID
                </label>
                <input
                  type="text"
                  value={gaPropertyId}
                  onChange={(e) => setGaPropertyId(e.target.value)}
                  placeholder="Example: 123456789"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Property Name
                </label>
                <input
                  type="text"
                  value={gaPropertyName}
                  onChange={(e) => setGaPropertyName(e.target.value)}
                  placeholder="Example: BYND Website"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>

            <button
              onClick={saveGaProperty}
              disabled={gaLoading}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
            >
              {gaLoading ? "Saving..." : "Save GA4 Property"}
            </button>

            {gaMessage && (
              <p className="text-xs text-[var(--text-muted)] mt-3">
                {gaMessage}
              </p>
            )}
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
              Meta Ads
            </h3>

            <p className="text-xs text-[var(--text-muted)] mb-4">
              Connect an ad account to track spend, reach, and clicks.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Ad Account ID
                </label>
                <input
                  type="text"
                  value={adAccountId}
                  onChange={(e) => setAdAccountId(e.target.value)}
                  placeholder="Example: act_1234567890"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Account Name
                </label>
                <input
                  type="text"
                  value={adAccountName}
                  onChange={(e) => setAdAccountName(e.target.value)}
                  placeholder="Example: BYND Ads Account"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>

            <button
              onClick={saveAdAccount}
              disabled={adsLoading}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
            >
              {adsLoading ? "Saving..." : "Save Ad Account"}
            </button>

            {adsMessage && (
              <p className="text-xs text-[var(--text-muted)] mt-3">
                {adsMessage}
              </p>
            )}
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  Google Ads
                </h3>

                <p className="text-xs text-[var(--text-muted)]">
                  Authorize Google first, then save the client account used to
                  load campaign spend, clicks, and conversions.
                </p>
              </div>

              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  googleAdsOAuth.connected
                    ? "bg-green-500/10 text-green-600"
                    : "bg-amber-500/10 text-amber-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    googleAdsOAuth.connected ? "bg-green-500" : "bg-amber-500"
                  }`}
                />
                {googleAdsOAuth.connected
                  ? "Google authorized"
                  : "Authorization required"}
              </span>
            </div>

            {googleAdsOAuth.googleEmail && (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                Connected as {googleAdsOAuth.googleEmail}
              </p>
            )}

            <button
              type="button"
              onClick={connectGoogleAds}
              disabled={!clientId || googleOAuthStarting}
              className="mt-4 px-4 py-2 rounded-full text-xs font-semibold border border-[var(--primary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              {googleOAuthStarting
                ? "Opening Google..."
                : googleAdsOAuth.connected
                  ? "Reconnect Google Ads"
                  : "Connect Google Ads"}
            </button>

            <div className="my-4 border-t border-[var(--border-soft)]" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Customer ID
                </label>
                <input
                  type="text"
                  value={googleCustomerId}
                  onChange={(e) => setGoogleCustomerId(e.target.value)}
                  placeholder="Example: 123-456-7890"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Account Name
                </label>
                <input
                  type="text"
                  value={googleAccountName}
                  onChange={(e) => setGoogleAccountName(e.target.value)}
                  placeholder="Example: Client Google Ads"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Manager Account ID
                  <span className="ml-1 font-normal text-[var(--text-muted)]">
                    (optional)
                  </span>
                </label>
                <input
                  type="text"
                  value={googleManagerCustomerId}
                  onChange={(e) => setGoogleManagerCustomerId(e.target.value)}
                  placeholder="Example: 987-654-3210"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>

            <button
              onClick={saveGoogleAdsAccount}
              disabled={googleAdsLoading || !googleAdsOAuth.connected}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
            >
              {googleAdsLoading ? "Saving..." : "Save Google Ads Account"}
            </button>

            {googleAdsMessage && (
              <p
                className={`text-xs mt-3 ${
                  googleAdsMessage.includes("successfully")
                    ? "text-green-600"
                    : "text-[var(--primary)]"
                }`}
              >
                {googleAdsMessage}
              </p>
            )}
          </div>

          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
                  TikTok Ads
                </h3>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  Connect the advertiser account used to sync TikTok campaign
                  delivery, video views, and conversions.
                </p>
              </div>
              {tikTokAdsAccount?.status === "active" && (
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-1 text-[10px] font-semibold text-green-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                  Connected
                </span>
              )}
            </div>

            <div className="mb-4 flex flex-wrap items-end gap-2">
              <button type="button" disabled={!clientId} onClick={() => window.location.assign(`/api/tiktok-ads/oauth/start?clientId=${encodeURIComponent(clientId || "")}`)} className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                Connect TikTok Ads
              </button>
              {tikTokAdsAccount?.status === "active" && <>
                <label className="text-xs font-semibold text-[var(--text-main)]">From<input type="date" value={tikTokSyncStart} onChange={(event) => setTikTokSyncStart(event.target.value)} className="mt-1 block rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs" /></label>
                <label className="text-xs font-semibold text-[var(--text-main)]">To<input type="date" value={tikTokSyncEnd} onChange={(event) => setTikTokSyncEnd(event.target.value)} className="mt-1 block rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs" /></label>
                <button type="button" disabled={tikTokSyncing} onClick={() => void syncTikTokAds()} className="rounded-lg border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] disabled:opacity-50">{tikTokSyncing ? "Syncing..." : "Sync TikTok Ads"}</button>
              </>}
              {tikTokAdvertisers.length > 0 && <>
                <label className="text-xs font-semibold text-[var(--text-main)]">Advertiser account
                  <select value={tikTokSelection} onChange={(event) => setTikTokSelection(event.target.value)} className="mt-1 block rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs">
                    <option value="">Select an account</option>
                    {tikTokAdvertisers.map((advertiser) => <option key={advertiser.id} value={advertiser.id}>{advertiser.name ? `${advertiser.name} (${advertiser.id})` : advertiser.id}</option>)}
                  </select>
                </label>
                <button type="button" disabled={!tikTokSelection || tikTokAdsLoading} onClick={() => void connectTikTokAdvertiser()} className="rounded-lg border border-[var(--border-soft)] px-4 py-2 text-xs font-semibold disabled:opacity-50">Save Account</button>
              </>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Advertiser ID
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={tikTokAdvertiserId}
                  onChange={(e) => setTikTokAdvertiserId(e.target.value)}
                  placeholder="Example: 7123456789012345678"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  Account Name
                  <span className="ml-1 font-normal text-[var(--text-muted)]">
                    (optional)
                  </span>
                </label>
                <input
                  type="text"
                  value={tikTokAccountName}
                  onChange={(e) => setTikTokAccountName(e.target.value)}
                  placeholder="Example: Client TikTok Ads"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
                  API Access Token
                  {tikTokAdsAccount && (
                    <span className="ml-1 font-normal text-[var(--text-muted)]">
                      (leave blank to keep current token)
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  value={tikTokAccessToken}
                  onChange={(e) => setTikTokAccessToken(e.target.value)}
                  placeholder={
                    tikTokAdsAccount
                      ? "Current token is securely stored"
                      : "Paste TikTok API access token"
                  }
                  autoComplete="new-password"
                  className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
            </div>

            <button
              onClick={saveTikTokAdsAccount}
              disabled={tikTokAdsLoading}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
            >
              {tikTokAdsLoading
                ? "Saving..."
                : tikTokAdsAccount
                  ? "Update TikTok Ads Account"
                  : "Save TikTok Ads Account"}
            </button>

            {tikTokAdsMessage && (
              <p
                className={`text-xs mt-3 ${
                  tikTokAdsMessage.includes("successfully")
                    ? "text-green-600"
                    : "text-[var(--primary)]"
                }`}
              >
                {tikTokAdsMessage}
              </p>
            )}
          </div>

          {connectionMessage && (
            <div className="mb-6 rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-3 text-xs text-[var(--text-main)] shadow-sm">
              {connectionMessage}
            </div>
          )}

          {/* Connected Assets */}
          <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm">
            <div className="px-5 py-4 border-b border-[var(--border-soft)] flex justify-between items-center">
              <h3 className="text-sm font-black text-[var(--text-main)]">
                Connected Assets
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                {connectedAssets.length} assets
              </span>
            </div>
            {!clientId ? (
              <div className="px-5 py-12 text-center">
                <p className="text-[var(--text-muted)] text-sm">
                  Select a client to manage its connected assets.
                </p>
              </div>
            ) : connectedAssets.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-[var(--text-muted)] text-sm">
                  No connected assets yet.
                </p>
              </div>
            ) : (
              <>
              <div className="space-y-3 p-4 lg:hidden">
                {connectedAssets.map((conn) => {
                  const effectiveStatus = effectiveConnectionStatus(conn.status, conn.credentialStatus);
                  const isActive = normalizeConnectionStatus(conn.status) === "active";
                  const needsReconnect = effectiveStatus === "reconnect_required";
                  const actionLoading = connectionActionId === conn.id;
                  return (
                    <article key={conn.id} className="rounded-xl border border-[var(--border-soft)] bg-[var(--app-bg)] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="truncate text-sm font-semibold text-[var(--text-main)]">{conn.assetName}</h4>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">{platformLabel(conn.platform)}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${statusBadgeClass(conn.status, conn.credentialStatus)}`}>
                          {statusLabel(conn.status, conn.credentialStatus)}
                        </span>
                      </div>
                      {conn.reconnectReason && <p className="mt-3 text-xs text-[var(--text-muted)]">{conn.reconnectReason}</p>}
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border-soft)] pt-3">
                        <span className="text-[10px] text-[var(--text-muted)]">
                          Connected {new Date(conn.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                        </span>
                        {isActive && !needsReconnect ? (
                          <button type="button" onClick={() => void openDisconnectModal(conn)} className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600">
                            <Unplug className="h-3.5 w-3.5" /> Disconnect
                          </button>
                        ) : (
                          <button type="button" disabled={actionLoading} onClick={() => void reconnectAsset(conn)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] disabled:opacity-50">
                            <RefreshCcw className={`h-3.5 w-3.5 ${actionLoading ? "animate-spin" : ""}`} />
                            {actionLoading ? "Reconnecting..." : "Reconnect"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="hidden overflow-x-auto lg:block">
                <table className="min-w-[720px] w-full table-fixed">
                  <thead>
                    <tr className="border-b border-[var(--border-soft)]">
                      <th className="w-[30%] text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Asset
                      </th>
                      <th className="w-[18%] text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Platform
                      </th>
                      <th className="w-[17%] text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Status
                      </th>
                      <th className="w-[20%] text-right px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Connected
                      </th>
                      <th className="w-[15%] text-right px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {connectedAssets.map((conn) => {
                      const effectiveStatus = effectiveConnectionStatus(
                        conn.status,
                        conn.credentialStatus,
                      );
                      const isActive =
                        normalizeConnectionStatus(conn.status) === "active";
                      const needsReconnect =
                        effectiveStatus === "reconnect_required";
                      const actionLoading = connectionActionId === conn.id;

                      return (
                        <tr
                          key={conn.id}
                          className="border-b border-[var(--border-soft)] bg-[var(--card-bg)] last:border-0"
                        >
                          <td className="px-5 py-3 text-sm font-medium text-[var(--text-main)]">
                            {conn.assetName}
                          </td>
                          <td className="px-5 py-3 text-sm text-[var(--text-muted)]">
                            {platformLabel(conn.platform)}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-semibold ${statusBadgeClass(
                                conn.status,
                                conn.credentialStatus,
                              )}`}
                            >
                              {statusLabel(conn.status, conn.credentialStatus)}
                            </span>
                            {conn.reconnectReason && (
                              <p className="mt-1 max-w-[220px] text-xs text-[var(--text-muted)]">
                                {conn.reconnectReason}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right text-xs text-[var(--text-muted)]">
                            {new Date(conn.createdAt).toLocaleDateString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              },
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {isActive && !needsReconnect ? (
                              <button
                                type="button"
                                onClick={() => void openDisconnectModal(conn)}
                                className="inline-flex items-center justify-end gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                              >
                                <Unplug className="h-3.5 w-3.5" />
                                Disconnect
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => void reconnectAsset(conn)}
                                className="inline-flex items-center justify-end gap-1.5 rounded-full border border-[var(--border-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <RefreshCcw
                                  className={`h-3.5 w-3.5 ${
                                    actionLoading ? "animate-spin" : ""
                                  }`}
                                />
                                {actionLoading ? "Reconnecting..." : "Reconnect"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>

          {disconnectAsset && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Disconnect asset"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  closeDisconnectModal();
                }
              }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            >
              <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] shadow-xl">
                <div className="flex items-start justify-between gap-4 border-b border-[var(--border-soft)] px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-600">
                      <AlertTriangle className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-black text-[var(--text-main)]">
                        Disconnect {disconnectAsset.assetName}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {platformLabel(disconnectAsset.platform)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close disconnect dialog"
                    disabled={disconnecting}
                    onClick={() => closeDisconnectModal()}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--text-main)] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4 px-5 py-4">
                  <p className="text-sm leading-6 text-[var(--text-main)]">
                    This will stop syncing new data for{" "}
                    <span className="font-semibold">
                      {disconnectAsset.assetName}
                    </span>
                    . Historical data already synced will remain, but no new
                    spend/clicks/conversions will be pulled in until
                    reconnected.
                  </p>

                  {isAdPlatform(disconnectAsset.platform) && (
                    <div className="rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-4 py-3">
                      <p className="text-xs text-[var(--text-muted)]">
                        {loadingCampaignCount
                          ? "Checking active campaigns..."
                          : `This account has ${(activeCampaignCount || 0).toLocaleString()} active campaigns currently reporting.`}
                      </p>
                    </div>
                  )}

                  <label className="flex items-start gap-2 rounded-lg border border-[var(--border-soft)] px-3 py-3 text-xs text-[var(--text-main)]">
                    <input
                      type="checkbox"
                      checked={permanentRevoke}
                      disabled={disconnecting}
                      onChange={(event) => {
                        setPermanentRevoke(event.target.checked);
                        setRevokeConfirmation("");
                      }}
                      className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                    />
                    <span>
                      Permanently revoke API credentials instead
                      <span className="mt-1 block text-[var(--text-muted)]">
                        Use this only when the client wants access fully
                        removed. Reconnect may require a fresh authorization or
                        token.
                      </span>
                    </span>
                  </label>

                  {permanentRevoke && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--text-main)]">
                        Type DISCONNECT to confirm permanent revoke
                      </label>
                      <input
                        type="text"
                        value={revokeConfirmation}
                        disabled={disconnecting}
                        onChange={(event) =>
                          setRevokeConfirmation(event.target.value)
                        }
                        className="w-full rounded-lg border border-red-200 bg-[var(--app-bg)] px-3 py-2 text-xs text-[var(--text-main)] outline-none focus:ring-2 focus:ring-red-200 disabled:opacity-50"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-soft)] bg-[var(--app-bg)] px-5 py-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={() => closeDisconnectModal()}
                    className="rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:opacity-50"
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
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
