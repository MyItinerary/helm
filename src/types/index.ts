export type AdminRole = 'admin' | 'superadmin'

export interface Category {
  id: number
  parent_id: number | null
  slug: string
  text: string
  weight: number
  category_type: string
  is_active: boolean
  created_at: string
  updated_at: string
  admin_id: string | null
}

export interface CategoryCreate {
  parent_id?: number | null
  slug: string
  text: string
  weight: number
  category_type: string
  is_active?: boolean
}

export type CategoryUpdate = Partial<CategoryCreate>

export interface Admin {
  id: string
  email: string
  full_name?: string
  is_superadmin: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Profile {
  full_name?: string
  avatar_url?: string
  bio?: string
  home_country?: string
  preferred_currency?: string
  preferred_language?: string
  date_of_birth?: string
  energy_level?: string
  interests?: string[]
  social_style?: string
  budget_range?: string
  comfort_level?: string
  trip_intent?: string[]
  completed?: boolean
}

export interface User {
  id: string
  email?: string
  signup_type: string
  is_email_verified: boolean
  is_temp: boolean
  created_at: string
  updated_at: string
  /** Set once the account was deleted and its personal details removed. */
  anonymised_at?: string | null
}

export interface UserDetail extends User {
  profile?: Profile
}

export interface Guide {
  id: string
  display_name: string
  email?: string | null
  headline?: string
  about?: string
  city?: string
  country?: string
  languages?: string[]
  specialities?: string[]
  hourly_rate?: number
  currency?: string
  is_verified: boolean
  verification_level: 'none' | 'basic' | 'enhanced'
  rating_avg?: number
  rating_count?: number
  created_at: string
  updated_at?: string
  verification?: GuideVerification
}

export interface GuideVerification {
  id: number
  guide_id: string
  id_document_type?: string
  id_document_number?: string
  /** From the become-a-guide application on the website. */
  applicant_type?: 'individual' | 'business' | null
  full_name?: string | null
  date_of_birth?: string | null
  phone_number?: string | null
  city?: string | null
  website?: string | null
  business_name?: string | null
  status: 'pending' | 'approved' | 'rejected'
  notes?: string
  submitted_at: string
  reviewed_at?: string
}

export interface ExperienceRequirements {
  fitness_level?: string
  age?: string
  accessibility?: string
}

export interface SafetyInfo {
  riskLevel: string
  notes: string[]
  recommendedTimeOfDay?: string
  // Replaced by Experience.accessibility; older listings still have it.
  mobilityAccessibility?: string
  emergencyGuidance?: string
}

export type FitnessLevel = 'easy' | 'moderate' | 'high' | 'very_high' | 'not_applicable'
export type AgePolicy = 'all_ages' | 'minimum_age' | 'adult_required_under' | 'adults_only'
export type Accessibility = 'wheelchair_accessible' | 'partly_accessible' | 'not_suitable' | 'not_confirmed'
export type RefundPolicy = 'full_refund_until' | 'non_refundable' | 'custom'

// Keys of itin's publish checklist (missing_for_publish), in form order.
export type PublishChecklistItem =
  | 'fitness' | 'age' | 'accessibility' | 'max_group_size' | 'meeting_landmark' | 'pin' | 'photo'

export interface Experience {
  id: string
  title: string
  headline?: string
  description?: string
  city?: string
  country?: string
  latitude?: number
  longitude?: number
  duration_minutes?: number
  group_size_min?: number
  group_size_max?: number
  // Cheapest ticket on sale and its unit; null when there are no ticket types.
  price_from?: number | null
  price_unit?: 'per_person' | 'per_booking' | 'per_day' | null
  currency?: string
  status: 'ACTIVE' | 'INACTIVE'
  guide_id: string
  guide?: Pick<Guide, 'id' | 'display_name'>
  interest_tags?: string[]
  energy_level?: string
  budget_range?: string
  social_style?: string[]
  comfort_level?: string
  time_of_day?: string
  schedule_type?: 'one_off' | 'recurring'
  event_start_date?: string
  event_end_date?: string
  start_time?: string
  recurrence_type?: 'daily' | 'weekly' | 'monthly' | 'yearly'
  recurrence_interval?: number
  recurrence_days?: string[]
  recurrence_month_mode?: 'day_of_month' | 'day_of_week'
  recurrence_month_days?: number[]
  recurrence_week_of_month?: number
  recurrence_weekday?: string
  recurrence_start_date?: string
  recurrence_end_type?: 'never' | 'on_date' | 'after_occurrences'
  recurrence_end_date?: string
  recurrence_count?: number
  // IANA zone the schedule's times are in, e.g. "Africa/Lagos".
  timezone?: string
  // Session start times each day the schedule runs ("HH:MM:SS"); start_time is the first.
  start_times?: string[] | null
  // Recurring only: days each session lasts.
  length_days?: number | null
  // Last day of the last session; null when unknown or never ending.
  schedule_ends_on?: string | null
  is_featured?: boolean
  cover_image_url?: string
  // Every photo, in display order; the first is the cover.
  images?: string[]
  booking_url?: string
  what_you_will_do?: string[]
  whats_included?: string[]
  whats_not_included?: string[]
  requirements?: ExperienceRequirements
  safety_info?: SafetyInfo
  cancellation_policy?: string
  // Shown to guests only once they've booked.
  meeting_instructions?: string | null
  what_to_bring?: string | null
  itinerary?: ItineraryStep[] | null
  // Fit and logistics
  fitness_level?: FitnessLevel | null
  fitness_note?: string | null
  age_policy?: AgePolicy | null
  min_age?: number | null
  age_note?: string | null
  accessibility?: Accessibility | null
  accessibility_note?: string | null
  languages?: string[] | null
  weather_dependent?: boolean
  pickup_available?: boolean
  pickup_note?: string | null
  // Public, unlike meeting_instructions.
  meeting_landmark?: string | null
  meeting_photo_url?: string | null
  // Every place, the main meeting point first (the website saves these).
  // Null when there's only the meeting point above.
  locations?: ExperienceLocation[] | null
  // One item per entry; highlights replaces what_you_will_do.
  highlights?: string[] | null
  what_to_bring_items?: string[] | null
  not_suitable_for?: string[] | null
  know_before_you_go?: string[] | null
  refund_policy?: RefundPolicy | null
  free_cancellation_hours?: number | null
  // Admin responses: what the publish checklist still needs.
  missing_for_publish?: PublishChecklistItem[] | null
  // Host listings go live straight away; null until an admin has checked it.
  reviewed_at?: string | null
  // Why an admin took the listing down.
  review_note?: string | null
  created_at: string
  updated_at?: string
}

export interface ExperienceLocation {
  name: string
  latitude?: number | null
  longitude?: number | null
  city?: string | null
  area?: string | null
}

export interface ItineraryStep {
  title: string
  description?: string | null
}

export interface Booking {
  id: string
  user_id: string
  guide_id: string
  experience_id: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'expired'
  payment_status: 'unpaid' | 'paid' | 'refunded' | 'partial'
  // itin returns money as decimal strings ("12000.00").
  price_total?: string | number | null
  refunded_amount?: string | number | null
  currency?: string
  payment_provider?: 'stripe' | 'paystack' | 'nomba'
  // When the session starts (UTC). Null for bookings with no set time.
  requested_datetime?: string | null
  // When the session (all its days) ends (UTC), and the zone it runs in.
  session_end_at?: string | null
  session_timezone?: string | null
  party_size?: number | null
  created_at: string
  user?: Pick<User, 'id' | 'email'>
  guide?: Pick<Guide, 'id' | 'display_name'>
  experience?: Pick<Experience, 'id' | 'title'>
  // Sent by itin with every booking.
  experience_title?: string | null
}

export interface Payment {
  id: string
  booking_id: string
  amount: number
  currency: string
  provider: 'stripe' | 'paystack' | 'nomba'
  status: 'pending' | 'completed' | 'failed' | 'refunded'
  created_at: string
}

export interface DashboardStats {
  total_users: number
  total_guides: number
  active_bookings: number
  monthly_revenue: number
  pending_verifications: number
  bookings_by_month: Array<{ month: string; count: number; revenue: number }>
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export type SocialMediaPlatform = "reddit" | "twitter" | "instagram" | "facebook";

export type TemporaryExperienceStatus = "pending" | "approved" | "rejected";

export type GeneratedExperienceJson = {
  title?: string;
  headline?: string;
  description?: string;
  city?: string;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
  duration_minutes?: number | null;
  price_from?: number | null;
  currency?: string;
  interest_tags?: string[];
  energy_level?: "chill" | "balanced" | "high" | string;
  budget_range?: "low" | "medium" | "high" | string;
  social_style?: string[];
  comfort_level?: "tourist" | "mixed" | "local" | string;
  time_of_day?: "morning" | "afternoon" | "evening" | "night" | string;
  what_you_will_do?: string[];
  whats_included?: string[];
  whats_not_included?: string[];
  requirements?: {
    fitness?: string;
    age?: string;
    accessibility?: string;
    [key: string]: unknown;
  };
  safety_info?: {
    riskLevel?: string;
    notes?: string[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

export type TemporaryExperience = {
  id: string;
  generated_experience_json: GeneratedExperienceJson;
  social_media: SocialMediaPlatform | string;
  social_media_text: string;
  social_media_url?: string | null;
  social_media_post_id?: string | null;
  social_media_author?: string | null;
  media_url?: string | null;
  status: TemporaryExperienceStatus | string;
  experience_id?: string | null;
  reviewed_by_admin_id?: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at?: string | null;
};

export type SocialMediaImportRequest = {
  platforms: SocialMediaPlatform[];
  keywords: string[];
  days: number;
};

export type SocialMediaImportResponse = {
  total_found: number;
  total_analyzed: number;
  temporary_experiences_created: number;
  duplicates_skipped: number;
  skipped: number;
  errors: string[];
};

// One line of the NDJSON stream returned by POST /admin/social-media/import — see
// itin/app/core/services/social_media.py::SocialMediaImportSvc.run_import.
export type ImportProgressEvent =
  | { type: 'start'; platforms: SocialMediaPlatform[]; keywords: string[]; days: number; provider: string }
  | { type: 'phase'; phase: 'searching'; platform: string }
  | { type: 'phase'; phase: 'searched'; platform: string; found: number }
  | { type: 'phase'; phase: 'analyzing'; total: number }
  | { type: 'platform_error'; platform: string; message: string }
  | {
      type: 'item';
      current: number;
      total: number;
      platform: string;
      post_id: string;
      outcome: 'created' | 'duplicate' | 'error' | 'no_result';
      message: string;
    }
  | { type: 'fatal'; message: string }
  | { type: 'done'; summary: SocialMediaImportResponse };

export interface LoginResponse {
  access_token: string
  token_type: string
  role: AdminRole
}

export interface PaymentProviderSetting {
  /** nomba takes every new booking; legacy = Paystack for NGN, Stripe otherwise. */
  payment_provider: 'nomba' | 'legacy'
  nomba_configured?: boolean
  nomba_environment?: 'sandbox' | 'live'
}
