// frontend/src/components/applications/StageTimeline.tsx
import { useState } from "react";
import type { Application, ApplicationStage } from "../../types";
import StageBadge from "./StageBadge";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { api } from "../../api/applications";
import toast from "react-hot-toast";

interface Props {
  application: Application;
  onTransition: () => void;
  selectedStageId?: number | null;
  onStageSelect?: (stageId: number) => void;
}

const today = new Date().toISOString().split("T")[0];

export default function StageTimeline({ application, onTransition, selectedStageId, onStageSelect }: Props) {
  const stages: ApplicationStage[] = application.stages ?? [];
  const [transitionTargetId, setTransitionTargetId] = useState<number | null>(
    application.current_stage_id ?? (stages[0]?.id ?? null)
  );
  const [enteredAt, setEnteredAt] = useState(today);
  const [memo, setMemo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rejectionPending, setRejectionPending] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const handleTransition = async () => {
    if (!transitionTargetId || transitionTargetId === application.current_stage_id) {
      toast.error("현재 단계와 동일합니다");
      return;
    }
    const targetStage = stages.find((s) => s.id === transitionTargetId);
    // Intercept 탈락: show rejection panel first
    if (targetStage?.name === "탈락" && !rejectionPending) {
      setRejectionPending(true);
      return;
    }
    setIsSubmitting(true);
    try {
      await api.transition(application.id, {
        stage_id: transitionTargetId,
        entered_at: enteredAt,
        memo: memo || undefined,
        rejection_reason: targetStage?.name === "탈락" ? rejectionReason || undefined : undefined,
      });
      const stageName = targetStage?.name ?? "";
      toast.success(`${stageName} 단계로 이동했습니다`);
      setMemo("");
      setRejectionPending(false);
      setRejectionReason("");
      onTransition();
    } catch {
      toast.error("단계 전환에 실패했습니다");
    } finally {
      setIsSubmitting(false);
    }
  };

  const histories = application.stage_histories ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* 단계 전환 폼 */}
      <div className="bg-[rgba(255,255,255,0.02)] rounded-xl border border-[rgba(255,255,255,0.06)] p-5">
        <h3 className="font-semibold text-[#f4f4f5] mb-4">단계 전환</h3>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2 flex-wrap">
            {stages.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setTransitionTargetId(s.id);
                  onStageSelect?.(s.id);
                }}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  transitionTargetId === s.id
                    ? "border-[#3b82f6] bg-[rgba(96,165,250,0.15)] text-[#60a5fa] font-medium"
                    : selectedStageId === s.id
                    ? "border-[#3b82f6] bg-[rgba(96,165,250,0.08)] text-[#60a5fa]"
                    : "border-[rgba(255,255,255,0.08)] text-[#52525b] hover:bg-[rgba(255,255,255,0.04)]"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <input
            type="date"
            value={enteredAt}
            onChange={(e) => setEnteredAt(e.target.value)}
            className="border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#60a5fa] w-44"
          />
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="메모 (선택)"
            rows={2}
            className="border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#60a5fa] resize-none"
          />
          {rejectionPending && (
            <div className="p-3 bg-[rgba(248,113,113,0.08)] rounded-lg border border-[rgba(248,113,113,0.25)]">
              <p className="text-xs text-[#f87171] font-medium mb-2">탈락 사유 (선택)</p>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={2}
                placeholder="탈락 사유를 입력하세요..."
                className="w-full text-sm border border-[rgba(248,113,113,0.25)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#f87171]"
              />
              <div className="flex justify-end gap-2 mt-2">
                <button
                  onClick={() => { setRejectionPending(false); setRejectionReason(""); }}
                  className="text-xs text-[#52525b] hover:text-[#a1a1aa]"
                >
                  취소
                </button>
                <button
                  onClick={handleTransition}
                  disabled={isSubmitting}
                  className="text-xs bg-[#ef4444] text-white px-3 py-1.5 rounded-lg hover:bg-[#dc2626] disabled:opacity-50"
                >
                  {isSubmitting ? "저장 중..." : "탈락 확인"}
                </button>
              </div>
            </div>
          )}
          <button
            onClick={handleTransition}
            disabled={isSubmitting}
            className="self-start px-4 py-2 bg-[#3b82f6] text-white text-sm rounded-lg hover:bg-[#2563eb] disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? "저장 중..." : "단계 변경"}
          </button>
        </div>
      </div>

      {/* 이력 */}
      <div className="bg-[rgba(255,255,255,0.02)] rounded-xl border border-[rgba(255,255,255,0.06)] p-5">
        <h3 className="font-semibold text-[#f4f4f5] mb-4">이력</h3>
        {histories.length === 0 ? (
          <p className="text-sm text-[#52525b]">이력이 없습니다</p>
        ) : (
          <ol className="relative border-l border-[rgba(255,255,255,0.06)] flex flex-col gap-4 ml-3">
            {[...histories].reverse().map((h) => (
              <li key={h.id} className="ml-4">
                <div className="absolute w-2.5 h-2.5 bg-[#3b82f6] rounded-full -left-1.5 top-1.5" />
                <div className="flex items-center gap-2">
                  <StageBadge label={h.stage_name ?? "(삭제된 단계)"} />
                  <span className="text-xs text-[#52525b]">
                    {format(new Date(h.entered_at), "yyyy.MM.dd", { locale: ko })}
                  </span>
                </div>
                {h.memo && <p className="text-xs text-[#a1a1aa] mt-1">{h.memo}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
