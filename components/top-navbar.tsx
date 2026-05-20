"use client";

export default function TopNavbar() {
  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-red-500 flex items-center justify-center">
          <span className="text-white text-xs font-black">BY</span>
        </div>

        <h1 className="text-lg font-black text-gray-900">
          BYND Analytics
        </h1>
      </div>
    </header>
  );
}