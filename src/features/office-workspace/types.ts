export type OfficeWorkspaceTab =
  | 'schedules'
  | 'queue'
  | 'documents'
  | 'discussion';

export interface OfficeRolePreset {
  value: string;
  label: string;
  summary: string;
}
