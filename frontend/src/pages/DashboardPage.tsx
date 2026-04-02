// frontend/src/pages/DashboardPage.tsx
import { useEffect, useState } from "react";
import { api } from "../api/applications";
import type { DashboardStats } from "../types";
import StatsCards from "../components/dashboard/StatsCards";
import UpcomingInterviews from "../components/dashboard/UpcomingInterviews";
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
    return <div className="p-6 text-center text-[#7070a0]">불러오는 중...</div>;
  }

  if (!stats) {
    return <div className="p-6 text-center text-[#7070a0]">데이터를 불러오지 못했습니다</div>;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold text-[#f0f0fa] mb-6">대시보드</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <StatsCards stats={stats} />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-6">
          <UpcomingInterviews interviews={stats.upcoming_interviews} />
          <RecentActivity activity={stats.recent_activity} />
        </div>
      </div>
    </div>
  );
}
