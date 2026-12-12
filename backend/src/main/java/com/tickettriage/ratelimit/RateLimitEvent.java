package com.tickettriage.ratelimit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** One rate-limited action (a ticket creation attempt) by one client. */
@Entity
@Table(name = "rate_limit_events")
public class RateLimitEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_key", nullable = false, length = 64)
    private String clientKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected RateLimitEvent() {
        // required by JPA
    }

    public RateLimitEvent(String clientKey, Instant createdAt) {
        this.clientKey = clientKey;
        this.createdAt = createdAt;
    }

    public String getClientKey() {
        return clientKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
