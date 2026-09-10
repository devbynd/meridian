"use client";

import Skeleton from "react-loading-skeleton";

type AdsSkeletonProps = {
  platform: "Meta Ads" | "Google Ads" | "TikTok Ads";
};

export default function AdsSkeleton({ platform }: AdsSkeletonProps) {
  const isTikTok = platform === "TikTok Ads";
  const isGoogle = platform === "Google Ads";

  return (
    <div className="min-h-screen bg-[var(--app-bg)] lg:flex">
      <div className="hidden w-56 shrink-0 border-r border-[var(--border-soft)] bg-[var(--card-bg)] p-4 min-[1201px]:block">
        <Skeleton height={42} width={150} />
        <div className="mt-10 space-y-5">
          {[...Array(7)].map((_, index) => (
            <Skeleton key={index} height={18} width={150} />
          ))}
        </div>
      </div>

      <main className="min-w-0 flex-1 p-4 sm:p-6">
        <header className="mb-6 flex flex-col gap-4 min-[1201px]:flex-row min-[1201px]:items-start min-[1201px]:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <Skeleton className="shrink-0" height={40} width={40} borderRadius={8} />
            <div className="min-w-0">
              <Skeleton height={24} width={isTikTok ? 250 : 235} />
              <Skeleton className="mt-2" height={14} width={isTikTok ? 330 : 300} />
            </div>
          </div>
          <div className="flex w-full flex-col items-start gap-2 min-[1201px]:w-auto min-[1201px]:items-end">
            <Skeleton height={14} width={190} />
            <Skeleton height={34} width={112} borderRadius={999} />
          </div>
        </header>

        <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <Skeleton height={16} width={170} />
              <Skeleton className="mt-2" height={12} width={130} />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex gap-1 rounded-lg bg-[var(--app-bg)] p-1">
                {[...Array(3)].map((_, index) => (
                  <Skeleton key={index} height={26} width={46} borderRadius={6} />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[...Array(3)].map((_, index) => (
                  <Skeleton key={index} height={40} width={92} borderRadius={8} />
                ))}
              </div>
            </div>
          </div>
        </section>

        {isTikTok ? (
          <section className="mb-4 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm">
            <Skeleton height={16} width={120} />
            <Skeleton className="mt-3" height={40} borderRadius={8} />
          </section>
        ) : null}

        <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {[...Array(isGoogle ? 6 : 4)].map((_, index) => (
            <div key={index} className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm">
              <Skeleton height={12} width={90} />
              <Skeleton className="mt-2" height={24} width={110} />
              <Skeleton className="mt-2" height={11} width={120} />
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <Skeleton height={18} width={145} />
              <Skeleton className="mt-2" height={12} width={260} />
            </div>
            <Skeleton height={14} width={80} />
          </div>
          <div className="space-y-3 sm:hidden">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="rounded-lg border border-[var(--border-soft)] p-4">
                <Skeleton height={16} width={220} />
                <Skeleton className="mt-2" height={11} width={130} />
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Skeleton height={12} width={80} />
                  <Skeleton height={12} width={80} />
                </div>
              </div>
            ))}
          </div>
          <div className="hidden space-y-4 sm:block">
            <div className="grid grid-cols-5 gap-4 border-b border-[var(--border-soft)] pb-3">
              {[...Array(5)].map((_, index) => <Skeleton key={index} height={12} />)}
            </div>
            {[...Array(6)].map((_, index) => (
              <div key={index} className="grid grid-cols-5 gap-4 border-b border-[var(--border-soft)] pb-4">
                {[...Array(5)].map((__, cell) => <Skeleton key={cell} height={16} width={cell === 0 ? 180 : 90} />)}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
