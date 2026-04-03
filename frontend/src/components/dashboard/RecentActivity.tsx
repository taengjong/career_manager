// frontend/src/components/dashboard/RecentActivity.tsx
import { useNavigate } from "react-router-dom";
import type { DashboardStats } from "../../types";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  activity: DashboardStats["recent_activity"];
}

function getDotColour(action: string): string {
  if (action.includes("합격")) return "#34d399";
  if (action.includes("탈락")) return "#f87171";
  return "#60a5fa";
}

export default function RecentActivity({ activity }: Props) {
  const navigate = useNavigate();
  return (
    <div className="bg-[rgba(255,255,255,0.03)] rounded-xl border border-[rgba(255,255,255,0.08)] p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#52525b] mb-4">Recent Activity</h3>
      {activity.length === 0 ? (
        <p className="text-sm text-[#3f3f46]">최근 활동이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {activity.map((item) => {
            const colour = getDotColour(item.action);
            return (
              <li
                key={`${item.application_id}-${item.timestamp}`}
                className="flex items-start gap-3 cursor-pointer hover:bg-[rgba(255,255,255,0.03)] rounded-lg p-2 -mx-2 transition-colors"
                onClick={() => navigate(`/applications/${item.application_id}`)}
              >
                <div
                  className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                  style={{ background: colour, boxShadow: `0 0 6px ${colour}` }}
                />
                <div className="min-w-0">
                  <p className="text-sm text-[#f4f4f5]">
                    <span className="font-medium">{item.company_name}</span>
                    <span className="text-[#a1a1aa]"> — {item.action}</span>
                  </p>
                  <p className="text-xs text-[#3f3f46] mt-0.5">
                    {format(new Date(item.timestamp), "M/d HH:mm", { locale: ko })}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
