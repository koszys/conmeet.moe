import type { ComponentType, ReactNode } from 'react';

export type ConventionPhase = 'now' | 'soon' | 'up' | 'past';

export type ConventionMapPinType = 'artist' | 'meetup' | 'freebie' | 'landmark';

export interface ConventionMapPin {
  id: number;
  label: string;
  x_percent: number;
  y_percent: number;
  pin_type: ConventionMapPinType;
  target_id: number | null;
}

export interface ConventionMap {
  id: number;
  title: string;
  image: string;
  source_url: string;
  attribution: string;
  sort_order: number;
  pins?: ConventionMapPin[];
}

export interface Convention {
  id: number;
  name: string;
  slug: string;
  venue_name: string | null;
  city: string | null;
  country: string | null;
  starts_at: string;
  ends_at: string;
  website_url: string | null;
  map_url: string | null;
  banner: string | null;
  banner_thumb: string | null;
  is_featured: boolean;
  featured_priority?: number | null;
  unmount_freebies?: boolean;
  unmount_artist_alley?: boolean;
  /** detail-only fields (GET /api/v1/conventions/{slug}/) */
  description?: string;
  maps?: ConventionMap[];
}

export interface SectionActivityItem {
  id: string;
  title: string;
  subtitle?: string;
  subtitleIcon?: ComponentType<{ className?: string }>;
  meta?: string;
  badge?: {
    text: string;
    variant?: 'accent' | 'pop' | 'neutral';
  };
  stat?: {
    value: string | number;
    label?: string;
    icon?: ComponentType<{ className?: string }>;
  };
  href?: string;
}

export interface ConventionFilters {
  query: string;
  location: string;
  year: string;
}

export interface ConventionSectionConfig {
  id: string;
  title: string;
  icon: ComponentType<{ className?: string }>;
  activityHeader?: string;
  activityCountLabel?: string;
  activities: SectionActivityItem[];
  emptyState?: {
    message: string;
    actionLabel?: string;
    actionHref?: string;
  };
  primaryAction: {
    label: string;
    shortLabel?: string;
    href: string;
    isExternal?: boolean;
  };
  secondaryAction?: {
    label: string;
    shortLabel?: string;
    href?: string;
    icon?: ComponentType<{ className?: string }>;
    disabled?: boolean;
    disabledReason?: string;
  };
  colSpan?: 1 | 2;
  customContent?: ReactNode;
}

export interface ConventionSectionsProps {
  convention: Convention;
  sections?: ConventionSectionConfig[];
  extraSections?: ConventionSectionConfig[];
  className?: string;
}

export interface ConventionRequestResponse {
  id: number;
  name: string;
  venue_name: string | null;
  city: string | null;
  country: string | null;
  starts_at: string;
  ends_at: string;
  website_url: string | null;
  map_url: string | null;
  banner: string | null;
  notes: string;
  contact_email: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}
