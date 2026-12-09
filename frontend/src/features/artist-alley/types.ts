import type { SocialLinks } from '@/shared/types/social';

export type { SocialLinks };

export const ARTIST_TAGS = [
  'Prints',
  'Charms',
  'Stickers',
  'Commissions',
  'Plushies',
  'Apparel',
  'Keychains',
  'Pins',
  'Original Art',
  'Fanart',
] as const;

export type ArtistTag = (typeof ARTIST_TAGS)[number];

export interface ArtistPhoto {
  id: number;
  artist: number;
  image: string;
  image_thumb: string;
  caption: string;
  order: number;
  created_at: string;
}

export interface ArtistInfographic {
  id: number;
  artist: number;
  image: string;
  image_thumb: string;
  order: number;
  created_at: string;
}

export type ArtistCoverLayout = 'banner' | 'poster';

export interface ArtistEntry {
  id: number;
  slug: string;
  convention: number;
  convention_slug: string;
  convention_name: string;
  name: string;
  table_number: string;
  location: string;
  description: string;
  tags: string[];
  social_links: SocialLinks;
  cover_image: string | null;
  cover_image_thumb: string | null;
  cover_layout?: ArtistCoverLayout;
  infographic_image: string | null;
  infographic_image_thumb: string | null;
  cover_photo: number | null;
  cover_photo_url: string | null;
  cover_thumb_url: string | null;
  preview_photos: string[];
  photos_count: number;
  favorites_count: number;
  is_favorited: boolean;
  is_owner: boolean;
  unmount_comments?: boolean;
  unmount_entry?: boolean;
  created_by: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArtistEntryDetail extends ArtistEntry {
  photos: ArtistPhoto[];
  infographics?: ArtistInfographic[];
}

export type ArtistTabOption = 'all' | 'saved';

export interface ArtistFilters {
  q?: string;
  tag?: string;
  tab?: ArtistTabOption;
  page?: number;
  page_size?: number;
}

export interface ArtistFavoriteToggleResponse {
  is_favorited: boolean;
  favorites_count: number;
}

export interface ArtistAlleySettings {
  unmount_all_artist_alley: boolean;
  updated_at?: string;
}

export interface ArtistTemplatePhoto {
  id: number;
  template: number;
  image: string;
  image_thumb: string;
  caption: string;
  order: number;
  created_at: string;
}

export interface ArtistTemplateInfographic {
  id: number;
  template: number;
  image: string;
  image_thumb: string;
  order: number;
  created_at: string;
}

export interface ArtistTemplate {
  id: number;
  template_name: string;
  name: string;
  description: string;
  tags: string[];
  social_links: SocialLinks;
  cover_image: string | null;
  cover_image_thumb: string | null;
  cover_layout: ArtistCoverLayout;
  photos: ArtistTemplatePhoto[];
  infographics: ArtistTemplateInfographic[];
  photos_count: number;
  infographics_count: number;
  created_at: string;
  updated_at: string;
}
