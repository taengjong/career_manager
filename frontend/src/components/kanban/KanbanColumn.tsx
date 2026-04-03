// frontend/src/components/kanban/KanbanColumn.tsx
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import type { Application, ApplicationStatus } from "../../types";
import KanbanCard from "./KanbanCard";

const COLUMN_STYLES: Record<ApplicationStatus, {
  column: string;
  dotColour: string;
  label: string;
  badgeBg: string;
}> = {
  진행중: {
    column: "bg-[rgba(96,165,250,0.04)] border-[rgba(96,165,250,0.14)]",
    dotColour: "#60a5fa",
    label: "text-[#60a5fa]",
    badgeBg: "bg-[rgba(96,165,250,0.15)] text-[#60a5fa]",
  },
  합격: {
    column: "bg-[rgba(52,211,153,0.04)] border-[rgba(52,211,153,0.12)]",
    dotColour: "#34d399",
    label: "text-[#34d399]",
    badgeBg: "bg-[rgba(52,211,153,0.15)] text-[#34d399]",
  },
  탈락: {
    column: "bg-[rgba(248,113,113,0.03)] border-[rgba(248,113,113,0.10)]",
    dotColour: "#f87171",
    label: "text-[#f87171]",
    badgeBg: "bg-[rgba(248,113,113,0.12)] text-[#f87171]",
  },
};

interface Props {
  status: ApplicationStatus;
  applications: Application[];
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
}

export default function KanbanColumn({ status, applications, onEdit, onDelete }: Props) {
  const { setNodeRef } = useDroppable({ id: status });
  const { column, dotColour, label, badgeBg } = COLUMN_STYLES[status];

  return (
    <div className={`flex flex-col gap-2 min-w-[200px] w-64 rounded-xl p-3 border ${column}`}>
      <div className="flex items-center justify-between mb-1 pb-2 border-b border-[rgba(255,255,255,0.06)]">
        <div className="flex items-center gap-2">
          <div
            className="w-[5px] h-[5px] rounded-full"
            style={{ background: dotColour, boxShadow: `0 0 6px ${dotColour}` }}
          />
          <span className={`text-xs font-semibold uppercase tracking-widest ${label}`}>{status}</span>
        </div>
        <span className={`text-xs px-1.5 py-0.5 rounded font-semibold ${badgeBg}`}>
          {applications.length}
        </span>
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
