"use client";

import Skeleton from "react-loading-skeleton";

export default function SyncLogsSkeleton() {
  return (
    <div className="min-h-screen bg-canvas flex">
      <div className="hidden min-[1201px]:block w-[70px] h-screen bg-tile border-r border-edge p-4">
        <Skeleton height={52} width={180} />
        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} height={20} width={34} />
          ))}
        </div>
      </div>

      <main className="flex-1 p-6">
        <Skeleton height={28} width={230} />
        <Skeleton height={14} width={360} className="mt-3" />

        <div className="bg-tile rounded-xl border border-edge shadow-sm mt-8 overflow-hidden">
          <div className="px-6 py-5 border-b border-edge flex items-center justify-between">
            <Skeleton height={24} width={190} />
            <Skeleton height={14} width={60} />
          </div>

          <div className="grid grid-cols-6 gap-4 px-6 py-4 border-b border-edge">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} height={14} />
            ))}
          </div>

          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-6 gap-4 px-6 py-5 border-b border-edge last:border-0"
            >
              <Skeleton height={18} width={120} />
              <Skeleton height={18} width={80} />
              <Skeleton height={18} width={110} />
              <Skeleton height={24} width={76} borderRadius={999} />
              <Skeleton height={38} />
              <Skeleton height={18} width={130} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}