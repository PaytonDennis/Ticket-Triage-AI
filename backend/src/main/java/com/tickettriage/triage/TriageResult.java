package com.tickettriage.triage;

import com.tickettriage.ticket.Category;
import com.tickettriage.ticket.Priority;

public record TriageResult(Category category, Priority priority, String reason) {

    public static final String FALLBACK_REASON = "AI triage unavailable; default category and priority applied.";

    public static TriageResult fallback() {
        return new TriageResult(Category.UNCATEGORIZED, Priority.MEDIUM, FALLBACK_REASON);
    }
}
