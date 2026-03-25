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
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-gray-900 mb-4">최근 활동</h3>
      {activity.length === 0 ? (
        <p className="text-sm text-gray-400">최근 활동이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {activity.map((item) => (
            <li
              key={`${item.application_id}-${item.timestamp}`}
              className="flex items-start gap-3 cursor-pointer hover:bg-gray-50 rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm text-gray-700">
                  <span className="font-medium">{item.company_name}</span> — {item.action}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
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
