export type Status = "pass" | "fail" | "review" | "na" | null;

export interface AuditData {
  auditor: string;
  firmware: string;
  rulesLeft: string;
  statuses: Record<number, Status>;
  notes: Record<number, string>;
  date?: string;
}

export interface Step {
  id: number;
  title: string;
  description: string;
  path?: string;
}
