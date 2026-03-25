// frontend/src/components/dashboard/StatsCards.tsx
import type { DashboardStats, Stage } from "../../types";
import { STAGES, STAGE_COLORS } from "../../types";

interface Props {
  stats: DashboardStats;
}

export default function StatsCards({ stats }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <p className="text-sm text-gray-500">전체 지원</p>
        <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {STAGES.map((stage) => (
          <div key={stage} className="bg-white rounded-xl border border-gray-200 p-3">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STAGE_COLORS[stage as Stage]}`}>
              {stage}
            </span>
            <p className="text-xl font-semibold text-gray-900 mt-2">
              {stats.by_stage[stage] ?? 0}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
