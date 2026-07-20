"use client";

import { useRouter, useSearchParams } from "next/navigation";

type AnalyticsView = "overview" | "performance" | "audience";

const VIEWS: Array<{
  id: AnalyticsView;
  label: string;
  path: string;
}> = [
  { id: "overview", label: "Overview", path: "/dashboard" },
  {
    id: "performance",
    label: "Performance",
    path: "/dashboard/performance",
  },
  { id: "audience", label: "Audience", path: "/dashboard/audience" },
];

export default function AnalyticsViewTabs({
  active,
  platform,
  start,
  end,
}: {
  active: AnalyticsView;
  platform?: "facebook" | "instagram";
  start?: string;
  end?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const openView = (view: (typeof VIEWS)[number]) => {
    if (view.id === active) return;

    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");

    if (platform) params.set("platform", platform);
    if (start) params.set("start", start);
    if (end) params.set("end", end);

    const query = params.toString();
    router.push(query ? `${view.path}?${query}` : view.path);
  };

  return (
    <div className="mb-6 overflow-x-auto">
      <div
        role="tablist"
        aria-label="Analytics data view"
        className="inline-flex min-w-full sm:min-w-0 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-1 shadow-sm"
      >
        {VIEWS.map((view) => {
          const selected = view.id === active;

          return (
            <button
              key={view.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => openView(view)}
              className={`flex-1 sm:flex-none rounded-lg px-5 py-2 text-xs font-semibold transition ${
                selected
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
              }`}
            >
              {view.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}