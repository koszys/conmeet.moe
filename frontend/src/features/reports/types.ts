export type ReportTargetType = 'user' | 'meetup' | 'comment' | 'album' | 'artist' | 'freebie';

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other';

export interface CreateReportPayload {
  reported_user_id?: number;
  target_type?: ReportTargetType;
  target_id?: number;
  reason: ReportReason;
  details?: string;
}
