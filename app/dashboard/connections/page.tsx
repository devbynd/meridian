"use client";

import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/sidebar";
import ConnectionsSkeleton from "@/components/skeletons/ConnectionsSkeleton";

function platformLabel(platform?: string) {
  switch (platform) {
    case "ads":
      return "Meta Ads";
    case "google_ads":
      return "Google Ads";
    case "facebook":
      return "Facebook";
    case "instagram":
      return "Instagram";
    default:
      return platform || "Unknown";
  }
}

function formatGoogleCustomerId(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10
    ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
    : value;
}

export default function ConnectionsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const clientId = searchParams.get("clientId");
  const googleAdsCallbackStatus = searchParams.get("googleAds");
  const googleAdsCallbackMessage = searchParams.get("message");
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tokenStatus, setTokenStatus] = useState<any>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showTokenForm, setShowTokenForm] = useState(false);
  const [pageToken, setPageToken] = useState("");
  const [savingToken, setSavingToken] = useState(false);
  const [tokenMessage, setTokenMessage] = useState("");
  
const [gaPropertyId, setGaPropertyId] = useState("");
const [gaPropertyName, setGaPropertyName] = useState("");
const [gaLoading, setGaLoading] = useState(false);
const [gaMessage, setGaMessage] = useState("");

const [adAccountId, setAdAccountId] = useState("");
const [adAccountName, setAdAccountName] = useState("");
const [adsLoading, setAdsLoading] = useState(false);
const [adsMessage, setAdsMessage] = useState("");

const [googleAdsAccount, setGoogleAdsAccount] = useState<any>(null);
const [googleCustomerId, setGoogleCustomerId] = useState("");
const [googleAccountName, setGoogleAccountName] = useState("");
const [googleManagerCustomerId, setGoogleManagerCustomerId] = useState("");
const [googleAdsLoading, setGoogleAdsLoading] = useState(false);
const [googleAdsMessage, setGoogleAdsMessage] = useState("");
const [googleOAuthConnected, setGoogleOAuthConnected] = useState(false);
const [googleOAuthEmail, setGoogleOAuthEmail] = useState("");
const [googleAccessibleCustomerIds, setGoogleAccessibleCustomerIds] = useState<string[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      checkTokenStatus();
    }
  }, [status]);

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
              (connection: any) => connection.clientId === clientId,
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
      const res = await fetch(
        `/api/ga4/property?clientId=${clientId}`
      );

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
  setGoogleOAuthConnected(false);
  setGoogleOAuthEmail("");
  setGoogleAccessibleCustomerIds([]);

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

      const oauthConnected = Boolean(data.oauth?.connected);
      setGoogleOAuthConnected(oauthConnected);
      setGoogleOAuthEmail(data.oauth?.googleEmail || "");

      if (data.account) {
        setGoogleAdsAccount(data.account);
        setGoogleCustomerId(data.account.customerId || "");
        setGoogleAccountName(data.account.accountName || "");
        setGoogleManagerCustomerId(data.account.managerCustomerId || "");
      }

      if (oauthConnected) {
        const accountsRes = await fetch(
          `/api/google-ads/oauth/accounts?clientId=${encodeURIComponent(clientId)}`,
          { cache: "no-store" },
        );
        const accountsData = await accountsRes.json();

        if (!accountsRes.ok) {
          throw new Error(
            accountsData?.error ||
              "Failed to load accessible Google Ads accounts.",
          );
        }

        const customerIds = Array.isArray(accountsData.customerIds)
          ? accountsData.customerIds
          : [];
        setGoogleAccessibleCustomerIds(customerIds);

        if (!data.account && customerIds.length === 1) {
          setGoogleCustomerId(customerIds[0]);
        }
      }

      if (googleAdsCallbackStatus === "connected") {
        setGoogleAdsMessage(
          "Google authorization connected. Choose the client account and save it.",
        );
      } else if (googleAdsCallbackStatus === "error") {
        setGoogleAdsMessage(
          googleAdsCallbackMessage || "Google Ads authorization failed.",
        );
      }
    } catch (error) {
      console.error(error);
      setGoogleAdsMessage(
        error instanceof Error
          ? error.message
          : "Failed to load Google Ads connection.",
      );
    }
  };

  loadGoogleAdsAccount();
}, [clientId, googleAdsCallbackStatus, googleAdsCallbackMessage]);

  const checkTokenStatus = async () => {
    const res = await fetch("/api/meta/token");
    const data = await res.json();
    setTokenStatus(data);
  };

  const handleStoreToken = async () => {
    if (!pageToken.trim()) {
      setTokenMessage("Please enter a token");
      return;
    }
    setSavingToken(true);
    setTokenMessage("");

    const res = await fetch("/api/meta/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageToken }),
    });

    const data = await res.json();
    if (data.error) {
      setTokenMessage(data.error);
    } else {
      setTokenMessage("Token stored successfully!");
      setPageToken("");
      setShowTokenForm(false);
      checkTokenStatus();
    }
    setSavingToken(false);
  };

  const handleRefreshToken = async () => {
    setSavingToken(true);
    setTokenMessage("");

    const res = await fetch("/api/meta/token", { method: "PUT" });
    const data = await res.json();

    if (data.error) {
      setTokenMessage(data.error);
    } else {
      setTokenMessage("Token refreshed successfully!");
      checkTokenStatus();
    }
    setSavingToken(false);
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

  if (!googleOAuthConnected) {
    setGoogleAdsMessage("Connect with Google before saving an account.");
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

const disconnectGoogleAds = async () => {
  if (!clientId) return;

  setGoogleAdsLoading(true);
  setGoogleAdsMessage("");

  try {
    const res = await fetch(
      `/api/google-ads/oauth/disconnect?clientId=${encodeURIComponent(clientId)}`,
      { method: "DELETE" },
    );
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || "Failed to disconnect Google Ads.");
    }

    setGoogleAdsAccount(null);
    setGoogleOAuthConnected(false);
    setGoogleOAuthEmail("");
    setGoogleAccessibleCustomerIds([]);
    setGoogleCustomerId("");
    setGoogleAccountName("");
    setGoogleManagerCustomerId("");
    setGoogleAdsMessage("Google Ads disconnected successfully.");
  } catch (error) {
    setGoogleAdsMessage(
      error instanceof Error
        ? error.message
        : "Failed to disconnect Google Ads.",
    );
  } finally {
    setGoogleAdsLoading(false);
  }
};

const connectedAssets = [
  ...connections,
  ...(googleAdsAccount
    ? [
        {
          id: `google-ads-${googleAdsAccount.id}`,
          assetName:
            googleAdsAccount.accountName ||
            `Google Ads ${googleAdsAccount.customerId}`,
          platform: "google_ads",
          createdAt: googleAdsAccount.createdAt,
        },
      ]
    : []),
];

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
    sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
  }`}
>
  <div className="p-4 sm:p-6">
<div className="mb-6">
          <div>
            <h1 className="text-lg font-black text-[var(--text-main)]">
              Dashboard / <span className="text-[var(--text-muted)] font-normal">Connections</span>
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Manage analytics properties, advertising accounts, and Meta token health</p>
          </div>
        </div>

     {/* Token Health */}
      <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">

  <h3 className="text-sm font-black text-[var(--text-main)]">Token Health</h3>
            <button
              onClick={() => setShowTokenForm(!showTokenForm)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold border border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--app-bg)]"
            >
              Update Token
            </button>
            </div>

          {tokenMessage && (
            <div className={`rounded-lg px-4 py-2 mb-4 ${
              tokenMessage.includes("success")
                ? "bg-green-50 border border-green-100"
                : "bg-red-50 border border-red-100"
            }`}>
              <p className={`text-xs ${tokenMessage.includes("success") ? "text-green-600" : "text-[var(--primary)]"}`}>
                {tokenMessage}
              </p>
            </div>
          )}

          {showTokenForm && (
            <div className="mb-4 p-4 bg-[var(--app-bg)] rounded-lg">
              <p className="text-xs text-[var(--text-muted)] mb-2">
                Get a fresh Page Token from Graph API Explorer:
                <code className="bg-[var(--border-soft)] px-1 rounded ml-1">/384749345696454?fields=access_token</code>
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={pageToken}
                  onChange={(e) => setPageToken(e.target.value)}
                  placeholder="Paste Page Access Token here"
                  className="flex-1 border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <button
                  onClick={handleStoreToken}
                  disabled={savingToken}
                  className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold hover:bg-[var(--primary-hover)] disabled:opacity-50"
                >
                  {savingToken ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
              <div className={`w-2 h-2 rounded-full ${tokenStatus?.hasToken && !tokenStatus?.isExpired ? "bg-green-400" : "bg-red-400"}`}></div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-main)]">Status</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {tokenStatus?.hasToken && !tokenStatus?.isExpired ? "Active" : "Expired or missing"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
              <div className="w-2 h-2 rounded-full bg-blue-400"></div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-main)]">Expires At</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {tokenStatus?.expiresAt
                    ? new Date(tokenStatus.expiresAt).toLocaleDateString()
                    : "No expiry set"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-[var(--app-bg)] rounded-lg">
              <div className="w-2 h-2 rounded-full bg-purple-400"></div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-main)]">Last Refreshed</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {tokenStatus?.lastRefreshed
                    ? new Date(tokenStatus.lastRefreshed).toLocaleDateString()
                    : "Never"}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <p className="text-xs text-[var(--text-muted)]">
              🔄 Token auto-refreshes when expiring within 7 days. Manual update only needed if auto-refresh fails.
            </p>
          </div>
        </div>

        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
  <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
    Google Analytics 4
  </h3>

  <p className="text-xs text-[var(--text-muted)] mb-4">
    Connect a GA4 property to track website traffic and AI referral sources.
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
    <p className="text-xs text-[var(--text-muted)] mt-3">{gaMessage}</p>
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
    <p className="text-xs text-[var(--text-muted)] mt-3">{adsMessage}</p>
  )}
</div>

<div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm p-5 mb-6">
  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <h3 className="text-sm font-black text-[var(--text-main)] mb-1">
        Google Ads
      </h3>
      <p className="text-xs text-[var(--text-muted)]">
        Let the client or account owner authorize the Google Ads accounts they can access.
      </p>
    </div>

    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
      googleOAuthConnected
        ? "bg-green-500/10 text-green-600"
        : "bg-[var(--app-bg)] text-[var(--text-muted)]"
    }`}>
      <span className={`h-2 w-2 rounded-full ${
        googleOAuthConnected ? "bg-green-500" : "bg-gray-400"
      }`} />
      {googleOAuthConnected
        ? `Authorized${googleOAuthEmail ? ` as ${googleOAuthEmail}` : ""}`
        : "Not authorized"}
    </div>
  </div>

  {googleOAuthConnected && (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
      <div>
        <label className="text-xs font-semibold text-[var(--text-main)] mb-1 block">
          Customer ID
        </label>
        <input
          type="text"
          list="google-ads-customer-ids"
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
          <span className="ml-1 font-normal text-[var(--text-muted)]">(optional)</span>
        </label>
        <input
          type="text"
          list="google-ads-customer-ids"
          value={googleManagerCustomerId}
          onChange={(e) => setGoogleManagerCustomerId(e.target.value)}
          placeholder="Example: 987-654-3210"
          className="w-full border border-[var(--border-soft)] bg-[var(--app-bg)] text-[var(--text-main)] rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
        />
      </div>

      <datalist id="google-ads-customer-ids">
        {googleAccessibleCustomerIds.map((customerId) => (
          <option
            key={customerId}
            value={formatGoogleCustomerId(customerId)}
          />
        ))}
      </datalist>
    </div>
  )}

  {googleOAuthConnected && googleAccessibleCustomerIds.length > 0 && (
    <p className="mb-4 text-[11px] text-[var(--text-muted)]">
      Google found {googleAccessibleCustomerIds.length} directly accessible account
      {googleAccessibleCustomerIds.length === 1 ? "" : "s"}. Manager child accounts can still be entered manually.
    </p>
  )}

  <div className="flex flex-wrap gap-2">
    <a
      href={
        clientId
          ? `/api/google-ads/oauth/start?clientId=${encodeURIComponent(clientId)}`
          : "#"
      }
      aria-disabled={!clientId || googleAdsLoading}
      onClick={(event) => {
        if (!clientId || googleAdsLoading) event.preventDefault();
      }}
      className={`px-4 py-2 rounded-full text-xs font-semibold border border-[var(--border-soft)] text-[var(--text-main)] transition ${
        !clientId || googleAdsLoading
          ? "cursor-not-allowed opacity-50"
          : "hover:bg-[var(--app-bg)]"
      }`}
    >
      {googleOAuthConnected ? "Reconnect Google" : "Connect with Google"}
    </a>

    {googleOAuthConnected && (
      <>
        <button
          onClick={saveGoogleAdsAccount}
          disabled={googleAdsLoading}
          className="px-4 py-2 rounded-full text-xs font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
        >
          {googleAdsLoading ? "Saving..." : "Save Google Ads Account"}
        </button>

        <button
          onClick={disconnectGoogleAds}
          disabled={googleAdsLoading}
          className="px-4 py-2 rounded-full text-xs font-semibold border border-red-200 text-red-600 hover:bg-red-50 transition disabled:opacity-50"
        >
          Disconnect
        </button>
      </>
    )}
  </div>

  {googleAdsMessage && (
    <p className={`text-xs mt-3 ${
      googleAdsMessage.includes("successfully") ||
      googleAdsMessage.includes("connected") ||
      googleAdsMessage.includes("Choose")
        ? "text-green-600"
        : "text-[var(--primary)]"
    }`}>
      {googleAdsMessage}
    </p>
  )}

  {!clientId && (
    <p className="mt-3 text-xs text-[var(--text-muted)]">
      Select a client before connecting Google Ads.
    </p>
  )}
</div>

        {/* Connected Assets */}
        <div className="bg-[var(--card-bg)] rounded-xl border border-[var(--border-soft)] shadow-sm">
          <div className="px-5 py-4 border-b border-[var(--border-soft)] flex justify-between items-center">
            <h3 className="text-sm font-black text-[var(--text-main)]">Connected Assets</h3>
            <span className="text-xs text-[var(--text-muted)]">{connectedAssets.length} assets</span>
          </div>
          {!clientId ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[var(--text-muted)] text-sm">
                Select a client to manage its connected assets.
              </p>
            </div>
          ) : connectedAssets.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-[var(--text-muted)] text-sm">No connected assets yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
  <table className="min-w-[720px] w-full table-fixed">
              <thead>
                <tr className="border-b border-[var(--border-soft)]">
                  <th className="w-2/5 text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Asset</th>
                  <th className="w-1/5 text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Platform</th>
                  <th className="w-1/5 text-left px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Status</th>
                  <th className="w-1/5 text-right px-5 py-3 text-xs font-semibold text-[var(--text-muted)] uppercase">Connected</th>
                </tr>
              </thead>
              <tbody>
                {connectedAssets.map((conn) => (
                  <tr key={conn.id} className="border-b border-[var(--border-soft)] bg-[var(--card-bg)] last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-[var(--text-main)]">{conn.assetName}</td>
                    <td className="px-5 py-3 text-sm text-[var(--text-muted)]">{platformLabel(conn.platform)}</td>
                    <td className="px-5 py-3">
                 <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-500/10 text-green-400">
  Connected
</span>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-[var(--text-muted)]">
                      {new Date(conn.createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
        </div>
      </main>
    </div>
  );
}