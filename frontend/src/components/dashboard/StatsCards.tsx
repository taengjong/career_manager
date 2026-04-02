// frontend/src/components/dashboard/StatsCards.tsx
import type { DashboardStats } from "../../types";
import { APPLICATION_STATUSES, STATUS_COLORS } from "../../types";

interface Props {
  stats: DashboardStats;
}

export default function StatsCards({ stats }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-[#13131f] rounded-xl border border-[#1e1e2e] p-5">
        <p className="text-sm text-[#8888aa]">전체 지원</p>
        <p className="text-3xl font-bold text-[#f0f0fa] mt-1">{stats.total}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {APPLICATION_STATUSES.map((status) => (
          <div key={status} className="bg-[#13131f] rounded-xl border border-[#1e1e2e] p-3">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[status]}`}>
              {status}
            </span>
            <p className="text-xl font-semibold text-[#f0f0fa] mt-2">
              {stats.by_status[status] ?? 0}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
