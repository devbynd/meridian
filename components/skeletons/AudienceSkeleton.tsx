"use client";

import Skeleton from "react-loading-skeleton";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";

export default function AudienceSkeleton({ contentOnly = false }: { contentOnly?: boolean }) {
  const [collapsed, setCollapsed] = useSidebarCollapse();
  const content = (
        <div role="status" aria-label="Loading audience" className={contentOnly ? "studio-analytics-page" : "studio-page studio-analytics-page"}>
          {!contentOnly && (<>
          <div className="studio-compact-toolbar">
            <Skeleton width={216} height={34} />
          </div>
          <div className="studio-analytics-heading">
            <div>
              <Skeleton width={136} height={29} />
              <Skeleton width={180} height={14} />
            </div>
            <Skeleton width={150} height={34} />
          </div>
          </>)}
          <div className="studio-audience-kpis">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="studio-tile studio-overview-metric studio-analytics-metric"
              >
                <Skeleton width={96} height={14} />
                <Skeleton width={70} height={28} />
                <Skeleton width={63} height={12} />
              </div>
            ))}
          </div>
          <div className="studio-tile studio-analytics-chart-card">
            <header>
              <Skeleton width={150} height={17} />
            </header>
            <div className="studio-analytics-chart px-4">
              <Skeleton height="100%" />
            </div>
          </div>
        </div>
  );

  if (contentOnly) return content;
  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((previous) => !previous)} />
      <main className="min-w-0 flex-1">{content}</main>
    </div>
  );
}
