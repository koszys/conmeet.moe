export type NotificationType =
  | 'reply'
  | 'comment'
  | 'comment_on_saved'
  | 'comment_on_going'
  | 'convention_request_approved'
  | 'convention_request_rejected'
  | 'meetup_deletion_approved'
  | 'meetup_deletion_rejected';

export interface Notification {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
  actor_username: string | null;
}

export interface UnreadCountResponse {
  unread_count: number;
}
