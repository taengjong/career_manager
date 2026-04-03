// frontend/src/components/table/ApplicationTable.tsx
import { useNavigate } from "react-router-dom";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
  onEdit: (app: Application) => void;
  statusFilter: ApplicationStatus | "전체";
  onStatusFilter: (s: ApplicationStatus | "전체") => void;
}

export default function ApplicationTable({ applications, onEdit, statusFilter, onStatusFilter }: Props) {
  const navigate = useNavigate();
  const { deleteApplication } = useApplicationStore();

  const handleDelete = async (app: Application) => {
    if (!window.confirm(`"${app.company_name}" 지원 내역을 삭제하시겠습니까?`)) return;
    try {
      await deleteApplication(app.id);
      toast.success("삭제되었습니다");
    } catch {
      toast.error("삭제에 실패했습니다");
    }
  };

  return (
    <div>
      {/* Filter pills */}
      <div className="flex gap-2 mb-4">
        {(["전체", ...APPLICATION_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => onStatusFilter(s)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
              statusFilter === s
                ? "border-[#3b82f6] bg-[rgba(96,165,250,0.10)] text-[#60a5fa] font-medium"
                : "border-[rgba(255,255,255,0.08)] text-[#52525b] hover:border-[rgba(255,255,255,0.15)] hover:text-[#a1a1aa]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-16 text-[#52525b]">
          <p className="text-lg">지원 내역이 없습니다</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[rgba(255,255,255,0.02)]">
              <tr className="border-b border-[rgba(255,255,255,0.06)] text-left text-[#52525b]">
                <th className="pb-3 font-medium">회사명</th>
                <th className="pb-3 font-medium">포지션</th>
                <th className="pb-3 font-medium">현재 단계</th>
                <th className="pb-3 font-medium">상태</th>
                <th className="pb-3 font-medium">지원일</th>
                <th className="pb-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.04)]">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  className="hover:bg-[rgba(255,255,255,0.02)] cursor-pointer transition-colors"
                  onClick={() => navigate(`/applications/${app.id}`)}
                >
                  <td className="py-3 font-medium text-[#f4f4f5]">{app.company_name}</td>
                  <td className="py-3 text-[#52525b]">{app.position}</td>
                  <td className="py-3">
                    <StageBadge label={app.current_stage_name ?? "—"} />
                  </td>
                  <td className="py-3">
                    <StageBadge label={app.status} status={app.status} />
                  </td>
                  <td className="py-3 text-[#52525b]">
                    {format(new Date(app.apply_date), "yyyy.MM.dd", { locale: ko })}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      aria-label={`${app.company_name} 수정`}
                      className="text-[#52525b] hover:text-[#60a5fa] text-xs mr-3 transition-colors"
                      onClick={(e) => { e.stopPropagation(); onEdit(app); }}
                    >
                      수정
                    </button>
                    <button
                      aria-label={`${app.company_name} 삭제`}
                      className="text-[#52525b] hover:text-[#f87171] text-xs transition-colors"
                      onClick={(e) => { e.stopPropagation(); handleDelete(app); }}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
