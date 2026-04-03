// frontend/src/pages/ApplicationsPage.tsx
import { useEffect, useState } from "react";
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from "@headlessui/react";
import { useApplicationStore } from "../store/applicationStore";
import KanbanBoard from "../components/kanban/KanbanBoard";
import ApplicationTable from "../components/table/ApplicationTable";
import ApplicationForm from "../components/applications/ApplicationForm";
import type { Application, ApplicationStatus } from "../types";

export default function ApplicationsPage() {
  const { applications, fetchApplications, isLoading } = useApplicationStore();
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Application | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "전체">("전체");

  const filteredApplications = statusFilter === "전체"
    ? applications
    : applications.filter((a) => a.status === statusFilter);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const openCreate = () => { setEditTarget(undefined); setFormOpen(true); };
  const openEdit = (app: Application) => { setEditTarget(app); setFormOpen(true); };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-[#f4f4f5]">Applications</h1>
        <button
          onClick={openCreate}
          className="px-4 py-2 bg-[#3b82f6] text-white text-sm rounded-lg hover:bg-[#2563eb] transition-colors"
        >
          + 새 지원 추가
        </button>
      </div>

      <TabGroup>
        <TabList className="flex gap-1 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.06)] p-1 rounded-lg w-fit mb-6">
          {["Kanban", "Table"].map((label) => (
            <Tab
              key={label}
              className={({ selected }: { selected: boolean }) =>
                `px-4 py-1.5 text-sm rounded-md transition-colors ${
                  selected
                    ? "bg-[rgba(255,255,255,0.07)] text-[#f4f4f5] font-medium"
                    : "text-[#52525b] hover:text-[#a1a1aa]"
                }`
              }
            >
              {label}
            </Tab>
          ))}
        </TabList>

        <TabPanels>
          <TabPanel>
            {isLoading ? (
              <div className="text-center py-16 text-[#52525b]">불러오는 중...</div>
            ) : (
              <KanbanBoard applications={applications} />
            )}
          </TabPanel>
          <TabPanel>
            {isLoading ? (
              <div className="text-center py-16 text-[#52525b]">불러오는 중...</div>
            ) : (
              <ApplicationTable
                applications={filteredApplications}
                onEdit={openEdit}
                statusFilter={statusFilter}
                onStatusFilter={setStatusFilter}
              />
            )}
          </TabPanel>
        </TabPanels>
      </TabGroup>

      <ApplicationForm
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        editTarget={editTarget}
      />
    </div>
  );
}
