// frontend/src/components/kanban/KanbanCard.tsx
import { useState, useRef, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import type { Application } from "../../types";
import StageBadge from "../applications/StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

interface Props {
  application: Application;
  onEdit: () => void;
  onDelete: () => void;
}

export default function KanbanCard({ application, onEdit, onDelete }: Props) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: application.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const stageLabel = application.status === "탈락" && application.current_stage_name
    ? `${application.current_stage_name}에서 탈락`
    : (application.current_stage_name ?? "—");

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
      className="relative bg-[#16161f] rounded-lg p-3 shadow-sm border border-[#25253a] cursor-grab hover:shadow-md hover:border-[#404060] transition-shadow"
      onClick={() => navigate(`/applications/${application.id}`)}
    >
      {/* ⋮ menu button */}
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
        className="absolute top-2 right-2 p-1 rounded hover:bg-[#1e1e2e] text-[#5a5a80] hover:text-[#9090b8] leading-none"
        aria-label="메뉴"
      >
        ⋮
      </button>

      {/* Dropdown */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="absolute top-6 right-2 z-20 bg-[#1e1e2e] border border-[#33334a] rounded-lg shadow-lg py-1 min-w-[80px]"
        >
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onEdit(); }}
            className="w-full text-left px-3 py-1.5 text-sm text-[#9090b8] hover:bg-[#25253a]"
          >
            수정
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}
            className="w-full text-left px-3 py-1.5 text-sm text-[#ff5c5c] hover:bg-[rgba(255,92,92,0.1)]"
          >
            삭제
          </button>
        </div>
      )}

      <p className="font-semibold text-[#f0f0fa] text-sm pr-6">{application.company_name}</p>
      <p className="text-xs text-[#9090b8] mt-0.5">{application.position}</p>
      <div className="flex items-center justify-between mt-2">
        <StageBadge label={stageLabel} status={application.status} />
        <p className="text-xs text-[#5a5a80]">{format(new Date(application.apply_date), "M/d", { locale: ko })}</p>
      </div>
    </div>
  );
}
