import type { Category } from './types.ts'

const CATEGORY_LABELS: Record<Category, string> = {
  POSSIBLE_EMERGENCY: 'Possible emergency',
  DEVICE_RELATED_SYMPTOM: 'Device-related symptom',
  SYMPTOM_REPORT: 'Symptom report',
  GENERAL_TREATMENT: 'General treatment',
  MEDICATION_QUESTION: 'Medication question',
  DEVICE_PROBLEM: 'Device problem',
  APPOINTMENTS_FOLLOW_UP: 'Appointments & follow-up',
  BILLING_INSURANCE: 'Billing & insurance',
  UNCATEGORIZED: 'Uncategorized',
}

export function formatLabel(value: string): string {
  const words = value.toLowerCase().split('_').join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function categoryLabel(category: Category): string {
  return CATEGORY_LABELS[category] ?? formatLabel(category)
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
