// frontend/src/api/applications.ts
import client from "./client";
import type {
  Application, ApplicationCreate, ApplicationUpdate,
  StageTransition, DashboardStats
} from "../types";

export const api = {
  list: (params?: { stage?: string; search?: string }) =>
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

  saveNotes: (id: number, notes_markdown: string) =>
    client.put<Application>(`/applications/${id}/notes`, { notes_markdown }).then((r) => r.data),

  dashboard: () =>
    client.get<DashboardStats>("/dashboard").then((r) => r.data),
};
