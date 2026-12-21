package com.tickettriage.triage;

import com.tickettriage.ticket.Category;

public record TriageResult(Category category, String reason) {

    public static final String FALLBACK_REASON = "AI triage unavailable; default category applied.";

    public static TriageResult fallback() {
        return new TriageResult(Category.UNCATEGORIZED, FALLBACK_REASON);
    }
}
