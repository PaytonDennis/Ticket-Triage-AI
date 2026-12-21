export const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const
export type Status = (typeof STATUSES)[number]

export const PRIORITIES = ['LOW', 'MEDIUM', 'URGENT'] as const
export type Priority = (typeof PRIORITIES)[number]

export const CATEGORIES = [
  'POSSIBLE_EMERGENCY',
  'DEVICE_RELATED_SYMPTOM',
  'SYMPTOM_REPORT',
  'GENERAL_TREATMENT',
  'MEDICATION_QUESTION',
  'DEVICE_PROBLEM',
  'APPOINTMENTS_FOLLOW_UP',
  'BILLING_INSURANCE',
  'UNCATEGORIZED',
] as const
export type Category = (typeof CATEGORIES)[number]

export type Ticket = {
  id: number
  title: string
  customerName: string | null
  customerAge: number | null
  description: string
  category: Category
  priority: Priority
  status: Status
  summary: string | null
  triageReason: string | null
  createdAt: string
}

export type NewTicket = {
  title: string
  customerName: string
  customerAge: number
  description: string
  priority: Priority
}

export type TicketChanges = NewTicket & {
  category: Category
}

export type TicketUpdate = TicketChanges & {
  status: Status
}

export type TicketFilters = {
  status: Status | ''
  priority: Priority | ''
}

export const TITLE_MAX = 200
export const DESCRIPTION_MAX = 2000
export const CUSTOMER_NAME_MAX = 100
export const CUSTOMER_AGE_MAX = 130
