// frontend/src/types/index.ts

export type ApplicationStatus = "진행중" | "합격" | "탈락";
export const APPLICATION_STATUSES: ApplicationStatus[] = ["진행중", "합격", "탈락"];

export const STATUS_COLORS: Record<ApplicationStatus, string> = {
  진행중: "bg-[rgba(96,165,250,0.15)] text-[#60a5fa]",
  합격:   "bg-[rgba(52,211,153,0.15)] text-[#34d399]",
  탈락:   "bg-[rgba(248,113,113,0.12)] text-[#f87171]",
};

export interface ApplicationStage {
  id: number;
  application_id: number;
  name: string;
  order: number;
  notes?: string | null;
  created_at: string;
}

export interface StageHistory {
  id: number;
  stage_id: number;
  stage_name: string | null;
  entered_at: string;
  memo: string | null;
  created_at: string;
}

export interface Application {
  id: number;
  company_name: string;
  position: string;
  apply_date: string;
  deadline_date: string | null;
  current_stage_id: number | null;
  current_stage_name: string | null;
  status: ApplicationStatus;
  rejection_reason: string | null;
  job_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Only present in detail response
  stages?: ApplicationStage[];
  stage_histories?: StageHistory[];
}

export interface ApplicationCreate {
  company_name: string;
  position: string;
  apply_date: string;
  deadline_date?: string | null;
  job_url?: string;
}

export interface ApplicationUpdate extends Partial<ApplicationCreate> {
  status?: ApplicationStatus;
  rejection_reason?: string | null;
}

export interface StageTransition {
  stage_id: number;
  entered_at: string;
  memo?: string;
  rejection_reason?: string | null;
}

export interface StatusUpdate {
  status: ApplicationStatus;
  rejection_reason?: string | null;
}

export interface DashboardStats {
  total: number;
  by_status: Record<ApplicationStatus, number>;
  upcoming_events: {
    type: "deadline" | "interview";
    application_id: number;
    company_name: string;
    position: string;
    stage_name: string;
    date: string;
    days_until: number;
  }[];
  awaiting_results: {
    application_id: number;
    company_name: string;
    position: string;
    stage_name: string;
    entered_at: string;
    days_elapsed: number;
  }[];
  recent_activity: {
    application_id: number;
    company_name: string;
    action: string;
    timestamp: string;
  }[];
}
