import { useState, type FormEvent } from 'react'
import { DESCRIPTION_MAX, TITLE_MAX, type NewTicket } from '../types.ts'

type CreateTicketFormProps = {
  onCreate: (ticket: NewTicket) => Promise<void>
  onCancel?: () => void
}

type FieldErrors = Partial<Record<keyof NewTicket, string>>

/** Same rules as the backend, checked here first so users get instant feedback. */
function validate(ticket: NewTicket): FieldErrors {
  const errors: FieldErrors = {}
  if (ticket.title.trim() === '') errors.title = 'Title is required'
  else if (ticket.title.length > TITLE_MAX) errors.title = `Title must be ${TITLE_MAX} characters or fewer`
  if (ticket.description.trim() === '') errors.description = 'Description is required'
  else if (ticket.description.length > DESCRIPTION_MAX)
    errors.description = `Description must be ${DESCRIPTION_MAX} characters or fewer`
  return errors
}

function CreateTicketForm({ onCreate, onCancel }: CreateTicketFormProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ticket = { title: title.trim(), description: description.trim() }
    const errors = validate(ticket)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    setSubmitError(null)
    try {
      await onCreate(ticket)
      setTitle('')
      setDescription('')
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not create ticket')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="create-form" onSubmit={handleSubmit} noValidate>
      <h2>New ticket</h2>

      {/* Labels use htmlFor (not wrapping) so the counter and errors aren't part of the field's name. */}
      <div className="field">
        <label htmlFor="ticket-title">Title</label>
        <input
          id="ticket-title"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={fieldErrors.title ? true : undefined}
        />
        {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
      </div>

      <div className="field">
        <label htmlFor="ticket-description">Description</label>
        <textarea
          id="ticket-description"
          rows={6}
          value={description}
          maxLength={DESCRIPTION_MAX}
          onChange={(e) => setDescription(e.target.value)}
          aria-invalid={fieldErrors.description ? true : undefined}
        />
        <span className="char-count">
          {description.length} / {DESCRIPTION_MAX}
        </span>
        {fieldErrors.description && <span className="field-error">{fieldErrors.description}</span>}
      </div>

      <p className="muted">AI assigns the category and priority when you submit.</p>
      {submitError && <p role="alert" className="error">{submitError}</p>}

      <div className="create-form__actions">
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? 'Creating and triaging…' : 'Create ticket'}
        </button>
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

export default CreateTicketForm
