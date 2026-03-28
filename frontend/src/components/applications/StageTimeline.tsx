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
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">단계 전환</h3>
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
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                    : selectedStageId === s.id
                    ? "border-indigo-300 bg-indigo-50/50 text-indigo-600"
                    : "border-gray-200 text-gray-500 hover:border-gray-400"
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
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44"
          />
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="메모 (선택)"
            rows={2}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          {rejectionPending && (
            <div className="p-3 bg-red-50 rounded-lg border border-red-200">
              <p className="text-xs text-red-700 font-medium mb-2">탈락 사유 (선택)</p>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={2}
                placeholder="탈락 사유를 입력하세요..."
                className="w-full text-sm border border-red-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-red-400"
              />
              <div className="flex justify-end gap-2 mt-2">
                <button
                  onClick={() => { setRejectionPending(false); setRejectionReason(""); }}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  취소
                </button>
                <button
                  onClick={handleTransition}
                  disabled={isSubmitting}
                  className="text-xs bg-red-500 text-white px-3 py-1.5 rounded-lg hover:bg-red-600 disabled:opacity-50"
                >
                  {isSubmitting ? "저장 중..." : "탈락 확인"}
                </button>
              </div>
            </div>
          )}
          <button
            onClick={handleTransition}
            disabled={isSubmitting}
            className="self-start px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? "저장 중..." : "단계 변경"}
          </button>
        </div>
      </div>

      {/* 이력 */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">이력</h3>
        {histories.length === 0 ? (
          <p className="text-sm text-gray-400">이력이 없습니다</p>
        ) : (
          <ol className="relative border-l border-gray-200 flex flex-col gap-4 ml-3">
            {[...histories].reverse().map((h) => (
              <li key={h.id} className="ml-4">
                <div className="absolute w-2.5 h-2.5 bg-indigo-400 rounded-full -left-1.5 top-1.5" />
                <div className="flex items-center gap-2">
                  <StageBadge label={h.stage_name ?? "(삭제된 단계)"} />
                  <span className="text-xs text-gray-400">
                    {format(new Date(h.entered_at), "yyyy.MM.dd", { locale: ko })}
                  </span>
                </div>
                {h.memo && <p className="text-xs text-gray-500 mt-1">{h.memo}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
