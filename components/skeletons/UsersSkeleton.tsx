"use client";

import Skeleton from "react-loading-skeleton";

export default function UsersSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--app-bg)] lg:flex">
      <div className="hidden w-56 shrink-0 border-r border-[var(--border-soft)] bg-[var(--card-bg)] p-4 min-[1201px]:block">
        <Skeleton height={42} width={150} />
        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, i) => <Skeleton key={i} height={18} width={150} />)}
        </div>
      </div>

      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Skeleton height={24} width={190} />
            <Skeleton className="mt-2" height={14} width={270} />
          </div>
          <Skeleton height={36} width={110} borderRadius={999} />
        </div>

        <div className="mt-6 rounded-2xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-5 shadow-sm">
          <Skeleton height={18} width={140} />
          <Skeleton className="mt-5" height={40} borderRadius={10} />
          <div className="mt-5 rounded-xl border border-[var(--border-soft)] p-4">
            <Skeleton height={16} width={110} />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => <Skeleton key={i} height={38} borderRadius={8} />)}
            </div>
          </div>
          <Skeleton className="mt-5 ml-auto" height={34} width={120} borderRadius={999} />
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
          <Skeleton height={18} width={120} />
          <div className="mt-5 space-y-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 border-b border-[var(--border-soft)] pb-4 sm:grid-cols-5 sm:items-center sm:gap-4">
              <Skeleton height={16} width={130} />
              <Skeleton height={13} width={170} />
              <Skeleton height={22} width={65} borderRadius={999} />
              <Skeleton height={13} width={110} />
              <Skeleton height={13} width={80} />
            </div>
          ))}
          </div>
        </div>
      </main>
    </div>
  );
}
