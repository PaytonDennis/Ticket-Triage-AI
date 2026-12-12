package com.tickettriage.triage;

import com.tickettriage.ticket.Category;
import com.tickettriage.ticket.Priority;

/** The outcome of triaging one ticket. */
public record TriageResult(Category category, Priority priority, String reason) {

    public static final String FALLBACK_REASON = "AI triage unavailable; default category and priority applied.";

    /** Used whenever the AI call fails, so ticket creation never fails because of the LLM. */
    public static TriageResult fallback() {
        return new TriageResult(Category.UNCATEGORIZED, Priority.MEDIUM, FALLBACK_REASON);
    }
}
