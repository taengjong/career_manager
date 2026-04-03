// frontend/src/components/dashboard/StatsCards.tsx
import type { DashboardStats } from "../../types";

interface Props {
  stats: DashboardStats;
}

const STAT_STYLES = {
  total:  { bg: "bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.08)]",     label: "text-[#52525b]",  value: "text-[#f4f4f5]"  },
  진행중: { bg: "bg-[rgba(96,165,250,0.07)] border-[rgba(96,165,250,0.18)]",        label: "text-[#60a5fa]",  value: "text-[#60a5fa]"  },
  합격:   { bg: "bg-[rgba(52,211,153,0.06)] border-[rgba(52,211,153,0.15)]",        label: "text-[#34d399]",  value: "text-[#34d399]"  },
  탈락:   { bg: "bg-[rgba(248,113,113,0.05)] border-[rgba(248,113,113,0.12)]",      label: "text-[#f87171]",  value: "text-[#f87171]"  },
};

export default function StatsCards({ stats }: Props) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className={`rounded-xl border p-5 ${STAT_STYLES.total.bg}`}>
        <p className={`text-xs uppercase tracking-widest font-semibold ${STAT_STYLES.total.label}`}>전체</p>
        <p className={`text-3xl font-bold mt-1 ${STAT_STYLES.total.value}`}>{stats.total}</p>
      </div>
      {(["진행중", "합격", "탈락"] as const).map((status) => (
        <div key={status} className={`rounded-xl border p-5 ${STAT_STYLES[status].bg}`}>
          <p className={`text-xs uppercase tracking-widest font-semibold ${STAT_STYLES[status].label}`}>{status}</p>
          <p className={`text-3xl font-bold mt-1 ${STAT_STYLES[status].value}`}>{stats.by_status[status] ?? 0}</p>
        </div>
      ))}
    </div>
  );
}
