import type { SocialLinks } from '@/shared/types/social';

export interface PublicUserProfile {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string;
  social_links: SocialLinks;
  role?: string;
}
