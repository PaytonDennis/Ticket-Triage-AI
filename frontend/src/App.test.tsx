import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api.ts'
import App from './App.tsx'
import { makeTicket } from './testData.ts'

// Replace the network layer so App can be tested without a backend.
vi.mock('./api.ts')

describe('App', () => {
  beforeEach(() => {
    vi.mocked(api.listTickets).mockResolvedValue([
      makeTicket({ id: 1, title: 'Charged twice', category: 'BILLING' }),
      makeTicket({ id: 2, title: 'Package never arrived', category: 'SHIPPING' }),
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
