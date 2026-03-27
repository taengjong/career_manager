// frontend/src/components/kanban/KanbanCard.tsx
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  application: Application;
}

export default function KanbanCard({ application }: Props) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: application.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white rounded-lg p-3 shadow-sm border border-gray-100 cursor-grab hover:shadow-md transition-shadow"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      <p className="font-semibold text-gray-900 text-sm">{application.company_name}</p>
      <p className="text-xs text-gray-500 mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <StageBadge label={stageLabel} status={application.status} />
        <p className="text-xs text-gray-400">
          {format(new Date(application.apply_date), "M/d", { locale: ko })}
        </p>
      </div>
    </div>
  );
}
