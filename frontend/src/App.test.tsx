import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api.ts'
import App from './App.tsx'
import { makeTicket } from './testData.ts'

vi.mock('./api.ts')

describe('App', () => {
  beforeEach(() => {
    vi.mocked(api.listTickets).mockResolvedValue([
      makeTicket({ id: 1, title: 'Charged twice', category: 'BILLING_INSURANCE' }),
      makeTicket({ id: 2, title: 'Package never arrived', category: 'APPOINTMENTS_FOLLOW_UP' }),
    ])
  })

  it('loads and shows tickets', async () => {
    render(<App />)

    expect(await screen.findByText('Charged twice')).toBeInTheDocument()
    expect(screen.getByText('Package never arrived')).toBeInTheDocument()
    expect(api.listTickets).toHaveBeenCalledWith({ status: '', priority: '' })
  })

  it('reloads with the chosen filter', async () => {
    render(<App />)
    await screen.findByText('Charged twice')

    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'URGENT')

    expect(api.listTickets).toHaveBeenLastCalledWith({ status: '', priority: 'URGENT' })
  })

  it('shows an error when the API is unreachable', async () => {
    vi.mocked(api.listTickets).mockRejectedValue(new Error('Failed to fetch'))

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to fetch')
  })
})

describe('App ticket details', () => {
  beforeEach(() => {
    vi.mocked(api.listTickets).mockResolvedValue([makeTicket({ id: 1, title: 'Charged twice' })])
  })

  it('opens a ticket and updates its status', async () => {
    vi.mocked(api.updateTicketStatus).mockResolvedValue(
      makeTicket({ id: 1, title: 'Charged twice', status: 'RESOLVED' }),
    )
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: /Charged twice/ }))
    const details = screen.getByRole('region', { name: 'Ticket details' })
    await userEvent.selectOptions(within(details).getByLabelText('Status'), 'RESOLVED')

    expect(api.updateTicketStatus).toHaveBeenCalledWith(1, 'RESOLVED')
    expect(api.listTickets).toHaveBeenCalledTimes(2)
  })
})

describe('App create ticket', () => {
  it('creates a ticket and shows its AI triage', async () => {
    vi.mocked(api.listTickets).mockResolvedValue([])
    vi.mocked(api.createTicket).mockResolvedValue(
      makeTicket({ id: 9, title: 'Cuff will not inflate', triageReason: 'Device cannot take readings.' }),
    )
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'New ticket' }))
    await userEvent.type(screen.getByLabelText('Title'), 'Cuff will not inflate')
    await userEvent.type(screen.getByLabelText('Name'), 'Ada Park')
    await userEvent.type(screen.getByLabelText('Age'), '72')
    await userEvent.type(screen.getByLabelText('Description'), 'Blood pressure cuff stays flat.')
    const details = screen.getByRole('region', { name: 'Ticket details' })
    await userEvent.selectOptions(within(details).getByLabelText('Priority'), 'MEDIUM')
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(api.createTicket).toHaveBeenCalledWith({
      title: 'Cuff will not inflate',
      customerName: 'Ada Park',
      customerAge: 72,
      description: 'Blood pressure cuff stays flat.',
      priority: 'MEDIUM',
    })
    expect(await screen.findByRole('heading', { name: 'Cuff will not inflate' })).toBeInTheDocument()
    expect(screen.getByText('Device cannot take readings.')).toBeInTheDocument()
  })
})

describe('App edit ticket', () => {
  it('edits a ticket and shows the saved result', async () => {
    vi.mocked(api.listTickets).mockResolvedValue([makeTicket({ id: 3, title: 'Charged twice', status: 'IN_PROGRESS' })])
    vi.mocked(api.updateTicket).mockResolvedValue(
      makeTicket({ id: 3, title: 'Charged three times', status: 'IN_PROGRESS', category: 'BILLING_INSURANCE' }),
    )
    render(<App />)

    await userEvent.click(await screen.findByRole('button', { name: /Charged twice/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const details = screen.getByRole('region', { name: 'Ticket details' })
    await userEvent.clear(within(details).getByLabelText('Title'))
    await userEvent.type(within(details).getByLabelText('Title'), 'Charged three times')
    await userEvent.selectOptions(within(details).getByLabelText('Category'), 'BILLING_INSURANCE')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateTicket).toHaveBeenCalledWith(3, {
      title: 'Charged three times',
      customerName: 'Ada Park',
      customerAge: 72,
      description: 'Every test strip fails with E3 since this morning.',
      priority: 'URGENT',
      category: 'BILLING_INSURANCE',
      status: 'IN_PROGRESS',
    })
    expect(await screen.findByRole('heading', { name: 'Charged three times' })).toBeInTheDocument()
  })
})
