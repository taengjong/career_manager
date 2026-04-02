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
      {/* Filter */}
      <div className="flex gap-2 mb-4">
        {(["전체", ...APPLICATION_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => onStatusFilter(s)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
              statusFilter === s
                ? "border-[#4f46e5] bg-[rgba(79,70,229,0.15)] text-[#818cf8] font-medium"
                : "border-[#33334a] text-[#7070a0] hover:border-[#5a5a80]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-16 text-[#7070a0]">
          <p className="text-lg">지원 내역이 없습니다</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#11111c]">
              <tr className="border-b border-[#1e1e2e] text-left text-[#8888aa]">
                <th className="pb-3 font-medium">회사명</th>
                <th className="pb-3 font-medium">포지션</th>
                <th className="pb-3 font-medium">현재 단계</th>
                <th className="pb-3 font-medium">상태</th>
                <th className="pb-3 font-medium">지원일</th>
                <th className="pb-3 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e2e]">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  className="hover:bg-[#1a1a28] cursor-pointer transition-colors"
                  onClick={() => navigate(`/applications/${app.id}`)}
                >
                  <td className="py-3 font-medium text-[#f0f0fa]">{app.company_name}</td>
                  <td className="py-3 text-[#7070a0]">{app.position}</td>
                  <td className="py-3">
                    <StageBadge label={app.current_stage_name ?? "—"} />
                  </td>
                  <td className="py-3">
                    <StageBadge label={app.status} status={app.status} />
                  </td>
                  <td className="py-3 text-[#7070a0]">
                    {format(new Date(app.apply_date), "yyyy.MM.dd", { locale: ko })}
                  </td>
                  <td className="py-3 text-right">
                    <button
                      aria-label={`${app.company_name} 수정`}
                      className="text-[#5a5a80] hover:text-[#818cf8] text-xs mr-3 transition-colors"
                      onClick={(e) => { e.stopPropagation(); onEdit(app); }}
                    >
                      수정
                    </button>
                    <button
                      aria-label={`${app.company_name} 삭제`}
                      className="text-[#5a5a80] hover:text-[#ff5c5c] text-xs transition-colors"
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
