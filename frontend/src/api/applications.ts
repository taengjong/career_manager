// frontend/src/api/applications.ts
import client from "./client";
import type {
  Application, ApplicationCreate, ApplicationUpdate,
  StageTransition, StatusUpdate, DashboardStats, ApplicationStage
} from "../types";

export const api = {
  list: (params?: { status?: string; search?: string }) =>
    client.get<Application[]>("/applications", { params }).then((r) => r.data),

  get: (id: number) =>
    client.get<Application>(`/applications/${id}`).then((r) => r.data),

  create: (data: ApplicationCreate) =>
    client.post<Application>("/applications", data).then((r) => r.data),

  update: (id: number, data: ApplicationUpdate) =>
    client.put<Application>(`/applications/${id}`, data).then((r) => r.data),

  delete: (id: number) =>
    client.delete(`/applications/${id}`).then((r) => r.data),

  transition: (id: number, data: StageTransition) =>
    client.patch<Application>(`/applications/${id}/stage`, data).then((r) => r.data),

  updateStatus: (id: number, data: StatusUpdate) =>
    client.patch<Application>(`/applications/${id}/status`, data).then((r) => r.data),

  saveNotes: (id: number, notes: string) =>
    client.put<Application>(`/applications/${id}/notes`, { notes }).then((r) => r.data),

  saveStageNotes: (appId: number, stageId: number, notes: string) =>
    client.patch<ApplicationStage>(`/applications/${appId}/stages/${stageId}/notes`, { notes }).then((r) => r.data),

  dashboard: () =>
    client.get<DashboardStats>("/dashboard").then((r) => r.data),

  // Stage sub-resource
  listStages: (appId: number) =>
    client.get<ApplicationStage[]>(`/applications/${appId}/stages`).then((r) => r.data),

  addStage: (appId: number, name: string) =>
    client.post<ApplicationStage[]>(`/applications/${appId}/stages`, { name }).then((r) => r.data),

  renameStage: (appId: number, stageId: number, name: string) =>
    client.put<ApplicationStage[]>(`/applications/${appId}/stages/${stageId}`, { name }).then((r) => r.data),

  reorderStages: (appId: number, stageIds: number[]) =>
    client.put<ApplicationStage[]>(`/applications/${appId}/stages`, { stage_ids: stageIds }).then((r) => r.data),

  deleteStage: (appId: number, stageId: number) =>
    client.delete<ApplicationStage[]>(`/applications/${appId}/stages/${stageId}`).then((r) => r.data),
};
