"use client";

import { useRouter, useSearchParams } from "next/navigation";

type AnalyticsView = "performance" | "audience";

const VIEWS: Array<{
  id: AnalyticsView;
  label: string;
  path: string;
}> = [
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
  allTime,
  start,
  end,
}: {
  active: AnalyticsView;
  platform?: "facebook" | "instagram" | "tiktok";
  allTime?: boolean;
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
    if (allTime) {
      params.delete("start");
      params.delete("end");
    } else {
      if (start) params.set("start", start);
      if (end) params.set("end", end);
    }

    const query = params.toString();
    router.push(query ? `${view.path}?${query}` : view.path);
  };

  return (
    <div className="mb-6 overflow-x-auto">
      <div role="tablist" aria-label="Analytics data view" className="studio-segments">
        {VIEWS.map((view) => {
          const selected = view.id === active;

          return (
            <button
              key={view.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => openView(view)}
              className="flex-1 sm:flex-none transition"
            >
              {view.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
