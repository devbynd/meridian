"use client";

import Skeleton from "react-loading-skeleton";

export default function DashboardSkeleton() {
  return (
    <div className="studio-loading" role="status" aria-label="Loading dashboard">
      <div className="studio-loading-rail" aria-hidden="true" />
      <div>
        <div className="studio-loading-topbar" aria-hidden="true">
          <Skeleton width={132} height={32} />
        </div>
        <div className="studio-page">
          <Skeleton height={35} width={160} />
          <div className="mt-5">
            <Skeleton height={35} width={230} />
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-12">
            <div className="studio-tile min-w-0 p-5 xl:col-span-8">
              <Skeleton width={120} />
              <Skeleton className="mt-3" height={44} width={150} />
              <Skeleton className="mt-4" height={218} />
            </div>
            <div className="grid grid-cols-2 gap-3 xl:col-span-4">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="studio-tile p-4">
                  <Skeleton height={30} width={30} />
                  <Skeleton className="mt-4" height={28} />
                  <Skeleton className="mt-2" />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="studio-tile p-5">
                <Skeleton width={120} />
                <Skeleton className="mt-3" height={80} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
