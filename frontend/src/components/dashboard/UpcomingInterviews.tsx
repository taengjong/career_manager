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
    <div className="bg-[rgba(255,255,255,0.03)] rounded-xl border border-[rgba(255,255,255,0.08)] p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#52525b] mb-4">Upcoming Interviews</h3>
      {interviews.length === 0 ? (
        <p className="text-sm text-[#3f3f46]">예정된 면접이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {interviews.map((item) => (
            <li
              key={item.application_id}
              className="flex items-center justify-between cursor-pointer hover:bg-[rgba(255,255,255,0.03)] rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <div>
                <p className="text-sm font-medium text-[#f4f4f5]">{item.company_name}</p>
                <p className="text-xs text-[#52525b]">{item.position}</p>
              </div>
              <span className="text-xs text-[#60a5fa] font-semibold">
                {format(new Date(item.interview_date), "M/d (EEE)", { locale: ko })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
