export const CONSERVATION_ISSUE_TYPES = [
  "DAMAGE",
  "REPAIR",
  "LOST",
  "REPLACEMENT",
] as const;

export type ConservationIssueType = (typeof CONSERVATION_ISSUE_TYPES)[number];

export const CONSERVATION_REPORT_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
] as const;

export type ConservationReportStatus =
  (typeof CONSERVATION_REPORT_STATUSES)[number];