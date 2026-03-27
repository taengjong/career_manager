// frontend/src/store/applicationStore.ts
import { create } from "zustand";
import type { Application, ApplicationCreate, ApplicationUpdate, StageTransition, StatusUpdate } from "../types";
import { api } from "../api/applications";

interface ApplicationStore {
  applications: Application[];
  isLoading: boolean;
  fetchApplications: (params?: { status?: string; search?: string }) => Promise<void>;
  createApplication: (data: ApplicationCreate) => Promise<Application>;
  updateApplication: (id: number, data: ApplicationUpdate) => Promise<void>;
  deleteApplication: (id: number) => Promise<void>;
  transitionStage: (id: number, data: StageTransition, stageName: string) => Promise<void>;
  updateStatus: (id: number, data: StatusUpdate) => Promise<void>;
  saveNotes: (id: number, notes_markdown: string) => Promise<void>;
}

export const useApplicationStore = create<ApplicationStore>((set, get) => ({
  applications: [],
  isLoading: false,

  fetchApplications: async (params) => {
    set({ isLoading: true });
    try {
      const applications = await api.list(params);
      set({ applications });
    } finally {
      set({ isLoading: false });
    }
  },

  createApplication: async (data) => {
    const newApp = await api.create(data);
    set((state) => ({ applications: [newApp, ...state.applications] }));
    return newApp;
  },

  updateApplication: async (id, data) => {
    const updated = await api.update(id, data);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },

  deleteApplication: async (id) => {
    await api.delete(id);
    set((state) => ({
      applications: state.applications.filter((a) => a.id !== id),
    }));
  },

  transitionStage: async (id, data, stageName) => {
    // Optimistic update
    set((state) => ({
      applications: state.applications.map((a) =>
        a.id === id
          ? { ...a, current_stage_id: data.stage_id, current_stage_name: stageName }
          : a
      ),
    }));
    try {
      const updated = await api.transition(id, data);
      set((state) => ({
        applications: state.applications.map((a) => (a.id === id ? updated : a)),
      }));
    } catch {
      get().fetchApplications();
    }
  },

  updateStatus: async (id, data) => {
    const updated = await api.updateStatus(id, data);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },

  saveNotes: async (id, notes_markdown) => {
    const updated = await api.saveNotes(id, notes_markdown);
    set((state) => ({
      applications: state.applications.map((a) => (a.id === id ? updated : a)),
    }));
  },
}));
