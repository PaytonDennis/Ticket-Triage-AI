import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeTicket } from '../testData.ts'
import TicketDetail from './TicketDetail.tsx'

describe('TicketDetail', () => {
  it('shows the description and the AI triage', () => {
    render(<TicketDetail ticket={makeTicket()} onStatusChange={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Glucose meter shows error E3' })).toBeInTheDocument()
    expect(screen.getByText('Every test strip fails with E3 since this morning.')).toBeInTheDocument()
    expect(screen.queryByText('Meter rejects every test strip with error E3.')).not.toBeInTheDocument()
    expect(screen.getByText('Customer cannot use their device.')).toBeInTheDocument()
    expect(screen.getByText('Ada Park')).toBeInTheDocument()
    expect(screen.getByText('72')).toBeInTheDocument()
  })

  it('shows an Edit button that calls onEdit', async () => {
    const onEdit = vi.fn()
    render(<TicketDetail ticket={makeTicket()} onStatusChange={vi.fn()} onEdit={onEdit} />)

    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(onEdit).toHaveBeenCalled()
  })

  it('tells the customer to call 911 for a possible emergency', () => {
    render(<TicketDetail ticket={makeTicket({ category: 'POSSIBLE_EMERGENCY' })} onStatusChange={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Call 911 now')
    expect(screen.getByText('Possible emergency')).toBeInTheDocument()
  })

  it('shows no 911 banner for other categories', () => {
    render(<TicketDetail ticket={makeTicket({ category: 'GENERAL_TREATMENT' })} onStatusChange={vi.fn()} />)

    expect(screen.queryByText(/Call 911/)).not.toBeInTheDocument()
    expect(screen.getByText('General treatment')).toBeInTheDocument()
  })

  it('calls onStatusChange with the new status', async () => {
    const onStatusChange = vi.fn().mockResolvedValue(undefined)
    render(<TicketDetail ticket={makeTicket({ id: 7 })} onStatusChange={onStatusChange} />)

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'IN_PROGRESS')

    expect(onStatusChange).toHaveBeenCalledWith(7, 'IN_PROGRESS')
  })

  it('shows an error when the update fails', async () => {
    const onStatusChange = vi.fn().mockRejectedValue(new Error('Ticket 7 not found'))
    render(<TicketDetail ticket={makeTicket({ id: 7 })} onStatusChange={onStatusChange} />)

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'CLOSED')

    expect(await screen.findByRole('alert')).toHaveTextContent('Ticket 7 not found')
  })
})
