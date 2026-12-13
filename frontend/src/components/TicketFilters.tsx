import { formatLabel } from '../format.ts'
import { PRIORITIES, STATUSES, type Priority, type Status, type TicketFilters as Filters } from '../types.ts'

type TicketFiltersProps = {
  filters: Filters
  onChange: (filters: Filters) => void
}

function TicketFilters({ filters, onChange }: TicketFiltersProps) {
  return (
    <div className="filters">
      <label>
        Status
        <select
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value as Status | '' })}
        >
          <option value="">All</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatLabel(status)}
            </option>
          ))}
        </select>
      </label>

      <label>
        Priority
        <select
          value={filters.priority}
          onChange={(e) => onChange({ ...filters, priority: e.target.value as Priority | '' })}
        >
          <option value="">All</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {formatLabel(priority)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export default TicketFilters
