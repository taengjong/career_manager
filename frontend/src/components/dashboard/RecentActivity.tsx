// frontend/src/components/dashboard/RecentActivity.tsx
import { useNavigate } from "react-router-dom";
import type { DashboardStats } from "../../types";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  activity: DashboardStats["recent_activity"];
}

export default function RecentActivity({ activity }: Props) {
  const navigate = useNavigate();
  return (
    <div className="bg-[#13131f] rounded-xl border border-[#1e1e2e] p-5">
      <h3 className="font-semibold text-[#f0f0fa] mb-4">최근 활동</h3>
      {activity.length === 0 ? (
        <p className="text-sm text-[#5a5a80]">최근 활동이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {activity.map((item) => (
            <li
              key={`${item.application_id}-${item.timestamp}`}
              className="flex items-start gap-3 cursor-pointer hover:bg-[#1a1a28] rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-[#818cf8] mt-1.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm text-[#f0f0fa]">
                  <span className="font-medium">{item.company_name}</span>
                  <span className="text-[#9090b8]"> — {item.action}</span>
                </p>
                <p className="text-xs text-[#5a5a80] mt-0.5">
                  {format(new Date(item.timestamp), "M/d HH:mm", { locale: ko })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
