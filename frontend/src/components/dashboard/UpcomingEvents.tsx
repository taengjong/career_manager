// frontend/src/components/dashboard/UpcomingEvents.tsx
import { useNavigate } from "react-router-dom";
import type { DashboardStats } from "../../types";

interface Props {
  events: DashboardStats["upcoming_events"];
}

const TYPE_BADGE: Record<"deadline" | "interview", string> = {
  deadline: "bg-[rgba(248,113,113,0.12)] text-[#f87171]",
  interview: "bg-[rgba(96,165,250,0.15)] text-[#60a5fa]",
};

const TYPE_LABEL: Record<"deadline" | "interview", string> = {
  deadline: "마감",
  interview: "면접",
};

export default function UpcomingEvents({ events }: Props) {
  const navigate = useNavigate();
  return (
    <div className="bg-[rgba(255,255,255,0.03)] rounded-xl border border-[rgba(255,255,255,0.08)] p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#52525b] mb-4">
        Upcoming Events
      </h3>
      {events.length === 0 ? (
        <p className="text-sm text-[#52525b]">예정된 일정이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {events.map((item) => (
            <li
              key={`${item.type}-${item.application_id}`}
              className="flex items-center gap-3 cursor-pointer hover:bg-[rgba(255,255,255,0.03)] rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <span className="text-xs font-bold text-[#60a5fa] w-10 shrink-0">
                {item.days_until === 0 ? "오늘" : `D-${item.days_until}`}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[#f4f4f5] truncate">
                  <span className="font-medium">{item.company_name}</span>
                  <span className="text-[#a1a1aa]"> — {item.stage_name}</span>
                </p>
              </div>
              <span className={`text-xs px-1.5 py-0.5 rounded shrink-0 ${TYPE_BADGE[item.type]}`}>
                {TYPE_LABEL[item.type]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
