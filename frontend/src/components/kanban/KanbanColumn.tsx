// frontend/src/components/kanban/KanbanColumn.tsx
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Application, Stage } from "../../types";
import { STAGE_COLORS } from "../../types";
import KanbanCard from "./KanbanCard";

interface Props {
  stage: Stage;
  applications: Application[];
}

export default function KanbanColumn({ stage, applications }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  return (
    <div
      ref={setNodeRef}
      className={`flex flex-col gap-2 min-w-[180px] bg-gray-100 rounded-xl p-3 transition-colors ${
        isOver ? "bg-indigo-50" : ""
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STAGE_COLORS[stage]}`}>
          {stage}
        </span>
        <span className="text-xs text-gray-400">{applications.length}</span>
      </div>
      <SortableContext items={applications.map((a) => a.id)} strategy={verticalListSortingStrategy}>
        {applications.map((app) => (
          <KanbanCard key={app.id} application={app} />
        ))}
      </SortableContext>
    </div>
  );
}
