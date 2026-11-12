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
}: {
  active: (typeof VIEWS)[number]["id"];
  clientId: string | null;
}) {
  const query = clientId
    ? `?${new URLSearchParams({ clientId }).toString()}`
    : "";

  return (
    <nav aria-label="Google Ads views" className="mb-6 overflow-x-auto">
      <div className="inline-flex min-w-full rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-1 shadow-sm sm:min-w-0">
        {VIEWS.map((view) => {
          const selected = view.id === active;

          return (
            <Link
              key={view.id}
              href={`${view.href}${query}`}
              aria-current={selected ? "page" : undefined}
              className={`flex-1 whitespace-nowrap rounded-lg px-5 py-2 text-center text-xs font-semibold transition sm:flex-none ${
                selected
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "text-[var(--text-muted)] hover:bg-[var(--app-bg)] hover:text-[var(--text-main)]"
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
