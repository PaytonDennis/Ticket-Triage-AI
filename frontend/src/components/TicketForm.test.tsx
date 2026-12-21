import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeTicket } from '../testData.ts'
import TicketForm from './TicketForm.tsx'

async function fillForm(values: { title: string; name: string; age: string; description: string; priority: string }) {
  await userEvent.type(screen.getByLabelText('Title'), values.title)
  await userEvent.type(screen.getByLabelText('Name'), values.name)
  await userEvent.type(screen.getByLabelText('Age'), values.age)
  await userEvent.type(screen.getByLabelText('Description'), values.description)
  await userEvent.selectOptions(screen.getByLabelText('Priority'), values.priority)
}

describe('TicketForm', () => {
  it('shows validation errors and does not submit empty fields', async () => {
    const onCreate = vi.fn()
    render(<TicketForm mode="create" onSubmit={onCreate} />)

    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(screen.getByText('Title is required')).toBeInTheDocument()
    expect(screen.getByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Age is required')).toBeInTheDocument()
    expect(screen.getByText('Description is required')).toBeInTheDocument()
    expect(screen.getByText('Priority is required')).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('warns visitors not to enter real personal info', () => {
    render(<TicketForm mode="create" onSubmit={vi.fn()} />)

    expect(screen.getByText(/Demo only — don't enter real personal info/)).toBeInTheDocument()
  })

  it('offers only Low, Medium and Urgent priorities', () => {
    render(<TicketForm mode="create" onSubmit={vi.fn()} />)

    const options = screen.getAllByRole('option').map((option) => option.textContent)

    expect(options).toEqual(['Select priority', 'Low', 'Medium', 'Urgent'])
  })

  it('rejects an age outside 0 to 130', async () => {
    const onCreate = vi.fn()
    render(<TicketForm mode="create" onSubmit={onCreate} />)

    await fillForm({ title: 'Cuff', name: 'Ada', age: '200', description: 'Flat cuff', priority: 'LOW' })
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(screen.getByText('Age must be a whole number from 0 to 130')).toBeInTheDocument()
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('submits trimmed values and clears the form', async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined)
    render(<TicketForm mode="create" onSubmit={onCreate} />)

    await fillForm({
      title: '  Charged twice  ',
      name: ' Betty ',
      age: '89',
      description: 'Two charges for October.',
      priority: 'URGENT',
    })
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(onCreate).toHaveBeenCalledWith({
      title: 'Charged twice',
      customerName: 'Betty',
      customerAge: 89,
      description: 'Two charges for October.',
      priority: 'URGENT',
    })
    expect(screen.getByLabelText('Title')).toHaveValue('')
    expect(screen.getByLabelText('Priority')).toHaveValue('')
  })

  it('keeps the input and shows the server error when creation fails', async () => {
    const onCreate = vi.fn().mockRejectedValue(new Error('title must not be blank'))
    render(<TicketForm mode="create" onSubmit={onCreate} />)

    await fillForm({
      title: 'Login broken',
      name: 'Sam',
      age: '40',
      description: 'Password reset email never arrives.',
      priority: 'MEDIUM',
    })
    await userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('title must not be blank')
    expect(screen.getByLabelText('Title')).toHaveValue('Login broken')
  })
})

describe('TicketForm description limit', () => {
  it('shows a live character count against the limit', async () => {
    render(<TicketForm mode="create" onSubmit={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('Description'), 'Hello')

    expect(screen.getByText('5 / 2000')).toBeInTheDocument()
    expect(screen.getByLabelText('Description')).toHaveAttribute('maxLength', '2000')
  })
})

describe('TicketForm edit mode', () => {
  it('starts with the ticket values and shows the category', () => {
    render(<TicketForm mode="edit" ticket={makeTicket({ id: 4 })} onSubmit={vi.fn()} onCancel={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Edit ticket #4' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Glucose meter shows error E3')
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Park')
    expect(screen.getByLabelText('Age')).toHaveValue(72)
    expect(screen.getByLabelText('Priority')).toHaveValue('URGENT')
    expect(screen.getByLabelText('Category')).toHaveValue('DEVICE_MALFUNCTION')
  })

  it('submits the changed values including the category', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<TicketForm mode="edit" ticket={makeTicket()} onSubmit={onSubmit} onCancel={vi.fn()} />)

    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Meter fixed itself')
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'LOW')
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'GENERAL_INQUIRY')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Meter fixed itself',
      customerName: 'Ada Park',
      customerAge: 72,
      description: 'Every test strip fails with E3 since this morning.',
      priority: 'LOW',
      category: 'GENERAL_INQUIRY',
    })
  })

  it('requires a name and age on older tickets that have none', async () => {
    const onSubmit = vi.fn()
    render(
      <TicketForm
        mode="edit"
        ticket={makeTicket({ customerName: null, customerAge: null })}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(screen.getByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Age is required')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
