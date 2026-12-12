package com.tickettriage.ticket;

/** What a ticket is about. UNCATEGORIZED is used when AI triage is unavailable. */
public enum Category {
    BILLING,
    DEVICE_MALFUNCTION,
    ACCOUNT_ACCESS,
    SHIPPING,
    GENERAL_INQUIRY,
    UNCATEGORIZED
}
