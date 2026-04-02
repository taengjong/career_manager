// frontend/src/components/kanban/KanbanColumn.tsx
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import KanbanCard from "./KanbanCard";

const COLUMN_STYLES: Record<ApplicationStatus, { header: string; bg: string; badge: string }> = {
  진행중: { header: "text-[#3b9eff]", bg: "bg-[#11111c]", badge: "bg-[rgba(59,158,255,0.2)] text-[#3b9eff] px-2 py-0.5 rounded-full text-xs font-semibold" },
  합격: { header: "text-[#10d48e]", bg: "bg-[#11111c]", badge: "bg-[rgba(16,212,142,0.2)] text-[#10d48e] px-2 py-0.5 rounded-full text-xs font-semibold" },
  탈락: { header: "text-[#ff5c5c]", bg: "bg-[#11111c]", badge: "bg-[rgba(255,92,92,0.2)] text-[#ff5c5c] px-2 py-0.5 rounded-full text-xs font-semibold" },
};

interface Props {
  status: ApplicationStatus;
  applications: Application[];
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}

export default function KanbanColumn({ status, applications, onEdit, onDelete }: Props) {
  const { setNodeRef } = useDroppable({ id: status });
  const { header, bg, badge } = COLUMN_STYLES[status];

  return (
    <div className={`flex flex-col gap-2 min-w-[200px] w-64 rounded-xl p-3 border border-[#1e1e2e] ${bg}`}>
      <div className="flex items-center justify-between mb-1 border-b border-[#1e1e2e] pb-2">
        <span className={`text-sm font-semibold ${header}`}>{status}</span>
        <span className={badge}>{applications.length}</span>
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
