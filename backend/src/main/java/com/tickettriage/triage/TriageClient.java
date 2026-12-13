package com.tickettriage.triage;

public interface TriageClient {

    TriageResult triage(String title, String description);
}
