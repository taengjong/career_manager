// frontend/src/components/kanban/KanbanColumn.tsx
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import KanbanCard from "./KanbanCard";

const COLUMN_STYLES: Record<ApplicationStatus, { header: string; bg: string }> = {
  진행중: { header: "text-blue-700", bg: "bg-blue-50" },
  합격: { header: "text-green-700", bg: "bg-green-50" },
  탈락: { header: "text-red-700", bg: "bg-red-50" },
};

interface Props {
  status: ApplicationStatus;
  applications: Application[];
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}

export default function KanbanColumn({ status, applications, onEdit, onDelete }: Props) {
  const { setNodeRef } = useDroppable({ id: status });
  const { header, bg } = COLUMN_STYLES[status];

  return (
    <div className={`flex flex-col gap-2 min-w-[200px] w-64 rounded-xl p-3 ${bg}`}>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm font-semibold ${header}`}>{status}</span>
        <span className="text-xs text-gray-400">{applications.length}</span>
      </div>
      <SortableContext items={applications.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex flex-col gap-2 min-h-[60px]">
          {applications.map((app) => (
            <KanbanCard
              key={app.id}
              application={app}
              onEdit={() => onEdit(app.id)}
              onDelete={() => onDelete(app.id)}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}
