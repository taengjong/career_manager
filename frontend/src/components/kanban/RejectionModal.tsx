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
          <div className="fixed inset-0 bg-black/40" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-sm bg-[#16161f] border border-[#25253a] rounded-xl shadow-xl p-6">
              <DialogTitle className="text-base font-semibold text-[#f0f0fa] mb-1">
                탈락 처리
              </DialogTitle>
              <p className="text-sm text-[#9090b8] mb-4">{companyName} 지원을 탈락 처리합니다</p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="탈락 사유 (선택)"
                rows={3}
                className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none mb-4"
              />
              <div className="flex justify-end gap-3">
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 text-sm text-[#7070a0] hover:bg-[#1e1e2e] rounded-lg"
                >
                  취소
                </button>
                <button
                  onClick={handleConfirm}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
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
