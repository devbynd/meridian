"use client";

import Skeleton from "react-loading-skeleton";

export default function SyncLogsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <div className="w-56 h-screen bg-white border-r border-gray-100 p-4">
        <Skeleton height={52} width={180} />
        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} height={20} width={150} />
          ))}
        </div>
      </div>

      <main className="flex-1 p-6">
        <Skeleton height={28} width={230} />
        <Skeleton height={14} width={360} className="mt-3" />

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm mt-8 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
            <Skeleton height={24} width={190} />
            <Skeleton height={14} width={60} />
          </div>

          <div className="grid grid-cols-6 gap-4 px-6 py-4 border-b border-gray-100">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} height={14} />
            ))}
          </div>

          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-6 gap-4 px-6 py-5 border-b border-gray-50 last:border-0"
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