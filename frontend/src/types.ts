// Mirrors the backend's enums and TicketResponse. Arrays (not TS enums) so the
// values can also drive <select> options.

export const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const
export type Status = (typeof STATUSES)[number]

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const
export type Priority = (typeof PRIORITIES)[number]

export const CATEGORIES = [
  'BILLING',
  'DEVICE_MALFUNCTION',
  'ACCOUNT_ACCESS',
  'SHIPPING',
  'GENERAL_INQUIRY',
  'UNCATEGORIZED',
] as const
export type Category = (typeof CATEGORIES)[number]

export type Ticket = {
  id: number
  title: string
  description: string
  category: Category
  priority: Priority
  status: Status
  triageReason: string | null
  createdAt: string
}

export type NewTicket = {
  title: string
  description: string
}

/** An empty string means "no filter". */
export type TicketFilters = {
  status: Status | ''
  priority: Priority | ''
}

// Same limits as the backend's validation.
export const TITLE_MAX = 200
export const DESCRIPTION_MAX = 2000
