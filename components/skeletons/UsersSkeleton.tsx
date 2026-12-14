"use client";

import Skeleton from "react-loading-skeleton";
import Sidebar, { useSidebarCollapse } from "@/components/sidebar";

export default function UsersSkeleton() {
  const [collapsed, setCollapsed] = useSidebarCollapse();

  return (
    <div className="flex min-h-screen min-w-0 bg-canvas">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((previous) => !previous)} />

      <main className="min-w-0 flex-1"><div className="studio-page">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Skeleton height={24} width={190} />
            <Skeleton className="mt-2" height={14} width={270} />
          </div>
          <Skeleton height={36} width={110} borderRadius={999} />
        </div>

        <div className="mt-6 rounded-2xl border border-edge bg-tile p-5 shadow-sm">
          <Skeleton height={18} width={34} />
          <Skeleton className="mt-5" height={40} borderRadius={10} />
          <div className="mt-5 rounded-xl border border-edge p-4">
            <Skeleton height={16} width={110} />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => <Skeleton key={i} height={38} borderRadius={8} />)}
            </div>
          </div>
          <Skeleton className="mt-5 ml-auto" height={34} width={120} borderRadius={999} />
        </div>

        <div className="mt-4 rounded-xl border border-edge bg-tile p-4 shadow-sm sm:p-5">
          <Skeleton height={18} width={120} />
          <div className="mt-5 space-y-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="grid grid-cols-1 gap-2 border-b border-edge pb-4 sm:grid-cols-5 sm:items-center sm:gap-4">
              <Skeleton height={16} width={130} />
              <Skeleton height={13} width={170} />
              <Skeleton height={22} width={65} borderRadius={999} />
              <Skeleton height={13} width={110} />
              <Skeleton height={13} width={80} />
            </div>
          ))}
          </div>
        </div>
        </div>
      </main>
    </div>
  );
}
