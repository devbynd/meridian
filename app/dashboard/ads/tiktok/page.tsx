"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function TikTokAdsPage() {
  const { status } = useSession();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  return (
    <div className="flex min-h-screen bg-[var(--app-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
      />

      <main
        className={`ml-0 flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "lg:ml-20" : "lg:ml-56"
        }`}
      >
        <div className="p-4 sm:p-6">
          <h1 className="text-lg font-black text-[var(--text-main)]">
            Dashboard / Ads /{" "}
            <span className="font-normal text-[var(--text-muted)]">
              TikTok Ads
            </span>
          </h1>
        </div>
      </main>
    </div>
  );
}
