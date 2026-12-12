import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import CreateTicketForm from './CreateTicketForm.tsx'

describe('CreateTicketForm', () => {
  it('shows validation errors and does not submit empty fields', async () => {
    const onCreate = vi.fn()
    render(<CreateTicketForm onCreate={onCreate} />)

    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(screen.getByText('Title is required')).toBeInTheDocument()
    expect(screen.getByText('Description is required')).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('submits trimmed values and clears the form', async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined)
    render(<CreateTicketForm onCreate={onCreate} />)

    await userEvent.type(screen.getByLabelText('Title'), '  Charged twice  ')
    await userEvent.type(screen.getByLabelText('Description'), 'Two charges for October.')
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(onCreate).toHaveBeenCalledWith({ title: 'Charged twice', description: 'Two charges for October.' })
    expect(screen.getByLabelText('Title')).toHaveValue('')
  })

  it('keeps the input and shows the server error when creation fails', async () => {
    const onCreate = vi.fn().mockRejectedValue(new Error('title must not be blank'))
    render(<CreateTicketForm onCreate={onCreate} />)

    await userEvent.type(screen.getByLabelText('Title'), 'Login broken')
    await userEvent.type(screen.getByLabelText('Description'), 'Password reset email never arrives.')
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('title must not be blank')
    expect(screen.getByLabelText('Title')).toHaveValue('Login broken')
  })
})

describe('CreateTicketForm description limit', () => {
  it('shows a live character count against the limit', async () => {
    render(<CreateTicketForm onCreate={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Description'), 'Hello')

    expect(screen.getByText('5 / 2000')).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toHaveAttribute('maxLength', '2000')
  })
})
