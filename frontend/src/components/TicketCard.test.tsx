import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeTicket } from '../testData.ts'
import TicketCard from './TicketCard.tsx'

describe('TicketCard', () => {
  it('shows the title, triage result, and status', () => {
    render(<TicketCard ticket={makeTicket()} />)

    expect(screen.getByText('Glucose meter shows error E3')).toBeInTheDocument()
    expect(screen.getByText('Device malfunction')).toBeInTheDocument()
    expect(screen.getByText('Urgent')).toHaveClass('priority-badge--urgent')
    expect(screen.getByText('Open')).toBeInTheDocument()
    expect(screen.getByText('Customer cannot use their device.')).toBeInTheDocument()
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
