"use client";

import Sidebar from "@/components/sidebar";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Keyword = {
  id: string;
  property: string | null;
  country: string | null;
  keywordType: string | null;
  keyword: string;
  avgMonthlySearches: number | null;
  volume12m: number | null;
  volume3m: number | null;
  competition: string | null;
  competitionIndex: number | null;
  lowBid: number | null;
  highBid: number | null;
  metricsStatus: string;
  metricsError: string | null;
  lastSyncedAt: string | null;
};

type KeywordSettings = {
  dailyBudget: number;
  primaryFieldEnabled: boolean;
  primaryFieldLabel: string;
  primaryFieldOptions: string[];
  locationFieldLabel: string;
  locationOptions: Array<{
    label: string;
    geoTargetConstantId: string;
    countryCode?: string;
    targetType?: string;
  }>;
  categoryFieldEnabled: boolean;
  categoryFieldLabel: string;
  categoryFieldOptions: string[];
  languageConstantId: string;
  keywordPlanNetwork: string;
};

const DEFAULT_SETTINGS: KeywordSettings = {
  dailyBudget: 0,
  primaryFieldEnabled: true,
  primaryFieldLabel: "Property",
  primaryFieldOptions: [],
  locationFieldLabel: "Country",
  locationOptions: [],
  categoryFieldEnabled: true,
  categoryFieldLabel: "Type",
  categoryFieldOptions: [],
  languageConstantId: "1000",
  keywordPlanNetwork: "GOOGLE_SEARCH",
};

const EMPTY = {
  property: "",
  country: "",
  keywordType: "",
  keyword: "",
};

const controlClass =
  "h-8 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 text-xs text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10";
const textareaClass =
  "w-full resize-y rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 py-2 text-xs leading-5 text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10 disabled:cursor-not-allowed disabled:opacity-50";

const splitLines = (value: string) =>
  value.split(/\r?\n/).map((item) => item.trim());

type LocationSearchResult = KeywordSettings["locationOptions"][number];

const unique = (rows: Keyword[], key: keyof Keyword) =>
  Array.from(
    new Set(rows.map((row) => String(row[key] || "")).filter(Boolean)),
  ).sort();

const METRIC_COLUMNS = [
  { key: "avgMonthlySearches", label: "Avg. Monthly Searches" },
  { key: "volume12m", label: "12M Volume" },
  { key: "volume3m", label: "3M Volume" },
  { key: "change", label: "Change" },
  { key: "trend", label: "Trend" },
  { key: "competition", label: "Competition" },
  { key: "competitionIndex", label: "Competition Index" },
  { key: "lowBid", label: "Low Bid" },
  { key: "highBid", label: "High Bid" },
  { key: "budgetPercent", label: "% Budget" },
  { key: "affordability", label: "Affordability" },
  { key: "apiStatus", label: "API Status" },
  { key: "lastSynced", label: "Last Synced" },
] as const;

type MetricColumnKey = (typeof METRIC_COLUMNS)[number]["key"];

const DEFAULT_METRIC_COLUMNS = METRIC_COLUMNS.map((column) => column.key);
const PAGE_SIZE_OPTIONS = [25, 50, 100];
const DEFAULT_PAGE_SIZE = 25;

function KeywordListContent() {
  const clientId = useSearchParams().get("clientId");
  const fileRef = useRef<HTMLInputElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [rows, setRows] = useState<Keyword[]>([]);
  const [dailyBudget, setDailyBudget] = useState("0");
  const [settings, setSettings] = useState<KeywordSettings>(DEFAULT_SETTINGS);
  const [settingsDraft, setSettingsDraft] =
    useState<KeywordSettings>(DEFAULT_SETTINGS);
  const [query, setQuery] = useState("");
  const [property, setProperty] = useState("");
  const [country, setCountry] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [duplicateKeywordMessage, setDuplicateKeywordMessage] = useState("");
  const [editing, setEditing] = useState<Keyword | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY);
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [metricsModalOpen, setMetricsModalOpen] = useState(false);
  const [selectedMetricColumns, setSelectedMetricColumns] = useState<
    MetricColumnKey[]
  >(DEFAULT_METRIC_COLUMNS);
  const [draftMetricColumns, setDraftMetricColumns] = useState<
    MetricColumnKey[]
  >(DEFAULT_METRIC_COLUMNS);
  const [locationSearch, setLocationSearch] = useState("");
  const [locationResults, setLocationResults] = useState<
    LocationSearchResult[]
  >([]);
  const [searchingLocations, setSearchingLocations] = useState(false);
  const [locationSearchMessage, setLocationSearchMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!clientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const response = await fetch(
      `/api/google-ads/keywords?clientId=${clientId}`,
      {
        cache: "no-store",
      },
    );
    const data = await response.json();
    if (response.ok) {
      const nextRows: Keyword[] = data.keywords || [];
      setRows(nextRows);
      setSelectedIds((current) => {
        const availableIds = new Set(nextRows.map((row) => row.id));
        return current.filter((id) => availableIds.has(id));
      });
      const nextSettings: KeywordSettings = data.settings || DEFAULT_SETTINGS;
      setSettings(nextSettings);
      setDailyBudget(String(nextSettings.dailyBudget || 0));
    } else {
      setMessage(data.error || "Unable to load keywords.");
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => void load(), [load]);

  useEffect(() => {
    if (!duplicateKeywordMessage) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDuplicateKeywordMessage("");
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [duplicateKeywordMessage]);

  useEffect(() => {
    if (!clientId) return;
    const saved = window.localStorage.getItem(
      `google-keyword-metrics:${clientId}`,
    );
    if (!saved) {
      setSelectedMetricColumns(DEFAULT_METRIC_COLUMNS);
      return;
    }
    try {
      const parsed = JSON.parse(saved) as string[];
      const valid = DEFAULT_METRIC_COLUMNS.filter((key) =>
        parsed.includes(key),
      );
      setSelectedMetricColumns(valid);
    } catch {
      setSelectedMetricColumns(DEFAULT_METRIC_COLUMNS);
    }
  }, [clientId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows
      .filter(
        (row) =>
          (!property || row.property === property) &&
          (!country || row.country === country) &&
          (!type || row.keywordType === type) &&
          (!needle ||
            [row.keyword, row.property, row.country, row.keywordType].some(
              (value) => value?.toLowerCase().includes(needle),
            )),
      )
      .sort((a, b) => {
        if (a.volume12m === null && b.volume12m === null) {
          return a.keyword.localeCompare(b.keyword);
        }
        if (a.volume12m === null) return 1;
        if (b.volume12m === null) return -1;
        return b.volume12m - a.volume12m;
      });
  }, [rows, property, country, type, query]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const displayedRows = useMemo(
    () =>
      showSelectedOnly
        ? filtered.filter((row) => selectedIdSet.has(row.id))
        : filtered,
    [filtered, selectedIdSet, showSelectedOnly],
  );

  const totalPages = Math.max(1, Math.ceil(displayedRows.length / pageSize));
  const activePage = Math.min(page, totalPages);
  const pageStartIndex = displayedRows.length
    ? (activePage - 1) * pageSize
    : 0;
  const pageEndIndex = Math.min(pageStartIndex + pageSize, displayedRows.length);
  const currentPageRows = useMemo(
    () => displayedRows.slice(pageStartIndex, pageEndIndex),
    [displayedRows, pageStartIndex, pageEndIndex],
  );

  const paginationItems = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = new Set<number>([
      1,
      totalPages,
      activePage,
      activePage - 1,
      activePage + 1,
    ]);

    if (activePage <= 4) {
      [2, 3, 4, 5].forEach((item) => pages.add(item));
    }

    if (activePage >= totalPages - 3) {
      [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1].forEach(
        (item) => pages.add(item),
      );
    }

    const sortedPages = Array.from(pages)
      .filter((item) => item >= 1 && item <= totalPages)
      .sort((a, b) => a - b);

    return sortedPages.flatMap((item, index) =>
      index > 0 && item - sortedPages[index - 1] > 1
        ? (["ellipsis", item] as const)
        : [item],
    );
  }, [activePage, totalPages]);

  const visibleSelectedCount = useMemo(
    () => currentPageRows.filter((row) => selectedIdSet.has(row.id)).length,
    [currentPageRows, selectedIdSet],
  );

  const allVisibleSelected =
    currentPageRows.length > 0 &&
    visibleSelectedCount === currentPageRows.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate =
        visibleSelectedCount > 0 && !allVisibleSelected;
    }
  }, [allVisibleSelected, visibleSelectedCount]);

  const toggleKeyword = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  };

  const toggleAllVisible = () => {
    const visibleIds = currentPageRows.map((row) => row.id);

    setSelectedIds((current) => {
      if (allVisibleSelected) {
        const visibleIdSet = new Set(visibleIds);
        return current.filter((id) => !visibleIdSet.has(id));
      }

      return Array.from(new Set([...current, ...visibleIds]));
    });
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setShowSelectedOnly(false);
    setPage(1);
  };

  const openForm = (row?: Keyword) => {
    setEditing(row || null);
    setForm(
      row
        ? Object.fromEntries(
            Object.keys(EMPTY).map((key) => [
              key,
              String(row[key as keyof Keyword] ?? ""),
            ]),
          )
        : {
            property: settings.primaryFieldOptions[0] || "",
            country: settings.locationOptions[0]?.label || "",
            keywordType: settings.categoryFieldOptions[0] || "",
            keyword: "",
          },
    );
    setModalOpen(true);
  };

  const saveKeyword = async () => {
    if (!clientId || !form.keyword.trim()) return;
    setSaving(true);
    const response = await fetch("/api/google-ads/keywords", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, id: editing?.id, ...form }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Unable to save keyword.");
      setSaving(false);
      return;
    }
    setModalOpen(false);
    if (data.alreadyExists) {
      setDuplicateKeywordMessage(
        "Keyword already exists. No duplicate keyword was created.",
      );
    } else {
      setMessage(
        data.message || (editing ? "Keyword updated." : "Keyword added."),
      );
    }
    await load();
    setSaving(false);
  };

  const remove = async (id: string) => {
    if (!clientId || !window.confirm("Delete this keyword?")) return;
    const response = await fetch(
      `/api/google-ads/keywords?clientId=${clientId}&id=${id}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setRows((current) => current.filter((row) => row.id !== id));
      setSelectedIds((current) =>
        current.filter((selectedId) => selectedId !== id),
      );
      setMessage("Keyword deleted.");
    }
  };

  const saveBudget = async () => {
    if (!clientId) return;
    const response = await fetch("/api/google-ads/keywords", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, dailyBudget }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? "Daily budget saved."
        : data.error || "Unable to save budget.",
    );
  };

  const openSettings = () => {
    setSettingsDraft({
      ...settings,
      dailyBudget: Number(dailyBudget) || 0,
      primaryFieldOptions: [...settings.primaryFieldOptions],
      locationOptions: settings.locationOptions.map((item) => ({ ...item })),
      categoryFieldOptions: [...settings.categoryFieldOptions],
    });
    setLocationSearch("");
    setLocationResults([]);
    setLocationSearchMessage("");
    setSettingsOpen(true);
  };

  const searchLocations = async () => {
    if (!clientId || locationSearch.trim().length < 2) {
      setLocationSearchMessage("Enter at least two characters.");
      return;
    }
    setSearchingLocations(true);
    setLocationSearchMessage("");
    const response = await fetch(
      `/api/google-ads/keywords/locations?clientId=${encodeURIComponent(clientId)}&q=${encodeURIComponent(locationSearch.trim())}`,
      { cache: "no-store" },
    );
    const data = await response.json();
    const results: LocationSearchResult[] = response.ok
      ? data.locations || []
      : [];
    setLocationResults(results);
    setLocationSearchMessage(
      response.ok
        ? results.length
          ? "Select the correct location below."
          : "No matching Google locations found. Try a broader name."
        : data.error || "Unable to search locations.",
    );
    setSearchingLocations(false);
  };

  const addLocation = (location: LocationSearchResult) => {
    setSettingsDraft((current) => ({
      ...current,
      locationOptions: current.locationOptions.some(
        (item) => item.geoTargetConstantId === location.geoTargetConstantId,
      )
        ? current.locationOptions
        : [...current.locationOptions, location],
    }));
    setLocationResults([]);
    setLocationSearch("");
    setLocationSearchMessage(`${location.label} added.`);
  };

  const removeLocation = (geoTargetConstantId: string) => {
    setSettingsDraft((current) => ({
      ...current,
      locationOptions: current.locationOptions.filter(
        (item) => item.geoTargetConstantId !== geoTargetConstantId,
      ),
    }));
  };

  const saveSettings = async () => {
    if (!clientId) return;
    setSaving(true);
    const response = await fetch("/api/google-ads/keywords/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, ...settingsDraft }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Unable to save keyword settings.");
      setSaving(false);
      return;
    }
    setSettingsOpen(false);
    setMessage(data.message || "Keyword settings saved.");
    await load();
    setSaving(false);
  };

  const syncMetrics = async () => {
    if (!clientId || !rows.length) return;
    setSyncing(true);
    setMessage(
      selectedIds.length
        ? "Syncing selected keywords with Google Ads..."
        : "Syncing all keywords with Google Ads...",
    );
    const response = await fetch("/api/google-ads/keywords/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        ...(selectedIds.length ? { ids: selectedIds } : {}),
      }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? data.message || "Keyword metrics synced."
        : data.error || "Unable to sync keyword metrics.",
    );
    if (response.ok) await load();
    setSyncing(false);
  };

  const importExcel = async (file?: File) => {
    if (!clientId || !file) return;
    const body = new FormData();
    body.append("clientId", clientId);
    body.append("file", file);
    setMessage("Importing keyword file...");
    const response = await fetch("/api/google-ads/keywords/import", {
      method: "POST",
      body,
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? `${data.imported} keywords imported successfully.`
        : data.error || "Import failed.",
    );
    if (response.ok) await load();
    if (fileRef.current) fileRef.current.value = "";
  };

  const exportCsv = () => {
    const headers = [
      "Keyword",
      ...(settings.primaryFieldEnabled ? [settings.primaryFieldLabel] : []),
      settings.locationFieldLabel,
      ...(settings.categoryFieldEnabled ? [settings.categoryFieldLabel] : []),
      "Avg. Monthly Searches",
      "12M Volume",
      "3M Volume",
      "Volume Change",
      "Trend",
      "Competition",
      "Competition Index",
      "Low Bid",
      "High Bid",
      "High Bid % of Budget",
      "Affordability",
      "Google API Status",
      "Last Synced",
    ];
    const lines = displayedRows.map((row) => {
      const change = getVolumeChange(row);
      const budget = Number(dailyBudget);
      const budgetPercent =
        row.highBid !== null && budget > 0 ? row.highBid / budget : null;

      return [
        row.keyword,
        ...(settings.primaryFieldEnabled ? [row.property] : []),
        row.country,
        ...(settings.categoryFieldEnabled ? [row.keywordType] : []),
        row.avgMonthlySearches ?? "",
        row.volume12m ?? "",
        row.volume3m ?? "",
        formatPercent(change),
        trend(change),
        row.competition ?? "",
        row.competitionIndex ?? "",
        row.lowBid ?? "",
        row.highBid ?? "",
        formatPercent(budgetPercent),
        affordability(budgetPercent, row.highBid),
        row.metricsStatus,
        row.lastSyncedAt ? new Date(row.lastSyncedAt).toISOString() : "",
      ]
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",");
    });
    const csvContent =
  "\uFEFF" + [headers.join(","), ...lines].join("\r\n");

const blob = new Blob([csvContent], {
  type: "text/csv;charset=utf-8;",
});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "google-keyword-list.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const selectedMetricSet = new Set(selectedMetricColumns);
  const columnLabels = [
    "Keyword",
    ...(settings.primaryFieldEnabled ? [settings.primaryFieldLabel] : []),
    settings.locationFieldLabel,
    ...(settings.categoryFieldEnabled ? [settings.categoryFieldLabel] : []),
    ...METRIC_COLUMNS.filter((column) => selectedMetricSet.has(column.key)).map(
      (column) => column.label,
    ),
    "Actions",
  ];

  const openMetricsModal = () => {
    setDraftMetricColumns(selectedMetricColumns);
    setMetricsModalOpen(true);
  };

  const toggleDraftMetric = (key: MetricColumnKey) => {
    setDraftMetricColumns((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : DEFAULT_METRIC_COLUMNS.filter(
            (item) => item === key || current.includes(item),
          ),
    );
  };

  const saveMetricColumns = () => {
    setSelectedMetricColumns(draftMetricColumns);
    if (clientId) {
      window.localStorage.setItem(
        `google-keyword-metrics:${clientId}`,
        JSON.stringify(draftMetricColumns),
      );
    }
    setMetricsModalOpen(false);
  };

  const hasActiveFilters = Boolean(property || country || type || query);

  const clearFilters = () => {
    setProperty("");
    setCountry("");
    setType("");
    setQuery("");
    setPage(1);
  };

  return (
    <div className="flex min-h-screen min-w-0 bg-[var(--app-bg)] text-[var(--text-main)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />
      <main
        className={`ml-0 min-w-0 flex-1 transition-all duration-300 ${sidebarCollapsed ? "min-[1201px]:ml-20" : "min-[1201px]:ml-56"}`}
      >
        <div className="p-4 sm:p-6">
          <header className="mb-6 flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-start min-[1201px]:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] shadow-sm transition hover:bg-[var(--nav-hover-bg)] min-[1201px]:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-black text-[var(--text-main)]">
                  Dashboard / Ads / Google Ads /{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    Keyword List
                  </span>
                </h1>
                <p className="mt-0.5 max-w-3xl text-xs text-[var(--text-muted)]">
                  Manage and compare keyword opportunities for the selected
                  client.
                </p>
              </div>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(event) => void importExcel(event.target.files?.[0])}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] sm:py-1.5"
              >
                <Upload className="h-3.5 w-3.5" /> Import
              </button>
              <button
                onClick={exportCsv}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] sm:py-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={openMetricsModal}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--primary)]/40 bg-[var(--primary)]/[0.06] px-3.5 py-2 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/10 sm:py-1.5"
              >
                <Settings2 className="h-3.5 w-3.5" /> Customize Metrics
                <span className="rounded-full bg-[var(--card-bg)] px-1.5 py-0.5 text-[10px]">
                  {selectedMetricColumns.length}
                </span>
              </button>
              <button
                onClick={openSettings}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] sm:py-1.5"
              >
                <Settings2 className="h-3.5 w-3.5" /> Settings
              </button>
              <button
                onClick={() => void syncMetrics()}
                disabled={syncing || !rows.length}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-soft)] bg-[var(--card-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:cursor-not-allowed disabled:opacity-50 sm:py-1.5"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                />
                {selectedIds.length ? "Sync Selected" : "Sync Metrics"}
              </button>
              <button
                onClick={() => openForm()}
                disabled={!settings.locationOptions.length}
                title={
                  settings.locationOptions.length
                    ? undefined
                    : "Add a Google search location in Settings first"
                }
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-1 sm:py-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Add Keyword
              </button>
            </div>
          </header>

          {!clientId && (
            <Notice text="Select a client workspace to manage its keyword list." />
          )}
          {message && <Notice text={message} onClose={() => setMessage("")} />}

          <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-black text-[var(--text-main)]">
                  Filters & Budget
                </h2>
                <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                  Refine the list or update the client’s planning budget.
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
            <div className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[220px_1fr_1fr_1fr_1.25fr]">
              <Field label="Daily Budget">
                <div className="flex gap-2">
                  <input
                    value={dailyBudget}
                    onChange={(e) => setDailyBudget(e.target.value)}
                    type="number"
                    min="0"
                    className={controlClass}
                  />
                  <button
                    onClick={() => void saveBudget()}
                    className="shrink-0 rounded-full bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                  >
                    Save
                  </button>
                </div>
              </Field>
              {settings.primaryFieldEnabled && (
                <Field label={settings.primaryFieldLabel}>
                  <Select
                    value={property}
                    onChange={(value) => {
                      setProperty(value);
                      setPage(1);
                    }}
                    values={unique(rows, "property")}
                  />
                </Field>
              )}
              <Field label={settings.locationFieldLabel}>
                <Select
                  value={country}
                  onChange={(value) => {
                    setCountry(value);
                    setPage(1);
                  }}
                  values={unique(rows, "country")}
                />
              </Field>
              {settings.categoryFieldEnabled && (
                <Field label={settings.categoryFieldLabel}>
                  <Select
                    value={type}
                    onChange={(value) => {
                      setType(value);
                      setPage(1);
                    }}
                    values={unique(rows, "keywordType")}
                  />
                </Field>
              )}
              <Field label="Search">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search keywords..."
                    className={`${controlClass} pl-8 pr-8`}
                  />
                  {query && (
                    <button
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery("");
                        setPage(1);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:bg-[var(--card-bg)] hover:text-[var(--text-main)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </Field>
            </div>
          </section>

          <section className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-sm font-black text-[var(--text-main)]">
                  Keywords
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Sorted by highest 12-month search volume.
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                {displayedRows.length.toLocaleString()} results
              </span>
            </div>
            {selectedIds.length > 0 && (
              <div className="mb-3 flex flex-col gap-2 rounded-lg border border-[var(--primary)]/20 bg-[var(--primary)]/[0.06] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-semibold text-[var(--text-main)]">
                  {selectedIds.length.toLocaleString()}{" "}
                  {selectedIds.length === 1 ? "keyword" : "keywords"} selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={showSelectedOnly}
                    onClick={() => {
                      setShowSelectedOnly((current) => !current);
                      setPage(1);
                    }}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                      showSelectedOnly
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : "border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-main)] hover:border-[var(--primary)]/40"
                    }`}
                  >
                    {showSelectedOnly
                      ? "Show all keywords"
                      : "Show selected only"}
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-1 py-1 text-[11px] font-semibold text-[var(--primary)] hover:underline"
                  >
                    Clear selection
                  </button>
                </div>
              </div>
            )}
            <div className="max-w-full overflow-x-auto overscroll-x-contain pb-1">
              <table
                className="w-full text-left text-xs"
                style={{
                  minWidth: `${Math.max(760, 520 + selectedMetricColumns.length * 115)}px`,
                }}
              >
                <thead className="border-b border-[var(--border-soft)] text-[var(--text-muted)]">
                  <tr>
                    <th className="w-9 py-2 pr-3">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        aria-label="Select all visible keywords"
                        checked={allVisibleSelected}
                        disabled={!currentPageRows.length}
                        onChange={toggleAllVisible}
                        className="h-3.5 w-3.5 cursor-pointer rounded border-[var(--border-soft)] accent-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40"
                      />
                    </th>
                    {columnLabels.map((label) => (
                      <th
                        key={label}
                        className="whitespace-nowrap px-3 py-2 text-xs font-semibold"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-soft)]">
                  {currentPageRows.map((row) => {
                    const change = getVolumeChange(row);
                    const budget = Number(dailyBudget);
                    const budgetPercent =
                      row.highBid !== null && budget > 0
                        ? row.highBid / budget
                        : null;
                    return (
                      <tr
                        key={row.id}
                        className={`group transition-colors ${
                          selectedIdSet.has(row.id)
                            ? "bg-[var(--primary)]/[0.04]"
                            : "hover:bg-[var(--app-bg)]"
                        }`}
                      >
                        <td className="w-9 py-2.5 pr-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.keyword}`}
                            checked={selectedIdSet.has(row.id)}
                            onChange={() => toggleKeyword(row.id)}
                            className="h-3.5 w-3.5 cursor-pointer rounded border-[var(--border-soft)] accent-[var(--primary)]"
                          />
                        </td>
                        <td className="max-w-[240px] px-3 py-2.5 font-semibold leading-4 text-[var(--text-main)]">
                          {row.keyword}
                        </td>
                        {settings.primaryFieldEnabled && (
                          <Cell value={row.property} />
                        )}
                        <Cell value={row.country} />
                        {settings.categoryFieldEnabled && (
                          <Cell value={row.keywordType} />
                        )}
                        {selectedMetricSet.has("avgMonthlySearches") && (
                          <Cell value={formatNumber(row.avgMonthlySearches)} />
                        )}
                        {selectedMetricSet.has("volume12m") && (
                          <Cell value={formatNumber(row.volume12m)} />
                        )}
                        {selectedMetricSet.has("volume3m") && (
                          <Cell value={formatNumber(row.volume3m)} />
                        )}
                        {selectedMetricSet.has("change") && (
                          <Cell value={formatPercent(change)} />
                        )}
                        {selectedMetricSet.has("trend") && (
                          <Cell value={trend(change)} />
                        )}
                        {selectedMetricSet.has("competition") && (
                          <Cell value={row.competition} />
                        )}
                        {selectedMetricSet.has("competitionIndex") && (
                          <Cell value={row.competitionIndex} />
                        )}
                        {selectedMetricSet.has("lowBid") && (
                          <Cell value={formatMoney(row.lowBid)} />
                        )}
                        {selectedMetricSet.has("highBid") && (
                          <Cell value={formatMoney(row.highBid)} />
                        )}
                        {selectedMetricSet.has("budgetPercent") && (
                          <Cell value={formatPercent(budgetPercent)} />
                        )}
                        {selectedMetricSet.has("affordability") && (
                          <td className="px-3 py-2.5">
                            <Badge
                              label={affordability(budgetPercent, row.highBid)}
                            />
                          </td>
                        )}
                        {selectedMetricSet.has("apiStatus") && (
                          <td
                            className="px-3 py-2.5"
                            title={row.metricsError || undefined}
                          >
                            <ApiStatusBadge status={row.metricsStatus} />
                          </td>
                        )}
                        {selectedMetricSet.has("lastSynced") && (
                          <Cell value={formatDateTime(row.lastSyncedAt)} />
                        )}
                        <td className="px-3 py-2.5">
                          <div className="flex gap-1 opacity-70 transition group-hover:opacity-100">
                            <button
                              aria-label="Edit keyword"
                              onClick={() => openForm(row)}
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              aria-label="Delete keyword"
                              onClick={() => void remove(row.id)}
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && !displayedRows.length && (
                    <tr>
                      <td
                        colSpan={columnLabels.length + 1}
                        className="px-5 py-12 text-center text-xs text-[var(--text-muted)]"
                      >
                        {showSelectedOnly
                          ? "No selected keywords match the current filters."
                          : "No keywords match the selected filters."}
                      </td>
                    </tr>
                  )}
                  {loading && (
                    <tr>
                      <td
                        colSpan={columnLabels.length + 1}
                        className="px-5 py-12 text-center text-xs text-[var(--text-muted)]"
                      >
                        Loading keywords...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {!loading && displayedRows.length > 0 && (
              <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-soft)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                  Showing {(pageStartIndex + 1).toLocaleString()}-
                  {pageEndIndex.toLocaleString()} of{" "}
                  {displayedRows.length.toLocaleString()}
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                    Rows
                    <select
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                      className="h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-2 text-xs text-[var(--text-main)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
                    >
                      {PAGE_SIZE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous page"
                      onClick={() => setPage(activePage - 1)}
                      disabled={activePage === 1}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    {paginationItems.map((item, index) =>
                      item === "ellipsis" ? (
                        <span
                          key={`ellipsis-${index}`}
                          className="flex h-8 min-w-8 items-center justify-center px-1 text-xs text-[var(--text-muted)]"
                        >
                          ...
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          aria-label={`Go to page ${item}`}
                          aria-current={
                            activePage === item ? "page" : undefined
                          }
                          onClick={() => setPage(item)}
                          className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold transition ${
                            activePage === item
                              ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                              : "border-[var(--border-soft)] text-[var(--text-main)] hover:bg-[var(--app-bg)]"
                          }`}
                        >
                          {item}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      aria-label="Next page"
                      onClick={() => setPage(activePage + 1)}
                      disabled={activePage === totalPages}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--text-main)] transition hover:bg-[var(--app-bg)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {duplicateKeywordMessage && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDuplicateKeywordMessage("");
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="duplicate-keyword-title"
            aria-describedby="duplicate-keyword-message"
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20"
          >
            <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
              <h2
                id="duplicate-keyword-title"
                className="text-base font-bold text-slate-950"
              >
                Keyword already exists
              </h2>
              <button
                type="button"
                onClick={() => setDuplicateKeywordMessage("")}
                aria-label="Close duplicate keyword notice"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 pb-5 pt-1">
              <p
                id="duplicate-keyword-message"
                className="text-sm leading-6 text-slate-600"
              >
                {duplicateKeywordMessage}
              </p>
            </div>
            <div className="flex justify-end border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => setDuplicateKeywordMessage("")}
                className="h-9 rounded-lg bg-[#FF5851] px-4 text-[13px] font-semibold text-white shadow-sm shadow-red-500/20 transition hover:bg-[#ef4d47]"
              >
                Okay
              </button>
            </div>
          </div>
        </div>
      )}

      {metricsModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setMetricsModalOpen(false)
          }
        >
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-950">
                  Customize Keyword Metrics
                </h2>
                <p className="mt-1 text-[13px] leading-5 text-slate-500">
                  Choose which metric columns appear in the Keywords table.
                  Keyword details and Actions are always shown.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close customize metrics"
                onClick={() => setMetricsModalOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600">
                  Metrics ({draftMetricColumns.length}/{METRIC_COLUMNS.length})
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMetricColumns(DEFAULT_METRIC_COLUMNS)
                    }
                    className="text-xs font-semibold text-[#FF5851] hover:underline"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftMetricColumns([])}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {METRIC_COLUMNS.map((column) => (
                  <label
                    key={column.key}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-3 text-[13px] font-semibold text-slate-700 transition hover:border-[#FF5851]/40 hover:bg-red-50/30"
                  >
                    <input
                      type="checkbox"
                      checked={draftMetricColumns.includes(column.key)}
                      onChange={() => toggleDraftMetric(column.key)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#FF5851]"
                    />
                    {column.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <button
                type="button"
                onClick={() => setDraftMetricColumns(DEFAULT_METRIC_COLUMNS)}
                className="h-9 px-1 text-[13px] font-semibold text-slate-500 hover:text-slate-800 hover:underline"
              >
                Reset to Default
              </button>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setMetricsModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveMetricColumns}
                  className="h-9 rounded-lg bg-[#FF5851] px-4 text-[13px] font-semibold text-white shadow-sm shadow-red-500/20 transition hover:bg-[#ef4d47]"
                >
                  Save Metrics
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setModalOpen(false)
          }
        >
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-slate-950">
                  {editing ? "Edit Keyword" : "Add Keyword"}
                </h2>
                <p className="mt-1 max-w-lg text-[13px] leading-5 text-slate-500">
                  Choose the client-specific classifications. Current metrics
                  will be retrieved from the Google Ads API when you save.
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
              {settings.primaryFieldEnabled && (
                <Field label={settings.primaryFieldLabel}>
                  <Select
                    value={form.property}
                    onChange={(value) =>
                      setForm((current) => ({ ...current, property: value }))
                    }
                    values={settings.primaryFieldOptions}
                    includeAll={false}
                    placeholder={`Select ${settings.primaryFieldLabel}`}
                  />
                </Field>
              )}
              <Field label={settings.locationFieldLabel}>
                <Select
                  value={form.country}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, country: value }))
                  }
                  values={settings.locationOptions.map((item) => item.label)}
                  includeAll={false}
                  placeholder={`Select ${settings.locationFieldLabel}`}
                />
              </Field>
              {settings.categoryFieldEnabled && (
                <Field label={settings.categoryFieldLabel}>
                  <Select
                    value={form.keywordType}
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        keywordType: value,
                      }))
                    }
                    values={settings.categoryFieldOptions}
                    includeAll={false}
                    placeholder={`Select ${settings.categoryFieldLabel}`}
                  />
                </Field>
              )}
              <Field label="Keyword">
                <input
                  value={form.keyword}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      keyword: e.target.value,
                    }))
                  }
                  type="text"
                  placeholder="Enter a keyword"
                  className={controlClass}
                />
              </Field>
            </div>
            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-5">
              <button
                onClick={() => setModalOpen(false)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                Cancel
              </button>
              <button
                onClick={() => void saveKeyword()}
                disabled={saving}
                className="h-9 w-full rounded-lg bg-[#FF5851] px-4 text-[13px] font-semibold text-white shadow-sm shadow-red-500/20 transition hover:bg-[#ef4d47] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {saving ? "Getting Google metrics..." : "Save Keyword"}
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setSettingsOpen(false)
          }
        >
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-slate-950">
                  Keyword Settings
                </h2>
                <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-500">
                  These labels and dropdown choices apply only to this client.
                  Search and select locations by name. Google IDs are handled
                  automatically.
                </p>
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5">
              <SettingsSection title="Primary classification">
                <Toggle
                  checked={settingsDraft.primaryFieldEnabled}
                  onChange={(checked) =>
                    setSettingsDraft((current) => ({
                      ...current,
                      primaryFieldEnabled: checked,
                    }))
                  }
                  label="Use this field"
                />
                <Field label="Field name">
                  <input
                    value={settingsDraft.primaryFieldLabel}
                    disabled={!settingsDraft.primaryFieldEnabled}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        primaryFieldLabel: event.target.value,
                      }))
                    }
                    placeholder="Property, Service, Product..."
                    className={controlClass}
                  />
                </Field>
                <Field label="Dropdown options (one per line)">
                  <textarea
                    value={settingsDraft.primaryFieldOptions.join("\n")}
                    disabled={!settingsDraft.primaryFieldEnabled}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        primaryFieldOptions: splitLines(event.target.value),
                      }))
                    }
                    rows={5}
                    className={textareaClass}
                  />
                </Field>
              </SettingsSection>

              <SettingsSection title="Google search location">
                <Field label="Field name">
                  <input
                    value={settingsDraft.locationFieldLabel}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        locationFieldLabel: event.target.value,
                      }))
                    }
                    placeholder="Country, City, Region..."
                    className={controlClass}
                  />
                </Field>
                <Field label="Find a location">
                  <div className="flex gap-2">
                    <input
                      value={locationSearch}
                      onChange={(event) =>
                        setLocationSearch(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void searchLocations();
                        }
                      }}
                      placeholder="Search Australia, Makati, Quezon City..."
                      className={controlClass}
                    />
                    <button
                      type="button"
                      onClick={() => void searchLocations()}
                      disabled={searchingLocations}
                      className="h-8 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {searchingLocations ? "Searching..." : "Search"}
                    </button>
                  </div>
                </Field>
                {locationSearchMessage && (
                  <p className="text-[11px] leading-4 text-slate-500">
                    {locationSearchMessage}
                  </p>
                )}
                {locationResults.length > 0 && (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5">
                    {locationResults.map((item) => (
                      <button
                        key={item.geoTargetConstantId}
                        type="button"
                        onClick={() => addLocation(item)}
                        className="flex w-full items-start justify-between gap-3 rounded-md px-2.5 py-2 text-left transition hover:bg-slate-100"
                      >
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-800">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-slate-500">
                            {[item.targetType, item.countryCode]
                              .filter(Boolean)
                              .join(" • ") || "Google location"}
                          </span>
                        </span>
                        <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF5851]" />
                      </button>
                    ))}
                  </div>
                )}
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold text-slate-500">
                    Saved locations
                  </p>
                  {settingsDraft.locationOptions.length ? (
                    <div className="space-y-1.5">
                      {settingsDraft.locationOptions.map((item) => (
                        <div
                          key={item.geoTargetConstantId}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-800">
                              {item.label}
                            </span>
                            {(item.targetType || item.countryCode) && (
                              <span className="block text-[10px] text-slate-500">
                                {[item.targetType, item.countryCode]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.label}`}
                            onClick={() =>
                              removeLocation(item.geoTargetConstantId)
                            }
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-slate-300 px-3 py-4 text-center text-[11px] text-slate-500">
                      Search above to add the first location.
                    </p>
                  )}
                </div>
              </SettingsSection>

              <SettingsSection title="Keyword classification">
                <Toggle
                  checked={settingsDraft.categoryFieldEnabled}
                  onChange={(checked) =>
                    setSettingsDraft((current) => ({
                      ...current,
                      categoryFieldEnabled: checked,
                    }))
                  }
                  label="Use this field"
                />
                <Field label="Field name">
                  <input
                    value={settingsDraft.categoryFieldLabel}
                    disabled={!settingsDraft.categoryFieldEnabled}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        categoryFieldLabel: event.target.value,
                      }))
                    }
                    placeholder="Type, Intent, Funnel Stage..."
                    className={controlClass}
                  />
                </Field>
                <Field label="Dropdown options (one per line)">
                  <textarea
                    value={settingsDraft.categoryFieldOptions.join("\n")}
                    disabled={!settingsDraft.categoryFieldEnabled}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        categoryFieldOptions: splitLines(event.target.value),
                      }))
                    }
                    rows={5}
                    className={textareaClass}
                  />
                </Field>
              </SettingsSection>

              <SettingsSection title="Google API defaults">
                <Field label="Language Constant ID">
                  <input
                    value={settingsDraft.languageConstantId}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        languageConstantId: event.target.value,
                      }))
                    }
                    placeholder="1000 for English"
                    className={controlClass}
                  />
                </Field>
                <Field label="Keyword network">
                  <select
                    value={settingsDraft.keywordPlanNetwork}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        keywordPlanNetwork: event.target.value,
                      }))
                    }
                    className={controlClass}
                  >
                    <option value="GOOGLE_SEARCH">Google Search</option>
                    <option value="GOOGLE_SEARCH_AND_PARTNERS">
                      Google Search and partners
                    </option>
                  </select>
                </Field>
                <Field label="Daily planning budget">
                  <input
                    value={settingsDraft.dailyBudget}
                    min="0"
                    type="number"
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        dailyBudget: Number(event.target.value),
                      }))
                    }
                    className={controlClass}
                  />
                </Field>
              </SettingsSection>
            </div>
            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-5">
              <button
                onClick={() => setSettingsOpen(false)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                Cancel
              </button>
              <button
                onClick={() => void saveSettings()}
                disabled={saving}
                className="h-9 w-full rounded-lg bg-[#FF5851] px-4 text-[13px] font-semibold text-white shadow-sm shadow-red-500/20 transition hover:bg-[#ef4d47] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getVolumeChange(row: Keyword) {
  if (row.volume12m === null || row.volume3m === null || row.volume12m === 0) {
    return null;
  }
  return (row.volume3m - row.volume12m) / row.volume12m;
}
function trend(value: number | null) {
  if (value === null) return "No data";
  if (value > 0.1) return "Increasing";
  if (value < -0.1) return "Decreasing";
  return "Stable";
}
function affordability(percent: number | null, bid: number | null) {
  if (bid === null || bid === 0 || percent === null) return "No bid data";
  if (percent <= 0.2) return "Affordable";
  if (percent <= 0.4) return "Manageable";
  if (percent <= 0.6) return "Expensive";
  return "Very expensive";
}
function formatNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";

  const numericValue = Number(value);

  return Number.isFinite(numericValue)
    ? new Intl.NumberFormat("en-US").format(numericValue)
    : "—";
}
function formatMoney(value: number | null) {
  return value === null
    ? "—"
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(
        value,
      );
}
function formatPercent(value: number | null) {
  return value === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(value);
}
function formatDateTime(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Never"
    : new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}
function Cell({ value }: { value: unknown }) {
  return (
    <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-[var(--text-muted)]">
      {String(value ?? "—")}
    </td>
  );
}
function Badge({ label }: { label: string }) {
  const style =
    label === "Affordable"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : label === "Manageable"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : label === "Expensive" || label === "Very expensive"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-slate-200 bg-slate-100 text-slate-600";
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style}`}
    >
      {label}
    </span>
  );
}
function ApiStatusBadge({ status }: { status: string }) {
  const label =
    status === "synced"
      ? "Synced"
      : status === "insufficient_data"
        ? "Insufficient data"
        : status === "error"
          ? "Error"
          : "Pending";
  const style =
    status === "synced"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "error"
        ? "border-red-200 bg-red-50 text-red-700"
        : status === "insufficient_data"
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : "border-slate-200 bg-slate-100 text-slate-600";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style}`}
    >
      {label}
    </span>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold text-[var(--text-muted)]">
        {label}
      </span>
      {children}
    </label>
  );
}
function Select({
  value,
  onChange,
  values,
  includeAll = true,
  placeholder = "Select an option",
}: {
  value: string;
  onChange: (value: string) => void;
  values: string[];
  includeAll?: boolean;
  placeholder?: string;
}) {
  return (
    <select
      className={controlClass}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{includeAll ? "All" : placeholder}</option>
      {values.map((item) => (
        <option key={item}>{item}</option>
      ))}
    </select>
  );
}
function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <h3 className="text-sm font-bold text-slate-950">{title}</h3>
      {children}
    </section>
  );
}
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[#FF5851]"
      />
      {label}
    </label>
  );
}
function Notice({ text, onClose }: { text: string; onClose?: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] px-4 py-2.5 text-xs text-[var(--text-main)] shadow-sm">
      <span>{text}</span>
      {onClose && (
        <button
          aria-label="Dismiss notice"
          onClick={onClose}
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export default function KeywordListPage() {
  return (
    <Suspense fallback={null}>
      <KeywordListContent />
    </Suspense>
  );
}
