"use client";

import Skeleton from "react-loading-skeleton";

export default function ConnectionsSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--app-bg)] lg:flex">
      <div className="hidden w-56 shrink-0 border-r border-[var(--border-soft)] bg-[var(--card-bg)] p-4 min-[1201px]:block">
        <Skeleton height={42} width={150} />
        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, i) => <Skeleton key={i} height={18} width={150} />)}
        </div>
      </div>

      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <Skeleton height={24} width={230} />
        <Skeleton className="mt-2" height={14} width={360} />

        <div className="mt-6 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <Skeleton height={18} width={110} />
            <Skeleton height={34} width={120} borderRadius={999} />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-lg bg-[var(--app-bg)] p-3">
                <Skeleton circle height={10} width={10} />
                <div className="min-w-0 flex-1">
                  <Skeleton height={13} width={65} />
                  <Skeleton className="mt-2" height={11} width={95} />
                </div>
              </div>
          ))}
          </div>

        </div>

        {[...Array(4)].map((_, section) => (
          <div key={section} className="mt-6 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
            <Skeleton height={18} width={150} />
            <Skeleton className="mt-2" height={12} width={310} />
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {[...Array(2)].map((__, field) => <Skeleton key={field} height={40} borderRadius={8} />)}
            </div>
            <Skeleton className="mt-4" height={34} width={145} borderRadius={999} />
          </div>
        ))}
      </main>
    </div>
  );
}
