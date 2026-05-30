"use client";

import Skeleton from "react-loading-skeleton";

export default function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Sidebar */}
        <div className="w-56 h-screen bg-white border-r border-gray-100 p-4">
          <Skeleton height={40} width={140} />

          <div className="mt-10 space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} height={18} width={160} />
            ))}
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-6">
          <Skeleton height={32} width={220} />

          {/* KPI Cards */}
          <div className="grid grid-cols-4 gap-4 mt-6">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-gray-100 p-5"
              >
                <Skeleton height={14} width={80} />
                <Skeleton height={30} width={120} className="mt-3" />
                <Skeleton height={12} width={90} className="mt-2" />
              </div>
            ))}
          </div>

          {/* Chart */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 mt-6">
            <Skeleton height={300} />
          </div>
        </div>
      </div>
    </div>
  );
}