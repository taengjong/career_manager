// frontend/src/components/applications/StageEditModal.tsx
import { Fragment, useState, useEffect } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import type { ApplicationStage } from "../../types";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface SortableStageRowProps {
  stage: ApplicationStage;
  isCurrentStage: boolean;
  hasHistory: boolean;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
}

function SortableStageRow({ stage, isCurrentStage, hasHistory, onRename, onDelete }: SortableStageRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(stage.name);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const canDelete = !isCurrentStage && !hasHistory;

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)] rounded-lg px-3 py-2">
      <span {...attributes} {...listeners} className="text-[#52525b] cursor-grab text-lg select-none">⠿</span>
      {editing ? (
        <input
          autoFocus
          className="flex-1 text-sm border-b border-[#60a5fa] outline-none bg-transparent text-[#f4f4f5]"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => { onRename(stage.id, name); setEditing(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { onRename(stage.id, name); setEditing(false); } }}
        />
      ) : (
        <span
          className={`flex-1 text-sm ${isCurrentStage ? "font-semibold text-[#60a5fa]" : "text-[#a1a1aa]"} cursor-text`}
          onClick={() => setEditing(true)}
        >
          {stage.name}
          {isCurrentStage && <span className="ml-1 text-xs text-[#60a5fa]">(현재)</span>}
        </span>
      )}
      <button
        onClick={() => canDelete && onDelete(stage.id)}
        disabled={!canDelete}
        className={`text-xs px-2 py-0.5 rounded ${canDelete ? "text-[#52525b] hover:text-[#ef4444]" : "text-[rgba(255,255,255,0.10)] cursor-not-allowed"}`}
        title={isCurrentStage ? "현재 단계는 삭제 불가" : hasHistory ? "이력 있는 단계는 삭제 불가" : "삭제"}
      >
        삭제
      </button>
    </div>
  );
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  applicationId: number;
  currentStageId: number | null;
  initialStages: ApplicationStage[];
  historyStageIds: Set<number>;
  onSaved: (stages: ApplicationStage[]) => void;
}

export default function StageEditModal({
  isOpen, onClose, applicationId, currentStageId, initialStages, historyStageIds, onSaved
}: Props) {
  const [stages, setStages] = useState<ApplicationStage[]>([]);
  const [newName, setNewName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);

  useEffect(() => {
    if (isOpen) setStages([...initialStages].sort((a, b) => a.order - b.order));
  }, [isOpen, initialStages]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setStages((prev) => {
        const oldIndex = prev.findIndex((s) => s.id === active.id);
        const newIndex = prev.findIndex((s) => s.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleRename = (id: number, name: string) => {
    if (!name.trim()) return;
    setStages((prev) => prev.map((s) => s.id === id ? { ...s, name: name.trim() } : s));
  };

  const handleDelete = (id: number) => {
    const stage = stages.find((s) => s.id === id);
    if (stage?.notes) {
      setDeleteConfirm({ id, name: stage.name });
    } else {
      setStages((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleAddStage = () => {
    if (!newName.trim()) return;
    const tempId = -(Date.now()); // temporary negative id for new stages
    const maxOrder = Math.max(0, ...stages.map((s) => s.order));
    setStages((prev) => [...prev, {
      id: tempId, application_id: applicationId,
      name: newName.trim(), order: maxOrder + 1, created_at: new Date().toISOString()
    }]);
    setNewName("");
  };

  const handleSave = async () => {
    setIsSaving(true);
    // Capture current stages into a local variable — do NOT read `stages` state
    // inside async callbacks, as React batches state updates and the variable
    // may be stale after setStages() calls.
    const localStages = [...stages];
    try {
      let serverStages = [...initialStages].sort((a, b) => a.order - b.order);

      // 1. Deletions (use initialStages to find removed ids)
      const deletedIds = initialStages
        .filter((s) => !localStages.some((ns) => ns.id === s.id))
        .map((s) => s.id);
      for (const id of deletedIds) {
        serverStages = await api.deleteStage(applicationId, id);
      }

      // 2. New stages (negative temp ids) — match by id diff, not name
      //    (names may be duplicated within one application)
      const idMapping = new Map<number, number>(); // tempId → realId
      const newStages = localStages.filter((s) => s.id < 0);
      for (const s of newStages) {
        const beforeIds = new Set(serverStages.map((cs) => cs.id));
        serverStages = await api.addStage(applicationId, s.name);
        const created = serverStages.find((cs) => !beforeIds.has(cs.id));
        if (created) idMapping.set(s.id, created.id);
      }

      // 3. Renames (only for stages with positive ids that changed name)
      const renamedStages = localStages.filter((s) =>
        s.id > 0 && initialStages.some((is) => is.id === s.id && is.name !== s.name)
      );
      for (const s of renamedStages) {
        serverStages = await api.renameStage(applicationId, s.id, s.name);
      }

      // 4. Reorder — build ordered id list from localStages, resolving temp ids to real ids
      const orderedIds = localStages
        .map((s) => (s.id < 0 ? idMapping.get(s.id) : s.id))
        .filter((id): id is number => id !== undefined);
      if (orderedIds.length > 1) {
        serverStages = await api.reorderStages(applicationId, orderedIds);
      }

      onSaved(serverStages);
      toast.success("단계가 저장되었습니다");
      onClose();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "저장에 실패했습니다";
      toast.error(`일부만 저장됐습니다. 다시 확인해주세요: ${msg}`);
      const refreshed = await api.listStages(applicationId);
      onSaved(refreshed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/40" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-sm bg-[#0e0e14] rounded-xl shadow-xl p-6">
              <DialogTitle className="text-lg font-semibold text-[#f4f4f5] mb-4">단계 편집</DialogTitle>
              <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-2 mb-4 max-h-64 overflow-y-auto">
                    {stages.map((s) => (
                      <SortableStageRow
                        key={s.id}
                        stage={s}
                        isCurrentStage={s.id === currentStageId}
                        hasHistory={historyStageIds.has(s.id)}
                        onRename={handleRename}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
              <div className="flex gap-2 mb-4">
                <input
                  className="flex-1 border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#60a5fa]"
                  placeholder="새 단계 이름"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddStage(); }}
                />
                <button onClick={handleAddStage} className="px-3 py-1.5 text-sm bg-[rgba(96,165,250,0.10)] text-[#60a5fa] rounded-lg hover:bg-[rgba(96,165,250,0.20)]">
                  + 추가
                </button>
              </div>
              <div className="flex justify-end gap-3">
                <button onClick={onClose} className="px-4 py-2 text-sm text-[#71717a] hover:bg-[rgba(255,255,255,0.04)] rounded-lg">
                  취소
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] disabled:opacity-50"
                >
                  {isSaving ? "저장 중..." : "저장"}
                </button>
              </div>
              {deleteConfirm && (
                <div className="fixed inset-0 flex items-center justify-center z-50 p-4 bg-black/60">
                  <div className="bg-[#0e0e14] rounded-xl shadow-2xl border border-[rgba(255,255,255,0.08)] p-6 max-w-xs w-full mx-auto mt-32">
                    <p className="text-sm font-semibold text-[#f4f4f5] mb-2">단계 삭제</p>
                    <p className="text-sm text-[#a1a1aa] mb-4">
                      <span className="font-medium">"{deleteConfirm.name}"</span> 단계의 노트도 함께 삭제됩니다. 계속할까요?
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="px-3 py-1.5 text-sm text-[#71717a] hover:bg-[rgba(255,255,255,0.04)] rounded-lg"
                      >
                        취소
                      </button>
                      <button
                        onClick={() => {
                          setStages((prev) => prev.filter((s) => s.id !== deleteConfirm.id));
                          setDeleteConfirm(null);
                        }}
                        className="px-3 py-1.5 text-sm bg-[#ef4444] text-white rounded-lg hover:bg-[#dc2626]"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
