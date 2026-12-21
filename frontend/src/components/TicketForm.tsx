import { useState, type FormEvent } from 'react'
import { categoryLabel, formatLabel } from '../format.ts'
import {
  CATEGORIES,
  CUSTOMER_AGE_MAX,
  CUSTOMER_NAME_MAX,
  DESCRIPTION_MAX,
  PRIORITIES,
  TITLE_MAX,
  type Category,
  type NewTicket,
  type Priority,
  type Ticket,
  type TicketChanges,
} from '../types.ts'

type TicketFormProps =
  | {
      mode: 'create'
      onSubmit: (ticket: NewTicket) => Promise<void>
      onCancel?: () => void
    }
  | {
      mode: 'edit'
      ticket: Ticket
      onSubmit: (changes: TicketChanges) => Promise<void>
      onCancel: () => void
    }

type FormValues = {
  title: string
  customerName: string
  customerAge: string
  description: string
  priority: Priority | ''
  category: Category
}

type FieldErrors = Partial<Record<keyof FormValues, string>>

const EMPTY_FORM: FormValues = {
  title: '',
  customerName: '',
  customerAge: '',
  description: '',
  priority: '',
  category: 'UNCATEGORIZED',
}

function valuesFromTicket(ticket: Ticket): FormValues {
  return {
    title: ticket.title,
    customerName: ticket.customerName ?? '',
    customerAge: ticket.customerAge === null ? '' : String(ticket.customerAge),
    description: ticket.description,
    priority: ticket.priority,
    category: ticket.category,
  }
}

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {}
  if (values.title === '') errors.title = 'Title is required'
  else if (values.title.length > TITLE_MAX) errors.title = `Title must be ${TITLE_MAX} characters or fewer`
  if (values.customerName === '') errors.customerName = 'Name is required'
  else if (values.customerName.length > CUSTOMER_NAME_MAX)
    errors.customerName = `Name must be ${CUSTOMER_NAME_MAX} characters or fewer`
  const age = Number(values.customerAge)
  if (values.customerAge === '') errors.customerAge = 'Age is required'
  else if (!Number.isInteger(age) || age < 0 || age > CUSTOMER_AGE_MAX)
    errors.customerAge = `Age must be a whole number from 0 to ${CUSTOMER_AGE_MAX}`
  if (values.description === '') errors.description = 'Description is required'
  else if (values.description.length > DESCRIPTION_MAX)
    errors.description = `Description must be ${DESCRIPTION_MAX} characters or fewer`
  if (values.priority === '') errors.priority = 'Priority is required'
  return errors
}

function TicketForm(props: TicketFormProps) {
  const editing = props.mode === 'edit'
  const [values, setValues] = useState<FormValues>(editing ? valuesFromTicket(props.ticket) : EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function setValue(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed: FormValues = {
      ...values,
      title: values.title.trim(),
      customerName: values.customerName.trim(),
      customerAge: values.customerAge.trim(),
      description: values.description.trim(),
    }
    const errors = validate(trimmed)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0 || trimmed.priority === '') return

    const ticket: NewTicket = {
      title: trimmed.title,
      customerName: trimmed.customerName,
      customerAge: Number(trimmed.customerAge),
      description: trimmed.description,
      priority: trimmed.priority,
    }

    setSubmitting(true)
    setSubmitError(null)
    try {
      if (props.mode === 'edit') {
        await props.onSubmit({ ...ticket, category: trimmed.category })
      } else {
        await props.onSubmit(ticket)
        setValues(EMPTY_FORM)
      }
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save ticket')
    } finally {
      setSubmitting(false)
    }
  }

  const submitLabel = editing ? 'Save changes' : 'Create ticket'
  const submittingLabel = editing ? 'Saving…' : 'Creating and triaging…'

  return (
    <form className="ticket-form" onSubmit={handleSubmit} noValidate>
      <h2>{props.mode === 'edit' ? `Edit ticket #${props.ticket.id}` : 'New ticket'}</h2>
      <p className="demo-note">Demo only — don't enter real personal info. All tickets are public.</p>

      <div className="field">
        <label htmlFor="ticket-title">Title</label>
        <input
          id="ticket-title"
          value={values.title}
          maxLength={TITLE_MAX}
          onChange={(e) => setValue('title', e.target.value)}
          aria-invalid={fieldErrors.title ? true : undefined}
        />
        {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="ticket-name">Name</label>
          <input
            id="ticket-name"
            value={values.customerName}
            maxLength={CUSTOMER_NAME_MAX}
            onChange={(e) => setValue('customerName', e.target.value)}
            aria-invalid={fieldErrors.customerName ? true : undefined}
          />
          {fieldErrors.customerName && <span className="field-error">{fieldErrors.customerName}</span>}
        </div>

        <div className="field field--narrow">
          <label htmlFor="ticket-age">Age</label>
          <input
            id="ticket-age"
            type="number"
            inputMode="numeric"
            min={0}
            max={CUSTOMER_AGE_MAX}
            value={values.customerAge}
            onChange={(e) => setValue('customerAge', e.target.value)}
            aria-invalid={fieldErrors.customerAge ? true : undefined}
          />
          {fieldErrors.customerAge && <span className="field-error">{fieldErrors.customerAge}</span>}
        </div>
      </div>

      <div className="field">
        <label htmlFor="ticket-description">Description</label>
        <textarea
          id="ticket-description"
          rows={6}
          value={values.description}
          maxLength={DESCRIPTION_MAX}
          onChange={(e) => setValue('description', e.target.value)}
          aria-invalid={fieldErrors.description ? true : undefined}
        />
        <span className="char-count">
          {values.description.length} / {DESCRIPTION_MAX}
        </span>
        {fieldErrors.description && <span className="field-error">{fieldErrors.description}</span>}
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="ticket-priority">Priority</label>
          <select
            id="ticket-priority"
            value={values.priority}
            onChange={(e) => setValue('priority', e.target.value)}
            aria-invalid={fieldErrors.priority ? true : undefined}
          >
            {!editing && <option value="">Select priority</option>}
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {formatLabel(priority)}
              </option>
            ))}
          </select>
          {fieldErrors.priority && <span className="field-error">{fieldErrors.priority}</span>}
        </div>

        {editing && (
          <div className="field">
            <label htmlFor="ticket-category">Category</label>
            <select
              id="ticket-category"
              value={values.category}
              onChange={(e) => setValue('category', e.target.value)}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!editing && <p className="muted">AI assigns the category when you submit.</p>}
      {submitError && <p role="alert" className="error">{submitError}</p>}

      <div className="ticket-form__actions">
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </button>
        {props.onCancel && (
          <button type="button" className="secondary" onClick={props.onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

export default TicketForm
