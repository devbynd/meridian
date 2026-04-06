"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AudiencePage() {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="text-3xl font-black text-gray-900 mb-2">BYND</div>
          <div className="text-gray-400 text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="ml-56 flex-1 p-6">
        <div className="mb-6">
          <h1 className="text-lg font-black text-gray-900">
            Dashboard / <span className="text-gray-400 font-normal">Audience</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Audience demographics and breakdown</p>
        </div>

        {/* Age & Gender */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">Age & Gender Breakdown</h3>
            <p className="text-xs text-gray-400 mb-4">Distribution of your page audience</p>
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
              <div className="text-center">
                <p className="text-xs font-semibold text-gray-400">🔒 Requires Page Access</p>
                <p className="text-xs text-gray-300 mt-1">Age and gender data will appear here</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="text-sm font-black text-gray-900 mb-1">Top Cities</h3>
            <p className="text-xs text-gray-400 mb-4">Where your audience is located</p>
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
              <div className="text-center">
                <p className="text-xs font-semibold text-gray-400">🔒 Requires Page Access</p>
                <p className="text-xs text-gray-300 mt-1">Top cities data will appear here</p>
              </div>
            </div>
          </div>
        </div>

        {/* Followers Growth */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Follower Growth</h3>
          <p className="text-xs text-gray-400 mb-4">New followers and unfollows over time</p>
          <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
            <div className="text-center">
              <p className="text-xs font-semibold text-gray-400">🔒 Requires Page Access</p>
              <p className="text-xs text-gray-300 mt-1">Follower growth data will appear here</p>
            </div>
          </div>
        </div>

        {/* Instagram Audience */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-black text-gray-900 mb-1">Instagram Audience</h3>
          <p className="text-xs text-gray-400 mb-4">Instagram account demographics</p>
          <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
            <div className="text-center">
              <p className="text-xs font-semibold text-gray-400">🔒 Requires Instagram Access</p>
              <p className="text-xs text-gray-300 mt-1">Instagram audience data will appear here</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}