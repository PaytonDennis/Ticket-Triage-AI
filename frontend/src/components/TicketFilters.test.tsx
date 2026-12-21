import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import TicketFilters from './TicketFilters.tsx'

describe('TicketFilters', () => {
  it('reports a new status while keeping the priority filter', async () => {
    const onChange = vi.fn()
    render(<TicketFilters filters={{ status: '', priority: 'URGENT' }} onChange={onChange} />)

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'RESOLVED')

    expect(onChange).toHaveBeenCalledWith({ status: 'RESOLVED', priority: 'URGENT' })
  })

  it('reports "All" as an empty filter', async () => {
    const onChange = vi.fn()
    render(<TicketFilters filters={{ status: 'OPEN', priority: 'URGENT' }} onChange={onChange} />)

    await userEvent.selectOptions(screen.getByLabelText('Priority'), '')

    expect(onChange).toHaveBeenCalledWith({ status: 'OPEN', priority: '' })
  })
})
