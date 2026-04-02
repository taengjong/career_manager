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
    job_url: editTarget?.job_url ?? "",
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        company_name: editTarget?.company_name ?? "",
        position: editTarget?.position ?? "",
        apply_date: editTarget?.apply_date ?? new Date().toISOString().split("T")[0],
        job_url: editTarget?.job_url ?? "",
      });
      setEditStatus(editTarget?.status ?? "진행중");
    }
  }, [isOpen, editTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editTarget) {
        await updateApplication(editTarget.id, { ...form, status: editStatus });
        toast.success("수정되었습니다");
      } else {
        await createApplication(form);
        toast.success("지원 내역이 추가되었습니다");
      }
      onClose();
    } catch (err) {
      console.error("Failed to save application:", err);
      toast.error("저장에 실패했습니다");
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
          <div className="fixed inset-0 bg-black/60" />
        </TransitionChild>
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <TransitionChild
            as={Fragment}
            enter="ease-out duration-200" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100"
            leave="ease-in duration-150" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95"
          >
            <DialogPanel className="w-full max-w-md bg-[#16161f] rounded-xl shadow-xl p-6">
              <DialogTitle className="text-lg font-semibold text-[#f0f0fa] mb-4">
                {editTarget ? "지원 내역 수정" : "새 지원 추가"}
              </DialogTitle>
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#c0c0d8] mb-1">회사명 *</label>
                  <input
                    required
                    className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#818cf8]"
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#c0c0d8] mb-1">포지션 *</label>
                  <input
                    required
                    className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#818cf8]"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#c0c0d8] mb-1">지원일 *</label>
                  <input
                    required
                    type="date"
                    className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#818cf8]"
                    value={form.apply_date}
                    onChange={(e) => setForm({ ...form, apply_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#c0c0d8] mb-1">공고 URL</label>
                  <input
                    type="url"
                    className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#818cf8]"
                    value={form.job_url}
                    onChange={(e) => setForm({ ...form, job_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                {editTarget && (
                  <div>
                    <label className="block text-sm font-medium text-[#c0c0d8] mb-1">상태</label>
                    <select
                      className="w-full border border-[#33334a] bg-[#11111c] text-[#f0f0fa] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#818cf8]"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ApplicationStatus)}
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#9090b8] hover:bg-[#1e1e2e] rounded-lg">
                    취소
                  </button>
                  <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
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
