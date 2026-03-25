// frontend/src/components/kanban/KanbanCard.tsx
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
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
      <p className="text-xs text-gray-400 mt-2">
        {format(new Date(application.apply_date), "M/d", { locale: ko })}
      </p>
    </div>
  );
}
