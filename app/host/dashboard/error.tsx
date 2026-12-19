"use client";

import Link from "next/link";

// A page that fails to render keeps the dashboard around it, with a way on,
// instead of the browser-style "This page couldn't load".
export default function HostDashboardError({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <h2 className="font-heading text-[26px] font-extrabold text-[#333134]">Something went wrong</h2>
      <p className="max-w-[360px] text-[14.5px] leading-[1.6] text-[#6F6B72]">This page didn&apos;t load. Try again, or go back to your home page.</p>
      <div className="mt-2 flex gap-3">
        <button type="button" onClick={() => retry()} className="h-10 cursor-pointer rounded-full bg-[#F5032D] px-5 text-sm font-medium text-white">
          Try again
        </button>
        <Link href="/host/dashboard" className="flex h-10 items-center rounded-full px-5 text-sm font-medium text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7]">
          Home
        </Link>
      </div>
    </div>
  );
}
