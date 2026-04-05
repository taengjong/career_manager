// frontend/src/components/applications/ApplicationForm.tsx
import { Fragment, useState, useEffect } from "react";
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from "@headlessui/react";
import type { Application, ApplicationStatus } from "../../types";
import { APPLICATION_STATUSES } from "../../types";
import { useApplicationStore } from "../../store/applicationStore";
import toast from "react-hot-toast";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editTarget?: Application;
}

export default function ApplicationForm({ isOpen, onClose, editTarget }: Props) {
  const { createApplication, updateApplication } = useApplicationStore();
  const [editStatus, setEditStatus] = useState<ApplicationStatus>(editTarget?.status ?? "진행중");
  const [form, setForm] = useState({
    company_name: editTarget?.company_name ?? "",
    position: editTarget?.position ?? "",
    apply_date: editTarget?.apply_date ?? new Date().toISOString().split("T")[0],
    deadline_date: editTarget?.deadline_date ?? "",
    job_url: editTarget?.job_url ?? "",
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        company_name: editTarget?.company_name ?? "",
        position: editTarget?.position ?? "",
        apply_date: editTarget?.apply_date ?? new Date().toISOString().split("T")[0],
        deadline_date: editTarget?.deadline_date ?? "",
        job_url: editTarget?.job_url ?? "",
      });
      setEditStatus(editTarget?.status ?? "진행중");
    }
  }, [isOpen, editTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        deadline_date: form.deadline_date || null,
      };
      if (editTarget) {
        await updateApplication(editTarget.id, { ...payload, status: editStatus });
        toast.success("수정되었습니다");
      } else {
        await createApplication(payload);
        toast.success("지원 내역이 추가되었습니다");
      }
      onClose();
    } catch (err) {
      console.error("Failed to save application:", err);
      toast.error("저장에 실패했습니다");
    }
  };

  const inputClass = "w-full border border-[rgba(255,255,255,0.10)] bg-[rgba(255,255,255,0.04)] text-[#f4f4f5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#60a5fa]";

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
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
            <DialogPanel className="w-full max-w-md bg-[#0e0e14] rounded-xl shadow-xl border border-[rgba(255,255,255,0.08)] p-6">
              <DialogTitle className="text-lg font-semibold text-[#f4f4f5] mb-4">
                {editTarget ? "지원 내역 수정" : "새 지원 추가"}
              </DialogTitle>
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#a1a1aa] mb-1">회사명 *</label>
                  <input required className={inputClass} value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#a1a1aa] mb-1">포지션 *</label>
                  <input required className={inputClass} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#a1a1aa] mb-1">지원일 *</label>
                  <input required type="date" className={inputClass} value={form.apply_date} onChange={(e) => setForm({ ...form, apply_date: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#a1a1aa] mb-1">
                    서류 마감일 <span className="text-[#52525b] font-normal">(선택)</span>
                  </label>
                  <input
                    type="date"
                    className={inputClass}
                    value={form.deadline_date}
                    onChange={(e) => setForm({ ...form, deadline_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#a1a1aa] mb-1">공고 URL</label>
                  <input type="url" className={inputClass} value={form.job_url} onChange={(e) => setForm({ ...form, job_url: e.target.value })} placeholder="https://..." />
                </div>
                {editTarget && (
                  <div>
                    <label className="block text-sm font-medium text-[#a1a1aa] mb-1">상태</label>
                    <select className={inputClass} value={editStatus} onChange={(e) => setEditStatus(e.target.value as ApplicationStatus)}>
                      {APPLICATION_STATUSES.map((s) => (<option key={s} value={s}>{s}</option>))}
                    </select>
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#71717a] hover:bg-[rgba(255,255,255,0.04)] rounded-lg transition-colors">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors">
                    {editTarget ? "수정" : "추가"}
                  </button>
                </div>
              </form>
            </DialogPanel>
          </TransitionChild>
        </div>
      </Dialog>
    </Transition>
  );
}
