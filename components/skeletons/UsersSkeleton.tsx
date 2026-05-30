"use client";

import Skeleton from "react-loading-skeleton";

export default function UsersSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-56 h-screen bg-white border-r border-gray-100 p-4">
        <Skeleton height={52} width={180} />

        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, i) => (
            <Skeleton key={i} height={20} width={150} />
          ))}
        </div>
      </div>

      {/* Main */}
      <main className="flex-1 p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Skeleton height={30} width={220} />
            <Skeleton height={14} width={280} className="mt-2" />
          </div>

          <Skeleton height={40} width={130} borderRadius={999} />
        </div>

        {/* Search */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mt-6">
          <Skeleton height={44} borderRadius={12} />
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm mt-4 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <Skeleton height={22} width={140} />
              <Skeleton height={14} width={90} className="mt-2" />
            </div>
          </div>

          {/* Header */}
          <div className="grid grid-cols-5 gap-4 px-5 py-4 border-b border-gray-100">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} height={14} />
            ))}
          </div>

          {/* Rows */}
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-5 gap-4 px-5 py-5 border-b border-gray-50 last:border-0 items-center"
            >
              <div className="flex items-center gap-3">
                <Skeleton circle width={38} height={38} />
                <div>
                  <Skeleton height={16} width={120} />
                  <Skeleton height={12} width={90} className="mt-2" />
                </div>
              </div>

              <Skeleton height={20} width={80} />
              <Skeleton height={24} width={70} borderRadius={999} />
              <Skeleton height={20} width={110} />
              <Skeleton height={20} width={90} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}