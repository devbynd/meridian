"use client";

type InsightItem = {
  label: string;
  value: string | number;
  subtext?: string;
};

export default function InsightsSummary({
  title = "Insights Summary",
  items,
}: {
  title?: string;
  items: InsightItem[];
}) {
  if (!items.length) return null;

  return (
    <div className="bg-tile rounded-xl border border-edge shadow-sm p-5 mb-6">
      <h3 className="text-sm font-black text-ink mb-4">{title}</h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">

        {items.map((item) => (
          <div key={item.label}>
            <p className="text-muted text-xs mb-1">{item.label}</p>
            <p className="font-semibold text-ink">{item.value}</p>

            {item.subtext && (
              <p className="text-xs text-muted">{item.subtext}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}