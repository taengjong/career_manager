// frontend/src/components/table/ApplicationTable.tsx
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  applications: Application[];
  onEdit: (app: Application) => void;
}

export default function ApplicationTable({ applications, onEdit }: Props) {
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

  if (applications.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg">지원 내역이 없습니다</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="pb-3 font-medium">회사명</th>
            <th className="pb-3 font-medium">포지션</th>
            <th className="pb-3 font-medium">단계</th>
            <th className="pb-3 font-medium">지원일</th>
            <th className="pb-3 font-medium"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {applications.map((app) => (
            <tr
              key={app.id}
              className="hover:bg-gray-50 cursor-pointer transition-colors"
              onClick={() => navigate(`/applications/${app.id}`)}
            >
              <td className="py-3 font-medium text-gray-900">{app.company_name}</td>
              <td className="py-3 text-gray-600">{app.position}</td>
              <td className="py-3">
                <StageBadge stage={app.current_stage} />
              </td>
              <td className="py-3 text-gray-500">
                {format(new Date(app.apply_date), "yyyy.MM.dd", { locale: ko })}
              </td>
              <td className="py-3 text-right">
                <button
                  aria-label={`${app.company_name} 수정`}
                  className="text-gray-400 hover:text-indigo-600 text-xs mr-3 transition-colors"
                  onClick={(e) => { e.stopPropagation(); onEdit(app); }}
                >
                  수정
                </button>
                <button
                  aria-label={`${app.company_name} 삭제`}
                  className="text-gray-400 hover:text-red-500 text-xs transition-colors"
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
  );
}
