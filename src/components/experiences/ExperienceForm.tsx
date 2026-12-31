'use client'

import {
  Alert, Button, Card, CardBody, Col, Form, ListGroup, Modal, Row, Spinner,
} from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { experienceService, orphanedBookings } from '@/services/experience.service'
import { apiErrorDetail } from '@/services/pricing.service'
import { guideService } from '@/services/guide.service'
import { useFormDraft } from '@/hooks/use-form-draft'
import {
  newLocationSession, placeDetails, searchLocation, type LocationSuggestion,
} from '@/lib/geocoding'
import { useCategoryOptions } from '@/hooks/use-category-options'
import type { Experience, ItineraryStep } from '@/types'
import {
  formatRecurrenceSummary, withDerivedMonthFields, type RecurrenceSummaryInput,
} from '@/utils/recurrence'
import TagPillSelect from './TagPillSelect'
import CustomRecurrenceModal, { type RecurrenceFields } from './CustomRecurrenceModal'
import {
  TIMEZONE_OPTIONS, scheduleEndPreview, sessionLengthDays, shortTime,
} from '@/utils/schedule'
import ItineraryField from './ItineraryField'
import TimeInput from './TimeInput'
import ExperiencePricingManager, {
  PricingDraftEditor, newPricingDraft, pricingDraftPayload, pricingDraftProblem, type PricingContext, type PricingDraft,
} from './ExperiencePricingManager'
import ExperienceImagesField from './ExperienceImagesField'
import PreviewButton from './PreviewButton'
import InterestTagsField, { orderInterestTags } from './InterestTagsField'
import FitLogisticsSection, {
  fitLogisticsPayload, fitLogisticsProblem, toFitLogistics, type FitLogistics,
} from './FitLogisticsSection'
import ListItemsField, { cleanItems } from './ListItemsField'
import MeetingPhotoField from './MeetingPhotoField'
import NeedsDetailsPanel from './NeedsDetailsPanel'
import { missingForPublish } from '@/utils/publish'

// headline is the short description, as on the website. Helm used to write one
// of these category ids into it instead, and the mobile app still groups
// experiences by them, so the form says so when a listing still has one.
const LEGACY_HEADLINE_CATEGORIES: Record<string, string> = {
  food: 'Local food & drinks',
  culture: 'Culture & history',
  nature: 'Nature & outdoors',
  nightlife: 'Nightlife & music',
  art: 'Art & creativity',
  wellness: 'Wellness & calm',
  street_life: 'Street life',
  events: 'Events & live shows',
}
// itin's limit on headline.
const MAX_SHORT_DESCRIPTION = 500
// energy_level, budget_range, comfort_level, and social_style are admin-editable
// categories (see the Categories admin page) — their option lists are fetched
// live via useCategoryOptions() below rather than hardcoded here.
const TIME_OF_DAY_OPTIONS = ['day', 'night']
const RISK_LEVEL_OPTIONS = ['LOW', 'MEDIUM', 'HIGH']
const REFUND_POLICY_OPTIONS = [
  { id: 'full_refund_until', label: 'Full refund until a set time before' },
  { id: 'non_refundable', label: 'Non-refundable' },
  { id: 'custom', label: 'Custom (explain below)' },
]
const CURRENCY_OPTIONS = ['NGN', 'USD', 'GBP']
const DURATION_HOUR_OPTIONS = Array.from({ length: 25 }, (_, i) => String(i))
const DURATION_MIN_OPTIONS = ['0', '15', '30', '45']
const MAX_DESCRIPTION_WORDS = 500
const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)

const emptyForm = {
  title: '',
  headline: '',
  description: '',
  city: '',
  country: '',
  latitude: '',
  longitude: '',
  currency: 'NGN',
  duration_hours: '',
  duration_mins: '',
  group_size_min: '',
  group_size_max: '',
  interest_tags: [] as string[],
  energy_level: '',
  budget_range: '',
  social_style: [] as string[],
  comfort_level: '',
  time_of_day: '',
  schedule_type: '',
  event_start_date: '',
  event_end_date: '',
  start_times: [] as string[],
  timezone: '',
  length_days: '1',
  recurrence_type: '',
  recurrence_interval: '1',
  recurrence_days: [] as string[],
  recurrence_month_mode: '',
  recurrence_month_days: [] as string[],
  recurrence_week_of_month: '',
  recurrence_weekday: '',
  recurrence_start_date: '',
  recurrence_end_type: 'never',
  recurrence_end_date: '',
  recurrence_count: '',
  is_featured: false,
  highlights: [] as string[],
  whats_included: [] as string[],
  whats_not_included: [] as string[],
  what_to_bring_items: [] as string[],
  not_suitable_for: [] as string[],
  know_before_you_go: [] as string[],
  refund_policy: '',
  free_cancellation_hours: '',
  cancellation_policy: '',
  meeting_landmark: '',
  meeting_photo_url: '',
  meeting_instructions: '',
  itinerary: [] as ItineraryStep[],
  fit: toFitLogistics() as FitLogistics,
  risk_level: '',
  safety_notes: [] as string[],
  emergency_guidance: '',
  images: [] as string[],
  booking_url: '',
}

type FormState = typeof emptyForm

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean)
// Lists are always sent, so removing every item clears them.
const listPayload = (items: string[]) => cleanItems(items)

function toFormState(exp?: Partial<Experience>): FormState {
  if (!exp) return emptyForm
  return {
    title: exp.title ?? '',
    headline: exp.headline ?? '',
    description: exp.description ?? '',
    city: exp.city ?? '',
    country: exp.country ?? '',
    latitude: exp.latitude != null ? String(exp.latitude) : '',
    longitude: exp.longitude != null ? String(exp.longitude) : '',
    currency: exp.currency ?? 'NGN',
    duration_hours: exp.duration_minutes != null ? String(Math.floor(exp.duration_minutes / 60)) : '',
    duration_mins: exp.duration_minutes != null ? String(exp.duration_minutes % 60) : '',
    group_size_min: exp.group_size_min != null ? String(exp.group_size_min) : '',
    group_size_max: exp.group_size_max != null ? String(exp.group_size_max) : '',
    interest_tags: exp.interest_tags ?? [],
    energy_level: exp.energy_level ?? '',
    budget_range: exp.budget_range ?? '',
    social_style: exp.social_style ?? [],
    comfort_level: exp.comfort_level ?? '',
    time_of_day: exp.time_of_day ?? '',
    schedule_type: exp.schedule_type ?? '',
    event_start_date: exp.event_start_date ?? '',
    event_end_date: exp.event_end_date ?? '',
    // Older experiences only have start_time.
    start_times: (exp.start_times?.length ? exp.start_times : (exp.start_time ? [exp.start_time] : []))
      .map(shortTime),
    timezone: exp.timezone ?? '',
    length_days: exp.length_days != null ? String(exp.length_days) : '1',
    recurrence_type: exp.recurrence_type ?? '',
    // Legacy rows predate recurrence_interval — a bare weekly/monthly row always meant
    // "every 1"; and predate recurrence_month_mode — the only mode that existed before
    // was day-of-month, so infer it (not '') or editing an old monthly experience would
    // silently drop its recurrence_month_days in the new UI.
    recurrence_interval: exp.recurrence_interval != null ? String(exp.recurrence_interval) : '1',
    recurrence_days: exp.recurrence_days ?? [],
    recurrence_month_mode: exp.recurrence_month_mode
      ?? (exp.recurrence_month_days?.length ? 'day_of_month' : ''),
    recurrence_month_days: exp.recurrence_month_days?.map(String) ?? [],
    recurrence_week_of_month: exp.recurrence_week_of_month != null ? String(exp.recurrence_week_of_month) : '',
    recurrence_weekday: exp.recurrence_weekday ?? '',
    recurrence_start_date: exp.recurrence_start_date ?? '',
    recurrence_end_type: exp.recurrence_end_type
      ?? (exp.recurrence_end_date ? 'on_date' : (exp.recurrence_count ? 'after_occurrences' : 'never')),
    recurrence_end_date: exp.recurrence_end_date ?? '',
    recurrence_count: exp.recurrence_count != null ? String(exp.recurrence_count) : '',
    is_featured: exp.is_featured ?? false,
    // Listings the backfill hasn't reached yet start from the older fields.
    highlights: exp.highlights ?? (exp.what_you_will_do ?? []).slice(0, 5),
    whats_included: exp.whats_included ?? [],
    whats_not_included: exp.whats_not_included ?? [],
    what_to_bring_items: exp.what_to_bring_items ?? lines(exp.what_to_bring ?? ''),
    not_suitable_for: exp.not_suitable_for ?? [],
    know_before_you_go: exp.know_before_you_go ?? [],
    refund_policy: exp.refund_policy ?? '',
    free_cancellation_hours: exp.free_cancellation_hours != null ? String(exp.free_cancellation_hours) : '',
    cancellation_policy: exp.cancellation_policy ?? '',
    meeting_landmark: exp.meeting_landmark ?? '',
    meeting_photo_url: exp.meeting_photo_url ?? '',
    meeting_instructions: exp.meeting_instructions ?? '',
    itinerary: (exp.itinerary ?? []).map((step) => ({ title: step.title, description: step.description ?? '' })),
    fit: toFitLogistics(exp),
    risk_level: exp.safety_info?.riskLevel ?? '',
    safety_notes: exp.safety_info?.notes ?? [],
    emergency_guidance: exp.safety_info?.emergencyGuidance ?? '',
    // Older experiences only have a cover.
    images: exp.images?.length ? exp.images : (exp.cover_image_url ? [exp.cover_image_url] : []),
    booking_url: exp.booking_url ?? '',
  }
}

// FormState keeps every field as a string/string[] (matching the plain HTML inputs); this
// adapts the recurrence slice into the numeric shape formatRecurrenceSummary expects.
function recurrenceFieldsForSummary(form: FormState): RecurrenceSummaryInput {
  return {
    recurrence_type: (form.recurrence_type || undefined) as RecurrenceSummaryInput['recurrence_type'],
    recurrence_interval: form.recurrence_interval ? Number(form.recurrence_interval) : undefined,
    recurrence_days: form.recurrence_days,
    recurrence_month_mode: (form.recurrence_month_mode || undefined) as RecurrenceSummaryInput['recurrence_month_mode'],
    recurrence_month_days: form.recurrence_month_days.map(Number),
    recurrence_week_of_month: form.recurrence_week_of_month ? Number(form.recurrence_week_of_month) : undefined,
    recurrence_weekday: form.recurrence_weekday || undefined,
    recurrence_start_date: form.recurrence_start_date || undefined,
    recurrence_end_type: (form.recurrence_end_type || undefined) as RecurrenceSummaryInput['recurrence_end_type'],
    recurrence_end_date: form.recurrence_end_date || undefined,
    recurrence_count: form.recurrence_count ? Number(form.recurrence_count) : undefined,
  }
}

interface ExperienceFormProps {
  mode: 'create' | 'edit'
  experienceId?: string
  initialValues?: Partial<Experience>
}

export default function ExperienceForm({ mode, experienceId, initialValues }: ExperienceFormProps) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(() => toFormState(initialValues))
  // What was last saved, to tell whether the preview is out of date.
  const [saved] = useState(() => JSON.stringify(toFormState(initialValues)))
  const dirty = JSON.stringify(form) !== saved
  const queryClient = useQueryClient()
  const { byType: categoriesByType, isLoading: categoriesLoading } = useCategoryOptions()
  const socialStyleOptions = (categoriesByType.social_style ?? []).map((c) => ({ id: c.slug, label: c.text }))
  const energyOptions = categoriesByType.energy_level ?? []
  const budgetOptions = categoriesByType.budget_level ?? []
  const comfortOptions = categoriesByType.comfort_level ?? []
  const allInterestCategories = categoriesByType.interest ?? []
  const interestCategories = allInterestCategories.filter((c) => c.is_active)
  // Pickup guests are met at the meeting point, so they need the photo and instructions.
  const meetingDetailsRequired = form.fit.pickup_available
  // Places the website saved besides the main meeting point; moving the pin here clears them.
  const savedLocations = initialValues?.locations ?? []

  // Sessions lasting several days can only start at one time.
  const multiDay = sessionLengthDays(form) > 1
  // Which kinds of pricing fit, from the schedule (see ExperiencePricingManager).
  const pricingContext: PricingContext = {
    multiDay,
    dated: form.schedule_type === 'one_off' || form.schedule_type === 'recurring',
    recurring: form.schedule_type === 'recurring',
    adultsOnly: form.fit.age_policy === 'adults_only',
  }
  // A new experience's pricing, sent with it on Create.
  const [pricingDraft, setPricingDraft] = useState<PricingDraft>(newPricingDraft)
  const pricingProblem = mode === 'create' ? pricingDraftProblem(pricingDraft) : null
  const sessionTimes = (multiDay ? form.start_times.slice(0, 1) : form.start_times)
    .filter(Boolean)
    .filter((t, i, all) => all.indexOf(t) === i)
    .sort()
  const minGuests = Number(form.group_size_min || 1)
  const groupSizeInvalid = !Number.isInteger(minGuests) || minGuests < 1
    || (!!form.group_size_max && minGuests > Number(form.group_size_max))
  // The publish checklist, from what's on the form now, so it updates as they type.
  const missingDetails = missingForPublish({
    fitness_level: form.fit.fitness_level,
    age_policy: form.fit.age_policy,
    accessibility: form.fit.accessibility,
    group_size_max: form.group_size_max,
    meeting_landmark: form.meeting_landmark,
    latitude: form.latitude,
    longitude: form.longitude,
    photos: form.images.length,
  })
  // Rules itin enforces on save, checked here so the button says why.
  const detailsProblem = fitLogisticsProblem(form.fit)
    ?? (meetingDetailsRequired && (!form.meeting_photo_url || !form.meeting_instructions.trim())
      ? 'Pickup is ticked, so add a meeting photo and meeting instructions, or untick pickup.' : null)
    ?? (form.refund_policy === 'full_refund_until' && !form.free_cancellation_hours
      ? 'Add how many hours before the start guests can cancel for a full refund.' : null)
  // Upcoming bookings the last save would strand; the admin is asked to confirm.
  const [strandedBookings, setStrandedBookings] = useState<number | null>(null)

  // Who the listing is attributed to. Blank: the admin's own MyJourny account.
  const [organiserId, setOrganiserId] = useState('')
  const { data: organisers } = useQuery({
    queryKey: ['guides', 'organiser-options'],
    queryFn: () => guideService.list({ limit: 100 }),
    enabled: mode === 'create',
  })

  // A new listing is kept in this browser as it's filled in.
  const draftKey = 'helm:experience-draft:new'
  const draftValue = { form, organiserId, pricingDraft }
  const { stored: storedDraft, clear: clearDraft } = useFormDraft(
    draftKey, mode === 'create', draftValue, !dirty && !organiserId,
  )

  const { mutate, isPending } = useMutation({
    mutationFn: ({ confirm = false }: { confirm?: boolean } = {}) => {
      const payload = {
        title: form.title,
        headline: form.headline || undefined,
        description: form.description || undefined,
        city: form.city || undefined,
        country: form.country || undefined,
        latitude: form.latitude ? Number(form.latitude) : undefined,
        longitude: form.longitude ? Number(form.longitude) : undefined,
        currency: form.currency || undefined,
        duration_minutes: (form.duration_hours || form.duration_mins)
          ? Number(form.duration_hours || 0) * 60 + Number(form.duration_mins || 0)
          : undefined,
        group_size_min: form.group_size_min ? Number(form.group_size_min) : undefined,
        group_size_max: form.group_size_max ? Number(form.group_size_max) : undefined,
        // Each category's slug before its subcategories', as the website saves them.
        interest_tags: form.interest_tags.length
          ? orderInterestTags(allInterestCategories, form.interest_tags) : undefined,
        energy_level: form.energy_level || undefined,
        budget_range: form.budget_range || undefined,
        social_style: form.social_style.length ? form.social_style : undefined,
        comfort_level: form.comfort_level || undefined,
        time_of_day: form.time_of_day || undefined,
        schedule_type: form.schedule_type || undefined,
        event_start_date: form.schedule_type === 'one_off' ? (form.event_start_date || undefined) : undefined,
        event_end_date: form.schedule_type === 'one_off' ? (form.event_end_date || undefined) : undefined,
        // The API keeps start_time (read by older apps) in step with start_times;
        // listed here so clearing the schedule clears it too.
        start_time: undefined,
        start_times: form.schedule_type && sessionTimes.length ? sessionTimes : undefined,
        // Blank: the API uses the country's zone.
        timezone: form.timezone || undefined,
        length_days: form.schedule_type === 'recurring' && form.length_days
          ? Number(form.length_days) : undefined,
        recurrence_type: form.schedule_type === 'recurring' ? (form.recurrence_type || undefined) : undefined,
        recurrence_interval: form.schedule_type === 'recurring' && form.recurrence_interval
          ? Number(form.recurrence_interval) : undefined,
        recurrence_days: form.schedule_type === 'recurring' && form.recurrence_type === 'weekly' && form.recurrence_days.length
          ? form.recurrence_days : undefined,
        recurrence_month_mode: form.schedule_type === 'recurring' && form.recurrence_type === 'monthly'
          ? (form.recurrence_month_mode || undefined) : undefined,
        recurrence_month_days: form.schedule_type === 'recurring' && form.recurrence_type === 'monthly'
          && form.recurrence_month_mode === 'day_of_month' && form.recurrence_month_days.length
          ? form.recurrence_month_days.map(Number) : undefined,
        recurrence_week_of_month: form.schedule_type === 'recurring' && form.recurrence_type === 'monthly'
          && form.recurrence_month_mode === 'day_of_week' && form.recurrence_week_of_month
          ? Number(form.recurrence_week_of_month) : undefined,
        recurrence_weekday: form.schedule_type === 'recurring' && form.recurrence_type === 'monthly'
          && form.recurrence_month_mode === 'day_of_week'
          ? (form.recurrence_weekday || undefined) : undefined,
        recurrence_start_date: form.schedule_type === 'recurring' ? (form.recurrence_start_date || undefined) : undefined,
        recurrence_end_type: form.schedule_type === 'recurring' ? (form.recurrence_end_type || undefined) : undefined,
        recurrence_end_date: form.schedule_type === 'recurring' && form.recurrence_end_type === 'on_date'
          ? (form.recurrence_end_date || undefined) : undefined,
        recurrence_count: form.schedule_type === 'recurring' && form.recurrence_end_type === 'after_occurrences' && form.recurrence_count
          ? Number(form.recurrence_count) : undefined,
        is_featured: form.is_featured,
        // The first photo is the cover. An empty list clears the photos.
        cover_image_url: form.images[0] || undefined,
        images: form.images,
        booking_url: form.booking_url || undefined,
        // what_you_will_do, what_to_bring and requirements are left out on
        // purpose: older apps still read them, so saving here mustn't clear them.
        highlights: listPayload(form.highlights),
        whats_included: listPayload(form.whats_included),
        whats_not_included: listPayload(form.whats_not_included),
        what_to_bring_items: listPayload(form.what_to_bring_items),
        not_suitable_for: listPayload(form.not_suitable_for),
        know_before_you_go: listPayload(form.know_before_you_go),
        refund_policy: form.refund_policy || undefined,
        free_cancellation_hours: form.refund_policy === 'full_refund_until' && form.free_cancellation_hours
          ? Number(form.free_cancellation_hours) : undefined,
        cancellation_policy: form.cancellation_policy || undefined,
        meeting_landmark: form.meeting_landmark.trim() || undefined,
        meeting_photo_url: form.meeting_photo_url || undefined,
        meeting_instructions: form.meeting_instructions.trim() || undefined,
        ...fitLogisticsPayload(form.fit),
        // Always sent, so removing every step clears the itinerary.
        itinerary: form.itinerary
          .map((step) => ({ title: step.title.trim(), description: step.description?.trim() || undefined }))
          .filter((step) => step.title),
        safety_info: form.risk_level ? {
          riskLevel: form.risk_level,
          notes: cleanItems(form.safety_notes),
          // No longer edited (replaced by Accessibility); kept for older apps.
          mobilityAccessibility: initialValues?.safety_info?.mobilityAccessibility,
          emergencyGuidance: form.emergency_guidance || undefined,
        } : undefined,
      }
      if (mode === 'edit' && experienceId) {
        // The API only changes fields it receives, so an emptied field has to be
        // sent as null to clear it; leaving it out would keep the old value.
        const update = Object.fromEntries(
          Object.entries(payload).map(([key, value]) => [key, value === undefined ? null : value]),
        )
        return experienceService.update(experienceId, update, { confirm })
      }
      // A new experience is created with all its pricing in one request, so
      // it's bookable straight away and a bad rule can't leave it half-priced.
      return experienceService.create({
        ...payload,
        ...pricingDraftPayload(pricingDraft),
        guide_id: organiserId || undefined,
      })
    },
    onSuccess: (saved) => {
      setStrandedBookings(null)
      clearDraft()
      toast.success(mode === 'edit' ? 'Experience updated' : 'Experience created')
      queryClient.invalidateQueries({ queryKey: ['experiences'] })
      if (mode === 'edit' && experienceId) {
        queryClient.invalidateQueries({ queryKey: ['experience', experienceId] })
        router.push('/experiences')
      } else {
        router.push(`/experiences/${saved.id}/edit`)
      }
    },
    onError: (error) => {
      const stranded = orphanedBookings(error)
      if (stranded != null) {
        setStrandedBookings(stranded)
        return
      }
      toast.error(apiErrorDetail(error, mode === 'edit' ? 'Failed to update experience' : 'Failed to create experience'))
    },
  })

  const set = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const setDescription = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const { value } = e.target
    if (countWords(value) > MAX_DESCRIPTION_WORDS) return
    setForm((f) => ({ ...f, description: value }))
  }

  const setSelect = (field: keyof FormState) => (
    e: React.ChangeEvent<HTMLSelectElement>,
  ) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const setMulti = (field: 'interest_tags' | 'social_style') => (next: string[]) => setForm((f) => ({ ...f, [field]: next }))
  type ListField = 'highlights' | 'whats_included' | 'whats_not_included' | 'what_to_bring_items'
    | 'not_suitable_for' | 'know_before_you_go' | 'safety_notes'
  const setList = (field: ListField) => (next: string[]) => setForm((f) => ({ ...f, [field]: next }))
  const setFit = (patch: Partial<FitLogistics>) => setForm((f) => ({ ...f, fit: { ...f.fit, ...patch } }))

  const setStartTime = (index: number, next: string) => setForm((f) => {
    const times = f.start_times.length ? [...f.start_times] : ['']
    times[index] = next
    return { ...f, start_times: times }
  })
  const addStartTime = () => setForm((f) => ({ ...f, start_times: [...(f.start_times.length ? f.start_times : ['']), ''] }))
  const removeStartTime = (index: number) => setForm((f) => ({
    ...f, start_times: f.start_times.filter((_, i) => i !== index),
  }))

  const [showRecurrenceModal, setShowRecurrenceModal] = useState(false)
  const recurrenceFields: RecurrenceFields = {
    recurrence_type: form.recurrence_type,
    recurrence_interval: form.recurrence_interval,
    recurrence_days: form.recurrence_days,
    recurrence_month_mode: form.recurrence_month_mode,
    recurrence_month_days: form.recurrence_month_days,
    recurrence_week_of_month: form.recurrence_week_of_month,
    recurrence_weekday: form.recurrence_weekday,
    recurrence_end_type: form.recurrence_end_type,
    recurrence_end_date: form.recurrence_end_date,
    recurrence_count: form.recurrence_count,
  }
  const saveRecurrence = (next: RecurrenceFields) => setForm((f) => ({ ...f, ...next }))

  const [locationQuery, setLocationQuery] = useState('')
  const [locationResults, setLocationResults] = useState<LocationSuggestion[]>([])
  const [showLocationResults, setShowLocationResults] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // One Google search session per pick, so the typing and the pick are billed together.
  const locationSession = useRef(newLocationSession())

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!locationQuery.trim()) {
      setLocationResults([])
      return undefined
    }
    debounceRef.current = setTimeout(() => {
      searchLocation(locationQuery, locationSession.current)
        .then((results) => {
          setLocationResults(results)
          setShowLocationResults(true)
        })
        .catch(() => setLocationResults([]))
    }, 450)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [locationQuery])

  const selectLocation = (suggestion: LocationSuggestion) => {
    setLocationQuery(suggestion.label)
    setShowLocationResults(false)
    const session = locationSession.current
    locationSession.current = newLocationSession()
    placeDetails(suggestion, session)
      .then((result) => setForm((f) => ({
        ...f,
        city: result.city ?? f.city,
        country: result.country ?? f.country,
        latitude: String(result.lat),
        longitude: String(result.lon),
      })))
      .catch(() => toast.error("Couldn't look up that place. Pick it again or fill in the fields below."))
  }

  const [isUploadingImages, setIsUploadingImages] = useState(false)
  const setImages = (update: (prev: string[]) => string[]) => setForm((f) => ({ ...f, images: update(f.images) }))

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h4 className="mb-0">{mode === 'edit' ? 'Edit Experience' : 'Create Experience'}</h4>
        {mode === 'edit' && experienceId && (
          <div className="d-flex align-items-center gap-2">
            {dirty && <span className="small text-muted">The preview shows the last saved version.</span>}
            <PreviewButton experienceId={experienceId} />
          </div>
        )}
      </div>

      <NeedsDetailsPanel missing={missingDetails} live={initialValues?.status === 'ACTIVE'} />
      {mode === 'create' && storedDraft && (
        <Alert variant="info" className="small py-2 d-flex justify-content-between align-items-center">
          <span>You have an unsaved draft of a new experience on this computer
            {storedDraft.form.title ? <> (&ldquo;{storedDraft.form.title}&rdquo;)</> : null}.
            Photos still uploading aren&apos;t kept.</span>
          <span className="d-flex gap-2">
            <Button size="sm" variant="primary" onClick={() => {
              setForm({ ...toFormState(), ...storedDraft.form })
              setOrganiserId(storedDraft.organiserId ?? '')
              if (storedDraft.pricingDraft) setPricingDraft(storedDraft.pricingDraft)
              clearDraft()
            }}>Restore</Button>
            <Button size="sm" variant="outline-secondary" onClick={clearDraft}>Discard</Button>
          </span>
        </Alert>
      )}
      {mode === 'create' && missingDetails.length > 0 && (
        <p className="small text-muted">You can create it now; it&apos;s saved as inactive until these are added.</p>
      )}

      <Card>
        <CardBody>
          <h6 className="text-uppercase text-muted small mb-3">Basic Info</h6>
          {mode === 'create' && (
            <Form.Group className="mb-3">
              <Form.Label>Organiser</Form.Label>
              <Form.Select value={organiserId} onChange={(e) => setOrganiserId(e.target.value)}>
                <option value="">MyJourny (my account)</option>
                {(organisers?.items ?? []).map((g) => (
                  <option key={g.id} value={g.id}>{g.display_name}{g.email ? ` (${g.email})` : ''}</option>
                ))}
              </Form.Select>
              <Form.Text className="text-muted">Who the listing is shown under. If your admin email isn&apos;t linked to a MyJourny host account, pick one here.</Form.Text>
            </Form.Group>
          )}
          <Form.Group className="mb-3">
            <Form.Label>Title *</Form.Label>
            <Form.Control value={form.title} onChange={set('title')} placeholder="Street food tour of Lagos" />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Short description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              maxLength={MAX_SHORT_DESCRIPTION}
              value={form.headline}
              onChange={set('headline')}
              placeholder="One or two lines that sell the experience"
            />
            <Form.Text className="text-muted d-block">
              Shown under the title on the website. {form.headline.length}/{MAX_SHORT_DESCRIPTION}
            </Form.Text>
            {LEGACY_HEADLINE_CATEGORIES[form.headline] && (
              <Form.Text className="text-warning d-block">
                This is an old category value (&quot;{LEGACY_HEADLINE_CATEGORIES[form.headline]}&quot;), not a description.
                The mobile app still groups listings by it, so replacing it moves this listing out of that group in the app.
              </Form.Text>
            )}
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control as="textarea" rows={6} value={form.description} onChange={setDescription} />
            <Form.Text className="text-muted">
              {countWords(form.description)}/{MAX_DESCRIPTION_WORDS} words. Leave a blank line between paragraphs.
            </Form.Text>
          </Form.Group>

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Location</h6>
          <Form.Group className="mb-3 position-relative">
            <Form.Label>Search location</Form.Label>
            <Form.Control
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              onFocus={() => setShowLocationResults(locationResults.length > 0)}
              onBlur={() => setTimeout(() => setShowLocationResults(false), 150)}
              placeholder="Type a place to fill city, country, latitude & longitude"
            />
            {showLocationResults && locationResults.length > 0 && (
              <ListGroup className="position-absolute w-100 shadow-sm" style={{ zIndex: 1000 }}>
                {locationResults.map((result) => (
                  <ListGroup.Item
                    key={result.placeId}
                    action
                    onMouseDown={() => selectLocation(result)}
                  >
                    {result.label}
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}
            <Form.Text className="text-muted">Powered by Google. City/country/lat/long below stay editable if you need to correct them.</Form.Text>
          </Form.Group>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>City</Form.Label>
                <Form.Control value={form.city} onChange={set('city')} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Country</Form.Label>
                <Form.Control value={form.country} onChange={set('country')} />
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Latitude</Form.Label>
                <Form.Control type="number" value={form.latitude} onChange={set('latitude')} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Longitude</Form.Label>
                <Form.Control type="number" value={form.longitude} onChange={set('longitude')} />
              </Form.Group>
            </Col>
          </Row>
          <Form.Text className="text-muted d-block mb-3">
            The pin is where guests meet you. The listing only shows the area; the exact pin goes to guests once they&apos;ve booked.
          </Form.Text>
          {savedLocations.length > 1 && (
            <Alert variant="info" className="small py-2">
              This listing has {savedLocations.length} places, set on the website. Moving the pin here clears the other places and keeps only the main meeting point.
            </Alert>
          )}
          <Form.Group className="mb-3">
            <Form.Label>Meeting landmark *</Form.Label>
            <Form.Control
              value={form.meeting_landmark}
              maxLength={120}
              onChange={set('meeting_landmark')}
              placeholder="e.g. The blue gate opposite the Marina steps"
            />
            <Form.Text className="text-muted">
              Public. How guests spot the meeting point before they book. {form.meeting_landmark.length}/120
            </Form.Text>
          </Form.Group>
          <MeetingPhotoField
            required={meetingDetailsRequired}
            url={form.meeting_photo_url}
            onChange={(meeting_photo_url) => setForm((f) => ({ ...f, meeting_photo_url }))}
            onUploadingChange={setIsUploadingImages}
          />
          <Form.Group className="mb-3">
            <Form.Label>Meeting instructions {meetingDetailsRequired ? '*' : '(optional)'}</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              maxLength={1000}
              value={form.meeting_instructions}
              onChange={set('meeting_instructions')}
              placeholder="e.g. Wait by the blue gate at the jetty and call on arrival"
            />
            <Form.Text className="text-muted">
              Private: only guests with a confirmed booking see this.
              {meetingDetailsRequired && ' Required because pickup is ticked.'}
            </Form.Text>
          </Form.Group>

          <div className="d-flex justify-content-between align-items-baseline mb-3 mt-4">
            <h6 className="text-uppercase text-muted small mb-0">Pricing &amp; Logistics</h6>
            <a href="#pricing" className="small">Guest types, add-ons &amp; discounts ↓</a>
          </div>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Currency</Form.Label>
                <Form.Select value={form.currency} onChange={setSelect('currency')}>
                  {CURRENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Duration</Form.Label>
                <div className="d-flex gap-2">
                  <Form.Select value={form.duration_hours} onChange={setSelect('duration_hours')}>
                    <option value="">Hrs</option>
                    {DURATION_HOUR_OPTIONS.map((o) => <option key={o} value={o}>{o}h</option>)}
                  </Form.Select>
                  <Form.Select value={form.duration_mins} onChange={setSelect('duration_mins')}>
                    <option value="">Mins</option>
                    {DURATION_MIN_OPTIONS.map((o) => <option key={o} value={o}>{o}m</option>)}
                  </Form.Select>
                </div>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Min group size</Form.Label>
                <Form.Control
                  type="number"
                  min={1}
                  max={form.group_size_max || undefined}
                  placeholder="1"
                  value={form.group_size_min}
                  onChange={set('group_size_min')}
                  isInvalid={groupSizeInvalid}
                />
                <Form.Control.Feedback type="invalid">Must be between 1 and the max group size.</Form.Control.Feedback>
                <Form.Text muted>
                  Bookings with fewer guests are blocked. Leave blank to allow 1 guest.{' '}
                  For a group discount, use <a href="#pricing">Discounts &amp; pricing rules</a>.
                </Form.Text>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Max group size *</Form.Label>
                <Form.Control type="number" min={1} value={form.group_size_max} onChange={set('group_size_max')} />
              </Form.Group>
            </Col>
          </Row>

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Schedule</h6>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Schedule type</Form.Label>
                <Form.Select value={form.schedule_type} onChange={setSelect('schedule_type')}>
                  <option value="">Not scheduled (bookable anytime)</option>
                  <option value="one_off">One-off event</option>
                  <option value="recurring">Recurring</option>
                </Form.Select>
              </Form.Group>
            </Col>
            {form.schedule_type === 'one_off' && (
              <>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Start date</Form.Label>
                    <Form.Control type="date" value={form.event_start_date} onChange={set('event_start_date')} />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>End date (optional)</Form.Label>
                    <Form.Control type="date" value={form.event_end_date} onChange={set('event_end_date')} />
                    <Form.Text className="text-muted">Leave blank for a single-day event.</Form.Text>
                  </Form.Group>
                </Col>
              </>
            )}
          </Row>
          {(form.schedule_type === 'one_off' || form.schedule_type === 'recurring') && (
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{multiDay ? 'Start time' : 'Start times'}</Form.Label>
                  {(form.start_times.length ? form.start_times : ['']).map((time, index) => (
                    // Index keys: rows have no identity beyond their position.
                    // eslint-disable-next-line react/no-array-index-key
                    <div key={index} className="d-flex align-items-center gap-2 mb-2">
                      <TimeInput value={time} onChange={(next) => setStartTime(index, next)} />
                      {form.start_times.length > 1 && !(multiDay && index === 0) && (
                        <Button
                          type="button"
                          variant="outline-danger"
                          size="sm"
                          aria-label="Remove time"
                          onClick={() => removeStartTime(index)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                  {multiDay ? (
                    form.start_times.length > 1 && (
                      <Form.Text className="text-danger d-block">
                        Sessions lasting several days can only start at one time; only the first is saved.
                      </Form.Text>
                    )
                  ) : (
                    <Button type="button" variant="outline-secondary" size="sm" onClick={addStartTime}>
                      Add another time
                    </Button>
                  )}
                  <Form.Text className="text-muted d-block">
                    Each time is a separate session with its own seats.
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Time zone</Form.Label>
                  <Form.Select value={form.timezone} onChange={setSelect('timezone')}>
                    <option value="">From the country</option>
                    {form.timezone && !TIMEZONE_OPTIONS.some((o) => o.id === form.timezone) && (
                      <option value={form.timezone}>{form.timezone}</option>
                    )}
                    {TIMEZONE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </Form.Select>
                  <Form.Text className="text-muted">Times above are local times in this zone.</Form.Text>
                </Form.Group>
              </Col>
            </Row>
          )}
          {form.schedule_type === 'recurring' && (
            <Row>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>Each session lasts</Form.Label>
                  <div className="d-flex align-items-center gap-2">
                    <Form.Control
                      type="number"
                      min={1}
                      max={60}
                      value={form.length_days}
                      onChange={set('length_days')}
                      style={{ maxWidth: 100 }}
                    />
                    <span>day{Number(form.length_days) === 1 ? '' : 's'}</span>
                  </div>
                  <Form.Text className="text-muted">One booking covers every day, from the start date.</Form.Text>
                </Form.Group>
              </Col>
            </Row>
          )}
          {scheduleEndPreview(form) && (
            <p className="text-muted small mb-3">
              {scheduleEndPreview(form)}
              {mode === 'edit' && initialValues?.schedule_ends_on
                && ` · currently ends ${initialValues.schedule_ends_on}`}
            </p>
          )}
          {form.schedule_type === 'recurring' && (
            <>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Runs from</Form.Label>
                    <Form.Control
                      type="date"
                      value={form.recurrence_start_date}
                      onChange={(e) => {
                        const { value } = e.target
                        setForm((f) => withDerivedMonthFields({ ...f, recurrence_start_date: value }, value))
                      }}
                    />
                    <Form.Text className="text-muted">Recurrence is anchored to this date.</Form.Text>
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Recurrence</Form.Label>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <span className="text-muted">
                    {form.recurrence_type ? formatRecurrenceSummary(recurrenceFieldsForSummary(form)) : 'No recurrence pattern set yet.'}
                  </span>
                  <Button
                    type="button"
                    variant="outline-secondary"
                    size="sm"
                    disabled={!form.recurrence_start_date}
                    onClick={() => setShowRecurrenceModal(true)}
                  >
                    {form.recurrence_type ? 'Edit recurrence' : 'Set recurrence'}
                  </Button>
                </div>
                {!form.recurrence_start_date && (
                  <Form.Text className="text-muted">Set a &quot;Runs from&quot; date first.</Form.Text>
                )}
              </Form.Group>
              <CustomRecurrenceModal
                show={showRecurrenceModal}
                onClose={() => setShowRecurrenceModal(false)}
                onSave={saveRecurrence}
                initial={recurrenceFields}
                startDate={form.recurrence_start_date}
              />
            </>
          )}

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Experience Tags</h6>
          <InterestTagsField
            categories={interestCategories}
            loading={categoriesLoading}
            value={form.interest_tags}
            onChange={setMulti('interest_tags')}
          />
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Social style</Form.Label>
                <TagPillSelect options={socialStyleOptions} value={form.social_style} onChange={setMulti('social_style')} />
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Exploration pace</Form.Label>
                <Form.Select value={form.energy_level} onChange={setSelect('energy_level')} disabled={categoriesLoading}>
                  <option value="">{categoriesLoading ? 'Loading…' : 'Select…'}</option>
                  {energyOptions.map((o) => <option key={o.id} value={o.slug}>{o.text}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Budget range</Form.Label>
                <Form.Select value={form.budget_range} onChange={setSelect('budget_range')} disabled={categoriesLoading}>
                  <option value="">{categoriesLoading ? 'Loading…' : 'Select…'}</option>
                  {budgetOptions.map((o) => <option key={o.id} value={o.slug}>{o.text}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-3">
                <Form.Label>Comfort level</Form.Label>
                <Form.Select value={form.comfort_level} onChange={setSelect('comfort_level')} disabled={categoriesLoading}>
                  <option value="">{categoriesLoading ? 'Loading…' : 'Select…'}</option>
                  {comfortOptions.map((o) => <option key={o.id} value={o.slug}>{o.text}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Time of day</Form.Label>
                <Form.Select value={form.time_of_day} onChange={setSelect('time_of_day')}>
                  <option value="">Select…</option>
                  {TIME_OF_DAY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Check
                type="checkbox"
                label="Featured"
                checked={form.is_featured}
                onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
              />
              <Form.Text className="text-muted">Shows a &quot;Featured&quot; badge in the admin list. Doesn&apos;t currently affect sort order or recommendations.</Form.Text>
            </Col>
          </Row>

          <FitLogisticsSection value={form.fit} onChange={setFit} />

          <h6 className="text-uppercase text-muted small mb-3 mt-4">What guests get</h6>
          <ListItemsField
            label="Highlights"
            items={form.highlights}
            onChange={setList('highlights')}
            maxItems={5}
            placeholder="e.g. Paddle the lagoon at sunrise"
          />
          <Row>
            <Col md={6}>
              <ListItemsField label="What's included" items={form.whats_included} onChange={setList('whats_included')} maxItems={10} />
            </Col>
            <Col md={6}>
              <ListItemsField label="What's not included" items={form.whats_not_included} onChange={setList('whats_not_included')} maxItems={10} />
            </Col>
          </Row>
          <ItineraryField
            steps={form.itinerary}
            onChange={(itinerary) => setForm((f) => ({ ...f, itinerary }))}
          />
          <ListItemsField
            label="What to bring"
            items={form.what_to_bring_items}
            onChange={setList('what_to_bring_items')}
            maxItems={15}
            placeholder="e.g. Sunscreen"
            help="Also sent with the booking and the day-of reminder."
          />
          <Row>
            <Col md={6}>
              <ListItemsField
                label="Not suitable for"
                items={form.not_suitable_for}
                onChange={setList('not_suitable_for')}
                maxItems={10}
                placeholder="e.g. Guests who can't swim"
              />
            </Col>
            <Col md={6}>
              <ListItemsField
                label="Know before you go"
                items={form.know_before_you_go}
                onChange={setList('know_before_you_go')}
                maxItems={10}
                placeholder="e.g. The start is at 6:00am"
              />
            </Col>
          </Row>

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Cancellation</h6>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Refund policy</Form.Label>
                <Form.Select value={form.refund_policy} onChange={setSelect('refund_policy')}>
                  <option value="">Select…</option>
                  {REFUND_POLICY_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            {form.refund_policy === 'full_refund_until' && (
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Hours before the start</Form.Label>
                  <Form.Control
                    type="number"
                    min={0}
                    max={720}
                    value={form.free_cancellation_hours}
                    onChange={set('free_cancellation_hours')}
                    placeholder="24"
                  />
                  <Form.Text className="text-muted">The page shows the exact date and time this falls on for each session.</Form.Text>
                </Form.Group>
              </Col>
            )}
          </Row>
          <Form.Group className="mb-3">
            <Form.Label>Policy details (optional)</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.cancellation_policy} onChange={set('cancellation_policy')} />
            <Form.Text className="text-muted">Extra detail shown with the policy. Refunds are always actioned by an admin.</Form.Text>
          </Form.Group>

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Safety Info (optional)</h6>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Risk level</Form.Label>
                <Form.Select value={form.risk_level} onChange={setSelect('risk_level')}>
                  <option value="">None</option>
                  {RISK_LEVEL_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <ListItemsField label="Safety notes" items={form.safety_notes} onChange={setList('safety_notes')} maxItems={8} />
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Emergency guidance</Form.Label>
                <Form.Control as="textarea" rows={2} value={form.emergency_guidance} onChange={set('emergency_guidance')} />
              </Form.Group>
            </Col>
          </Row>

          <h6 className="text-uppercase text-muted small mb-3 mt-4">Media &amp; Links</h6>
          <Row>
            <Col md={12}>
              <ExperienceImagesField images={form.images} onChange={setImages} onUploadingChange={setIsUploadingImages} />
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Booking URL</Form.Label>
                <Form.Control value={form.booking_url} onChange={set('booking_url')} placeholder="https://…" />
                <Form.Text className="text-muted">External link where guests complete booking (e.g. Viator, GetYourGuide, or the guide&apos;s own booking page). The page then hides its booking card.</Form.Text>
              </Form.Group>
            </Col>
          </Row>

          {mode === 'create' && (
            <PricingDraftEditor
              value={pricingDraft}
              onChange={setPricingDraft}
              currency={form.currency || 'NGN'}
              context={pricingContext}
            />
          )}

          {pricingProblem && <Alert variant="warning" className="small py-2 mt-3">{pricingProblem}</Alert>}
          {detailsProblem && <Alert variant="warning" className="small py-2 mt-3">{detailsProblem}</Alert>}
          <div className="d-flex gap-2 pt-2">
            <Button variant="primary" disabled={!form.title || groupSizeInvalid || !!pricingProblem || !!detailsProblem || isPending || isUploadingImages} onClick={() => mutate({})}>
              {isPending ? <Spinner size="sm" /> : (mode === 'edit' ? 'Save changes' : 'Create')}
            </Button>
            <Button variant="outline-secondary" onClick={() => router.back()}>Cancel</Button>
            {mode === 'create' && <span className="small text-muted align-self-center">Your progress is kept on this computer.</span>}
          </div>
        </CardBody>
      </Card>

      {mode === 'edit' && experienceId && <ExperiencePricingManager experienceId={experienceId} context={pricingContext} />}

      <Modal show={strandedBookings != null} onHide={() => setStrandedBookings(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Bookings would lose their session</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {strandedBookings} upcoming booking{strandedBookings === 1 ? ' is' : 's are'} on a session this change
          removes or moves. {strandedBookings === 1 ? 'It keeps' : 'They keep'} the old time, which won&apos;t be on
          the schedule any more. Contact the customers or cancel those bookings before saving, or save anyway.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setStrandedBookings(null)}>Go back</Button>
          <Button variant="danger" disabled={isPending || isUploadingImages} onClick={() => mutate({ confirm: true })}>
            {isPending ? <Spinner size="sm" /> : 'Save anyway'}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}
