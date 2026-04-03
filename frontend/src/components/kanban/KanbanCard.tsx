// frontend/src/components/kanban/KanbanCard.tsx
import { useState, useRef, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  application: Application;
  onEdit: () => void;
  onDelete: () => void;
}

function getStageColour(status: Application["status"]): string {
  if (status === "합격") return "#34d399";
  if (status === "탈락") return "#f87171";
  return "#60a5fa";
}

export default function KanbanCard({ application, onEdit, onDelete }: Props) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: application.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");
  const stageColour = getStageColour(application.status);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [menuOpen]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="relative bg-[rgba(255,255,255,0.03)] rounded-lg p-3 border border-[rgba(255,255,255,0.08)] cursor-grab hover:border-[rgba(255,255,255,0.14)] hover:bg-[rgba(255,255,255,0.05)] transition-all"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      {/* ⋮ menu button */}
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
        className="absolute top-2 right-2 p-1 rounded hover:bg-[rgba(255,255,255,0.06)] text-[#52525b] hover:text-[#a1a1aa] leading-none"
        aria-label="메뉴"
      >
        ⋮
      </button>

      {/* Dropdown */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="absolute top-6 right-2 z-20 bg-[#0e0e14] border border-[rgba(255,255,255,0.10)] rounded-lg shadow-lg py-1 min-w-[80px]"
        >
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onEdit(); }}
            className="w-full text-left px-3 py-1.5 text-sm text-[#a1a1aa] hover:bg-[rgba(255,255,255,0.04)]"
          >
            수정
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
            className="w-full text-left px-3 py-1.5 text-sm text-[#f87171] hover:bg-[rgba(248,113,113,0.08)]"
          >
            삭제
          </button>
        </div>
      )}

      <p className="font-semibold text-[#f4f4f5] text-sm pr-6">{application.company_name}</p>
      <p className="text-xs text-[#52525b] mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-1.5">
          <div
            className="w-[4px] h-[4px] rounded-full shrink-0"
            style={{ background: stageColour, boxShadow: `0 0 5px ${stageColour}` }}
          />
          <span className="text-xs" style={{ color: stageColour }}>{stageLabel}</span>
        </div>
        <p className="text-xs text-[#3f3f46]">{format(new Date(application.apply_date), "M/d", { locale: ko })}</p>
      </div>
    </div>
  );
}
