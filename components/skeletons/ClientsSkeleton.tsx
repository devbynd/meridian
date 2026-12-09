"use client";

import Skeleton from "react-loading-skeleton";

export default function ClientsSkeleton() {
  return (
    <div className="studio-loading" role="status" aria-label="Loading clients">
      <div className="studio-loading-rail" aria-hidden="true" />
      <div>
        <div className="studio-loading-topbar" aria-hidden="true">
          <Skeleton width={132} height={32} />
        </div>
        <div className="studio-page">
          <Skeleton height={35} width={160} />
          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(235px,1fr)_minmax(0,2.15fr)]">
            <div className="studio-tile space-y-3 p-5">
              <Skeleton height={40} />
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} height={37} />
              ))}
            </div>
            <div className="space-y-4">
              <div className="studio-tile p-5">
                <Skeleton width={150} height={32} />
              </div>
              <div className="studio-tile space-y-3 p-5">
                <Skeleton width={130} />
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} height={37} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
