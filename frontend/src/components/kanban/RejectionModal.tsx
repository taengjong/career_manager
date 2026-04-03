// frontend/src/components/kanban/RejectionModal.tsx
import { Fragment, useState } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";

interface Props {
  isOpen: boolean;
  companyName: string;
  onConfirm: (reason: string | null) => void;
  onCancel: () => void;
}

export default function RejectionModal({ isOpen, companyName, onConfirm, onCancel }: Props) {
  const [reason, setReason] = useState("");

  const handleConfirm = () => {
    onConfirm(reason.trim() || null);
    setReason("");
  };

  const handleCancel = () => {
    setReason("");
    onCancel();
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={handleCancel}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100"
          leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/60" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-sm bg-[#0e0e14] border border-[rgba(255,255,255,0.08)] rounded-xl shadow-xl p-6">
              <DialogTitle className="text-base font-semibold text-[#f4f4f5] mb-1">
                탈락 처리
              </DialogTitle>
              <p className="text-sm text-[#a1a1aa] mb-4">{companyName} 지원을 탈락 처리합니다</p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="탈락 사유 (선택)"
                rows={3}
                className="w-full border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#f87171] resize-none mb-4"
              />
              <div className="flex justify-end gap-3">
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 text-sm text-[#71717a] hover:bg-[rgba(255,255,255,0.04)] rounded-lg"
                >
                  취소
                </button>
                <button
                  onClick={handleConfirm}
                  className="px-4 py-2 text-sm bg-[#ef4444] text-white rounded-lg hover:bg-[#dc2626] transition-colors"
                >
                  탈락 처리
                </button>
              </div>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
