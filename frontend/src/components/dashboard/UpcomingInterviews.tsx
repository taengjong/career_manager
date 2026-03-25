// frontend/src/components/dashboard/UpcomingInterviews.tsx
import { useNavigate } from "react-router-dom";
import type { DashboardStats } from "../../types";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  interviews: DashboardStats["upcoming_interviews"];
}

export default function UpcomingInterviews({ interviews }: Props) {
  const navigate = useNavigate();
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-gray-900 mb-4">임박 면접</h3>
      {interviews.length === 0 ? (
        <p className="text-sm text-gray-400">예정된 면접이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {interviews.map((item) => (
            <li
              key={item.application_id}
              className="flex items-center justify-between cursor-pointer hover:bg-gray-50 rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{item.company_name}</p>
                <p className="text-xs text-gray-500">{item.position}</p>
              </div>
              <span className="text-xs text-amber-600 font-medium">
                {format(new Date(item.interview_date), "M/d (EEE)", { locale: ko })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
