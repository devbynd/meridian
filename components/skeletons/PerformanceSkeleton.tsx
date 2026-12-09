"use client";

import Skeleton from "react-loading-skeleton";

export default function PerformanceSkeleton() {
  return (
    <div
      className="studio-loading"
      role="status"
      aria-label="Loading performance"
    >
      <div className="studio-loading-rail" aria-hidden="true" />
      <div aria-hidden="true">
        <div className="studio-loading-topbar">
          <Skeleton width={132} height={32} />
        </div>
        <div className="studio-page studio-performance-page">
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
          <div className="studio-performance-trends" data-dense="false">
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
        </div>
      </div>
    </div>
  );
}
