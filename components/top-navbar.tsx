"use client";

export default function TopNavbar() {
  return (
    <header className="h-16 bg-tile border-b border-edge flex items-center px-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-coral-gradient flex items-center justify-center">
          <span className="text-on-coral text-xs font-black">BY</span>
        </div>

        <h1 className="text-lg font-black text-ink">
          BYND Analytics
        </h1>
      </div>
    </header>
  );
}
