"use client";

import Skeleton from "react-loading-skeleton";

export default function ConnectionsSkeleton() {
  return (
    <div className="grid gap-4" role="status">
      <span className="sr-only">Loading connections...</span>
      <div aria-hidden="true" className="studio-tile studio-analytics-panel p-4 sm:p-5">
        <Skeleton height={17} width={140} />
        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="rounded-xl bg-sunken/65 p-3 sm:p-4">
              <Skeleton height={12} width={75} />
              <Skeleton className="mt-1.5" height={19} width={105} />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="studio-tile studio-analytics-panel p-4 sm:p-5">
        <Skeleton height={17} width={140} />
        <div className="@container mt-4 divide-y divide-edge border-t border-edge">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-3 @min-[580px]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[580px]:items-center"
            >
              <Skeleton height={36} width={36} borderRadius={7} />
              <div className="min-w-0">
                <Skeleton height={14} width="65%" />
                <Skeleton height={12} width="45%" />
              </div>
              <div className="col-start-2 flex flex-wrap items-center gap-2.5 @min-[580px]:col-start-3 @min-[580px]:grid @min-[580px]:grid-cols-[9rem_8.5rem]">
                <Skeleton height={24} width={78} borderRadius={99} />
                <span className="@min-[580px]:justify-self-end">
                  <Skeleton height={36} width={108} borderRadius={12} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="studio-tile studio-analytics-panel p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Skeleton height={36} width={36} borderRadius={7} />
              <div className="min-w-0 flex-1">
                <Skeleton height={15} width="45%" />
                <Skeleton height={12} width="75%" />
              </div>
            </div>
            <Skeleton className="mt-4" height={40} borderRadius={12} />
            <Skeleton className="mt-4" height={40} width={132} borderRadius={12} />
          </div>
        ))}
      </div>
    </div>
  );
}
