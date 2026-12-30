/**
 * Grade lifecycle (wave zero — grades are born draft):
 *
 *   draft ──submit──▶ pending_approval ──approve──▶ approved ──publish──▶ published ──lock──▶ (locked)
 *     │                      │                          │
 *     └────────reject────────┴──▶ rejected              └── editing an approved/published
 *     ▲                                                        grade returns it to draft
 *     └────────────── edit / re-record ──────────────┘
 *
 * Visibility rule: parents and students only ever see `published` grades —
 * in lists, detail, summaries/aggregations, ranking and transcripts.
 * Draft, pending, approved-but-unpublished and rejected grades never reach
 * them, and no notification is sent before publish.
 */
export const GRADE_STATUS = {
  Draft: 'draft',
  PendingApproval: 'pending_approval',
  Approved: 'approved',
  Published: 'published',
  Rejected: 'rejected',
} as const;

export type GradeStatus = (typeof GRADE_STATUS)[keyof typeof GRADE_STATUS];

export const GRADE_STATUSES: GradeStatus[] = [
  GRADE_STATUS.Draft,
  GRADE_STATUS.PendingApproval,
  GRADE_STATUS.Approved,
  GRADE_STATUS.Published,
  GRADE_STATUS.Rejected,
];

/** The only statuses a parent/student may ever see. */
export const FAMILY_VISIBLE_GRADE_STATUSES: GradeStatus[] = [GRADE_STATUS.Published];

/** Internal (staff) aggregations count grades that passed approval. */
export const APPROVED_OR_PUBLISHED_GRADE_STATUSES: GradeStatus[] = [
  GRADE_STATUS.Approved,
  GRADE_STATUS.Published,
];
