"use client";

import Sidebar from "@/components/sidebar";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, BarChart, Bar
} from "recharts";

export default function PerformancePage() {
  const { status } = useSession();
  const router = useRouter();
  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/meta/metrics")
        .then((res) => res.json())
        .then((data) => {
          setChartData(data.metrics || []);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [status]);

  if (status === "loading" || loading) {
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
            Dashboard / <span className="text-gray-400 font-normal">Performance</span>
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Track your page performance over time</p>
        </div>

        {/* Fan Count Chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Fan Count Over Time</h3>
          <p className="text-xs text-gray-400 mb-4">Daily fan count from database</p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="fan_count" stroke="#ef4444" strokeWidth={2} dot={true} name="Fan Count" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet — go to Overview and click Sync Now</p>
            </div>
          )}
        </div>

        {/* Followers Chart */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-6">
          <h3 className="text-sm font-black text-gray-900 mb-1">Followers Over Time</h3>
          <p className="text-xs text-gray-400 mb-4">Daily followers count from database</p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="followers_count" fill="#6B2D8B" name="Followers" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-400">No data yet — go to Overview and click Sync Now</p>
            </div>
          )}
        </div>

        {}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-black text-gray-900 mb-1">Impressions & Reach</h3>
          <p className="text-xs text-gray-400 mb-4">Available once full page access is granted</p>
          <div className="h-48 flex items-center justify-center bg-gray-50 rounded-lg border-2 border-dashed border-gray-200">
            <div className="text-center">
              <p className="text-xs font-semibold text-gray-400">🔒 Requires Page Access</p>
              <p className="text-xs text-gray-300 mt-1">Impressions, reach, and engagement data</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}