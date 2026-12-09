"use client";

import Link from "next/link";

const VIEWS = [
  { id: "campaigns", label: "Campaigns", href: "/dashboard/ads/google" },
  {
    id: "keywords",
    label: "Keyword List",
    href: "/dashboard/ads/google/keywords",
  },
] as const;

export default function GoogleAdsViewTabs({
  active,
  clientId,
  compact = false,
}: {
  active: (typeof VIEWS)[number]["id"];
  clientId: string | null;
  compact?: boolean;
}) {
  const query = clientId
    ? `?${new URLSearchParams({ clientId }).toString()}`
    : "";

  return (
    <nav
      aria-label="Google Ads views"
      className={compact ? "max-w-full" : "mb-6 overflow-x-auto"}
    >
      <div
        className={compact ? "studio-segments" : "inline-flex min-w-full rounded-xl border border-edge bg-tile p-1 shadow-sm sm:min-w-0"}
      >
        {VIEWS.map((view) => {
          const selected = view.id === active;

          return (
            <Link
              key={view.id}
              href={`${view.href}${query}`}
              aria-current={selected ? "page" : undefined}
              className={compact ? "studio-google-ads-tab" : `flex-1 whitespace-nowrap rounded-lg px-5 py-2 text-center text-xs font-semibold transition sm:flex-none ${
                selected
                  ? "bg-action text-on-action shadow-sm"
                  : "text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              {view.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
