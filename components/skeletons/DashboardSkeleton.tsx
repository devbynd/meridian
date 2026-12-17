"use client";

import Skeleton from "react-loading-skeleton";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";

export default function DashboardSkeleton({ contentOnly = false, showAudience = false }: { contentOnly?: boolean; showAudience?: boolean }) {
  const [collapsed, setCollapsed] = useSidebarCollapse();
  const content = (
        <div role="status" aria-label="Loading dashboard" className={contentOnly ? "" : "studio-page"}>
          {!contentOnly && (<>
            <Skeleton height={35} width={160} />
            <div className="mt-5"><Skeleton height={35} width={230} /></div>
          </>)}
          <div className="mt-4 studio-overview-grid studio-social-overview-grid">
            <div className="studio-tile studio-overview-hero p-5">
              <Skeleton width={120} />
              <Skeleton className="mt-3" height={44} width={150} />
              <Skeleton className="mt-4" height={218} />
            </div>
            <div className="studio-overview-kpis">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="studio-tile p-4">
                  <Skeleton height={30} width={30} />
                  <Skeleton className="mt-4" height={28} />
                  <Skeleton className="mt-2" />
                </div>
              ))}
            </div>
            <div className={`studio-acquisition-row ${showAudience ? "" : "studio-facebook-row"}`}>
              {Array.from({ length: 2 }, (_, index) => (
                <div key={index} className="studio-tile p-5">
                  <Skeleton width={120} />
                  <Skeleton className="mt-4" count={4} />
                </div>
              ))}
              {showAudience && <div className="studio-tile studio-overview-brief">
                <Skeleton width={120} />
                <Skeleton className="mt-4" count={3} />
                <Skeleton className="mt-5" height={40} />
              </div>}
            </div>
            <div className="studio-social-details">
              <div className="studio-tile studio-overview-content">
                <Skeleton width={120} />
                <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={index} className="aspect-square" borderRadius={15} />
                  ))}
                </div>
              </div>
              {showAudience && <div className="studio-tile studio-overview-audience">
                <Skeleton width={120} />
                <Skeleton circle height={170} width={170} />
              </div>}
              {!showAudience && <div className="studio-tile studio-overview-brief">
                <Skeleton width={120} />
                <Skeleton className="mt-4" count={3} />
                <Skeleton className="mt-5" height={40} />
              </div>}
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
