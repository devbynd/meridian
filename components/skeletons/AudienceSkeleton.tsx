"use client";

import Skeleton from "react-loading-skeleton";

export default function AudienceSkeleton() {
  return (
    <div className="studio-loading" role="status" aria-label="Loading audience">
      <div className="studio-loading-rail" aria-hidden="true" />
      <div aria-hidden="true">
        <div className="studio-loading-topbar">
          <Skeleton width={132} height={32} />
        </div>
        <div className="studio-page studio-analytics-page">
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
      </div>
    </div>
  );
}
