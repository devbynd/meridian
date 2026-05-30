"use client";

import Skeleton from "react-loading-skeleton";

export default function ClientsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <div className="w-56 h-screen bg-white border-r border-gray-100 p-4">
        <Skeleton height={40} width={140} />
        <div className="mt-10 space-y-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} height={18} width={160} />
          ))}
        </div>
      </div>

      <div className="flex-1 p-6">
        <Skeleton height={32} width={220} />
        <Skeleton height={44} className="mt-6" />

        <div className="bg-white rounded-xl border border-gray-100 mt-4 p-5">
          <Skeleton height={24} width={160} />

          <div className="mt-6 space-y-4">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} height={44} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}