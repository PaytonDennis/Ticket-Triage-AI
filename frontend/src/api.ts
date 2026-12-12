import type { NewTicket, Status, Ticket, TicketFilters } from './types.ts'

// Set VITE_API_URL in .env.local (dev) or in Vercel's project settings (production).
const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '')

/** Error with the message from the backend's problem-detail body. */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type ProblemDetail = {
  detail?: string
  errors?: Record<string, string>
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })

  if (!response.ok) {
    throw new ApiError(response.status, await readErrorMessage(response))
  }
  return (await response.json()) as T
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as ProblemDetail
    if (problem.errors) {
      return Object.entries(problem.errors)
        .map(([field, message]) => `${field} ${message}`)
        .join('; ')
    }
    return problem.detail ?? `Request failed (${response.status})`
  } catch {
    return `Request failed (${response.status})`
  }
}

export function listTickets(filters: TicketFilters): Promise<Ticket[]> {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.priority) params.set('priority', filters.priority)
  const query = params.toString()
  return request<Ticket[]>(`/api/tickets${query ? `?${query}` : ''}`)
}

export function getTicket(id: number): Promise<Ticket> {
  return request<Ticket>(`/api/tickets/${id}`)
}

export function createTicket(ticket: NewTicket): Promise<Ticket> {
  return request<Ticket>('/api/tickets', { method: 'POST', body: JSON.stringify(ticket) })
}

export function updateTicketStatus(id: number, status: Status): Promise<Ticket> {
  return request<Ticket>(`/api/tickets/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
