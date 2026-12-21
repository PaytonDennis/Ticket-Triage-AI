import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeTicket } from '../testData.ts'
import TicketCard from './TicketCard.tsx'

describe('TicketCard', () => {
  it('shows the title, category, status and AI summary', () => {
    render(<TicketCard ticket={makeTicket()} />)

    expect(screen.getByText('Glucose meter shows error E3')).toBeInTheDocument()
    expect(screen.getByText('Device problem')).toBeInTheDocument()
    expect(screen.getByText('Urgent')).toHaveClass('priority-badge--urgent')
    expect(screen.getByText('Open')).toBeInTheDocument()
    expect(screen.getByText('Meter rejects every test strip with error E3.')).toBeInTheDocument()
    expect(screen.queryByText('Every test strip fails with E3 since this morning.')).not.toBeInTheDocument()
    expect(screen.queryByText('Customer cannot use their device.')).not.toBeInTheDocument()
  })

  it('falls back to the start of the description when there is no summary', () => {
    const description = 'x'.repeat(130)
    render(<TicketCard ticket={makeTicket({ summary: null, description })} />)

    expect(screen.getByText(`${'x'.repeat(120)}…`)).toBeInTheDocument()
  })

  it('calls onSelect with the ticket id when clicked', async () => {
    const onSelect = vi.fn()
    render(<TicketCard ticket={makeTicket({ id: 42 })} onSelect={onSelect} />)

    await userEvent.click(screen.getByRole('button'))

    expect(onSelect).toHaveBeenCalledWith(42)
  })

  it('marks the selected card', () => {
    render(<TicketCard ticket={makeTicket()} selected />)

    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  })
})
