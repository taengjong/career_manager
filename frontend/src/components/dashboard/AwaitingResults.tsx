// frontend/src/components/dashboard/AwaitingResults.tsx
import { useNavigate } from "react-router-dom";
import type { DashboardStats } from "../../types";

interface Props {
  results: DashboardStats["awaiting_results"];
}

function getStageLabel(stageName: string): string {
  if (stageName.includes("면접")) return `${stageName} 완료 후 대기중`;
  if (stageName.includes("과제")) return "과제 제출 후 대기중";
  return `${stageName} 후 대기중`;
}

export default function AwaitingResults({ results }: Props) {
  const navigate = useNavigate();
  const dotColour = "#60a5fa";
  return (
    <div className="bg-[rgba(255,255,255,0.03)] rounded-xl border border-[rgba(255,255,255,0.08)] p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-[#52525b] mb-4">
        Awaiting Results
      </h3>
      {results.length === 0 ? (
        <p className="text-sm text-[#52525b]">결과를 기다리는 전형이 없습니다</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {results.map((item) => (
            <li
              key={item.application_id}
              className="flex items-center gap-3 cursor-pointer hover:bg-[rgba(255,255,255,0.03)] rounded-lg p-2 -mx-2 transition-colors"
              onClick={() => navigate(`/applications/${item.application_id}`)}
            >
              <div
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: dotColour, boxShadow: `0 0 6px ${dotColour}` }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#f4f4f5] truncate">{item.company_name}</p>
                <p className="text-xs text-[#71717a]">{getStageLabel(item.stage_name)}</p>
              </div>
              <span className="text-xs font-semibold text-[#a1a1aa] shrink-0">+{item.days_elapsed}일</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
