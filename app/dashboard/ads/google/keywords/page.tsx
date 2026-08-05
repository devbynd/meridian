"use client";

import Sidebar from "@/components/sidebar";
import {
  Download,
  Menu,
  Pencil,
  Plus,
  Search,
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
  volume12m: number | null;
  volume3m: number | null;
  competition: string | null;
  competitionIndex: number | null;
  lowBid: number | null;
  highBid: number | null;
};

const EMPTY = {
  property: "",
  country: "Australia",
  keywordType: "",
  keyword: "",
};

const controlClass =
  "h-8 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg)] px-3 text-xs text-[var(--text-main)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10";

const unique = (rows: Keyword[], key: keyof Keyword) =>
  Array.from(
    new Set(rows.map((row) => String(row[key] || "")).filter(Boolean)),
  ).sort();

function KeywordListContent() {
  const clientId = useSearchParams().get("clientId");
  const fileRef = useRef<HTMLInputElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [rows, setRows] = useState<Keyword[]>([]);
  const [dailyBudget, setDailyBudget] = useState("0");
  const [query, setQuery] = useState("");
  const [property, setProperty] = useState("");
  const [country, setCountry] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Keyword | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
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
      setDailyBudget(String(data.dailyBudget || 0));
    } else {
      setMessage(data.error || "Unable to load keywords.");
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => void load(), [load]);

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

  const visibleSelectedCount = useMemo(
    () => displayedRows.filter((row) => selectedIdSet.has(row.id)).length,
    [displayedRows, selectedIdSet],
  );

  const allVisibleSelected =
    displayedRows.length > 0 && visibleSelectedCount === displayedRows.length;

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
    const visibleIds = displayedRows.map((row) => row.id);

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
        : EMPTY,
    );
    setModalOpen(true);
  };

  const saveKeyword = async () => {
    if (!clientId || !form.keyword.trim()) return;
    const response = await fetch("/api/google-ads/keywords", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, id: editing?.id, ...form }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Unable to save keyword.");
      return;
    }
    setModalOpen(false);
    setMessage(editing ? "Keyword updated." : "Keyword added.");
    await load();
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

  const importExcel = async (file?: File) => {
    if (!clientId || !file) return;
    const body = new FormData();
    body.append("clientId", clientId);
    body.append("file", file);
    setMessage("Importing workbook...");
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
      "Property",
      "Country",
      "Type",
      "Keyword",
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
    ];
    const lines = displayedRows.map((row) => {
      const change = getVolumeChange(row);
      const budget = Number(dailyBudget);
      const budgetPercent =
        row.highBid !== null && budget > 0 ? row.highBid / budget : null;

      return [
        row.property,
        row.country,
        row.keywordType,
        row.keyword,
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
      ]
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",");
    });
    const blob = new Blob([[headers.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "google-keyword-list.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const hasActiveFilters = Boolean(property || country || type || query);

  const clearFilters = () => {
    setProperty("");
    setCountry("");
    setType("");
    setQuery("");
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
                accept=".xlsx"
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
                onClick={() => openForm()}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-hover)] sm:col-span-1 sm:py-1.5"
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
              <Field label="Property">
                <Select
                  value={property}
                  onChange={setProperty}
                  values={unique(rows, "property")}
                />
              </Field>
              <Field label="Country">
                <Select
                  value={country}
                  onChange={setCountry}
                  values={unique(rows, "country")}
                />
              </Field>
              <Field label="Type">
                <Select
                  value={type}
                  onChange={setType}
                  values={unique(rows, "keywordType")}
                />
              </Field>
              <Field label="Search">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search keywords..."
                    className={`${controlClass} pl-8 pr-8`}
                  />
                  {query && (
                    <button
                      aria-label="Clear search"
                      onClick={() => setQuery("")}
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
                    onClick={() => setShowSelectedOnly((current) => !current)}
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
              <table className="w-full min-w-[1400px] text-left text-xs">
                <thead className="border-b border-[var(--border-soft)] text-[var(--text-muted)]">
                  <tr>
                    <th className="w-9 py-2 pr-3">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        aria-label="Select all visible keywords"
                        checked={allVisibleSelected}
                        disabled={!displayedRows.length}
                        onChange={toggleAllVisible}
                        className="h-3.5 w-3.5 cursor-pointer rounded border-[var(--border-soft)] accent-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40"
                      />
                    </th>
                    {[
                      "Keyword",
                      "Property",
                      "Country",
                      "Type",
                      "12M Volume",
                      "3M Volume",
                      "Change",
                      "Trend",
                      "Competition",
                      "Index",
                      "Low Bid",
                      "High Bid",
                      "% Budget",
                      "Affordability",
                      "Actions",
                    ].map((label) => (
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
                  {displayedRows.map((row) => {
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
                        <Cell value={row.property} />
                        <Cell value={row.country} />
                        <Cell value={row.keywordType} />
                        <Cell value={formatNumber(row.volume12m)} />
                        <Cell value={formatNumber(row.volume3m)} />
                        <Cell value={formatPercent(change)} />
                        <Cell value={trend(change)} />
                        <Cell value={row.competition} />
                        <Cell value={row.competitionIndex} />
                        <Cell value={formatMoney(row.lowBid)} />
                        <Cell value={formatMoney(row.highBid)} />
                        <Cell value={formatPercent(budgetPercent)} />
                        <td className="px-3 py-2.5">
                          <Badge
                            label={affordability(budgetPercent, row.highBid)}
                          />
                        </td>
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
                        colSpan={16}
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
                        colSpan={16}
                        className="px-5 py-12 text-center text-xs text-[var(--text-muted)]"
                      >
                        Loading keywords...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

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
                  Enter the keyword classification. Available metrics will be
                  matched automatically from the imported source data.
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
              {Object.entries({
                property: "Property",
                country: "Country",
                keywordType: "Type",
                keyword: "Keyword",
              }).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    value={form[key]}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        [key]: e.target.value,
                      }))
                    }
                    type="text"
                    className={controlClass}
                  />
                </Field>
              ))}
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
                className="h-9 w-full rounded-lg bg-[#FF5851] px-4 text-[13px] font-semibold text-white shadow-sm shadow-red-500/20 transition hover:bg-[#ef4d47] sm:w-auto"
              >
                Save Keyword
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
function formatNumber(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("en-US").format(value);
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
}: {
  value: string;
  onChange: (value: string) => void;
  values: string[];
}) {
  return (
    <select
      className={controlClass}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All</option>
      {values.map((item) => (
        <option key={item}>{item}</option>
      ))}
    </select>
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
