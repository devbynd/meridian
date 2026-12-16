"use client";

import Skeleton from "react-loading-skeleton";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";

export default function PerformanceSkeleton({ contentOnly = false }: { contentOnly?: boolean }) {
  const [collapsed, setCollapsed] = useSidebarCollapse();
  const content = (
        <div role="status" aria-label="Loading performance" className={contentOnly ? "studio-performance-page" : "studio-page studio-performance-page"}>
          {!contentOnly && (<>
          <div className="studio-compact-toolbar">
            <Skeleton width={216} height={34} />
          </div>
          <div className="studio-performance-heading">
            <div>
              <Skeleton width={155} height={29} />
              <Skeleton width={180} height={14} />
            </div>
            <Skeleton width={150} height={34} />
          </div>
          </>)}
          <div className="studio-performance-kpis">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="studio-tile studio-overview-metric studio-performance-metric"
              >
                <Skeleton width={82} height={14} />
                <Skeleton width={68} height={28} />
              </div>
            ))}
          </div>
          <div className="studio-performance-trends">
            {Array.from({ length: 2 }, (_, index) => (
              <div key={index} className="studio-tile studio-performance-trend">
                <header>
                  <Skeleton width={130} height={17} />
                </header>
                <div className="studio-performance-chart px-4">
                  <Skeleton height="100%" />
                </div>
              </div>
            ))}
          </div>
          <div className="studio-performance-content">
            <div className="studio-tile studio-overview-content">
              <Skeleton width={145} height={18} />
              <div className="studio-content-strip" aria-hidden="true">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="aspect-square" borderRadius={15} />
                ))}
              </div>
            </div>
            <div className="studio-tile studio-content-insights">
              <Skeleton width={125} height={18} />
              <Skeleton count={4} height={14} className="mt-4" />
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
