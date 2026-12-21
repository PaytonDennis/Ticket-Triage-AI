import type { Ticket } from './types.ts'

export function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 1,
    title: 'Glucose meter shows error E3',
    customerName: 'Ada Park',
    customerAge: 72,
    description: 'Every test strip fails with E3 since this morning.',
    category: 'DEVICE_MALFUNCTION',
    priority: 'URGENT',
    status: 'OPEN',
    triageReason: 'Customer cannot use their device.',
    createdAt: '2026-12-01T15:30:00Z',
    ...overrides,
  }
}
