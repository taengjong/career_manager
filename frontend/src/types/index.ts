// frontend/src/types/index.ts
export type Stage =
  | "서류준비"
  | "지원완료"
  | "서류합격"
  | "면접"
  | "최종합격"
  | "탈락";

export const STAGES: Stage[] = [
  "서류준비", "지원완료", "서류합격", "면접", "최종합격", "탈락"
];

export const STAGE_COLORS: Record<Stage, string> = {
  서류준비: "bg-slate-100 text-slate-700",
  지원완료: "bg-blue-100 text-blue-700",
  서류합격: "bg-cyan-100 text-cyan-700",
  면접: "bg-amber-100 text-amber-700",
  최종합격: "bg-green-100 text-green-700",
  탈락: "bg-red-100 text-red-700",
};

export interface StageHistory {
  id: number;
  stage: Stage;
  entered_at: string;
  memo: string | null;
  created_at: string;
}

export interface Application {
  id: number;
  company_name: string;
  position: string;
  apply_date: string;
  current_stage: Stage;
  job_url: string | null;
  notes_markdown: string | null;
  created_at: string;
  updated_at: string;
  stage_histories: StageHistory[];
}

export interface ApplicationCreate {
  company_name: string;
  position: string;
  apply_date: string;
  job_url?: string;
}

export interface ApplicationUpdate extends Partial<ApplicationCreate> {}

export interface StageTransition {
  stage: Stage;
  entered_at: string;
  memo?: string;
}

export interface DashboardStats {
  total: number;
  by_stage: Record<Stage, number>;
  upcoming_interviews: {
    application_id: number;
    company_name: string;
    position: string;
    interview_date: string;
  }[];
  recent_activity: {
    application_id: number;
    company_name: string;
    action: string;
    timestamp: string;
  }[];
}
