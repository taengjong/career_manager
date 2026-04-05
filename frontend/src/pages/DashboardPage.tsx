// frontend/src/pages/DashboardPage.tsx
import { useEffect, useState } from "react";
import { api } from "../api/applications";
import type { DashboardStats } from "../types";
import StatsCards from "../components/dashboard/StatsCards";
import UpcomingEvents from "../components/dashboard/UpcomingEvents";
import AwaitingResults from "../components/dashboard/AwaitingResults";
import RecentActivity from "../components/dashboard/RecentActivity";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api.dashboard()
      .then(setStats)
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return <div className="p-6 text-center text-[#52525b]">불러오는 중...</div>;
  }

  if (!stats) {
    return <div className="p-6 text-center text-[#52525b]">데이터를 불러오지 못했습니다</div>;
  }

  return (
    <div className="relative p-6 max-w-5xl mx-auto">
      {/* Ambient glow blobs */}
      <div
        className="absolute top-0 right-16 w-64 h-64 rounded-full bg-[rgba(96,165,250,0.07)] pointer-events-none"
        style={{ filter: "blur(60px)", zIndex: 0 }}
      />
      <div
        className="absolute bottom-0 left-16 w-48 h-48 rounded-full bg-[rgba(52,211,153,0.05)] pointer-events-none"
        style={{ filter: "blur(60px)", zIndex: 0 }}
      />

      <div className="relative z-10">
        <h1 className="text-xl font-bold text-[#f4f4f5] mb-6">Dashboard</h1>

        {/* Row 1: 4 stat cards */}
        <StatsCards stats={stats} />

        {/* Row 2: upcoming events + awaiting results */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          <UpcomingEvents events={stats.upcoming_events} />
          <AwaitingResults results={stats.awaiting_results} />
        </div>

        {/* Row 3: recent activity full-width */}
        <div className="mt-4">
          <RecentActivity activity={stats.recent_activity} />
        </div>
      </div>
    </div>
  );
}
