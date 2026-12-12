package com.tickettriage.ratelimit;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Limits ticket creation (and therefore paid LLM calls) to N per client IP per hour.
 *
 * <p>State lives in Postgres rather than in memory: on Lambda every instance has its own memory,
 * and SnapStart restores would reset an in-memory counter, so only a shared store gives one limit
 * across all instances. It's a sliding window: the count covers the last hour from "now".
 *
 * <p>Known trade-off: the count-then-insert is not atomic, so a burst of simultaneous requests
 * from one IP can slightly exceed the limit. That's acceptable for cost control.
 */
@Component
public class TicketCreationRateLimiter {

    static final Duration WINDOW = Duration.ofHours(1);

    private final RateLimitEventRepository repository;
    private final Clock clock;
    private final int maxPerWindow;

    public TicketCreationRateLimiter(
            RateLimitEventRepository repository,
            Clock clock,
            @Value("${app.rate-limit.tickets-per-hour}") int maxPerWindow) {
        this.repository = repository;
        this.clock = clock;
        this.maxPerWindow = maxPerWindow;
    }

    /**
     * Records one attempt for this client, or throws if the client is already at the limit.
     *
     * @throws RateLimitExceededException with how long until the oldest attempt leaves the window
     */
    @Transactional
    public void checkAndRecord(String clientIp) {
        Instant now = clock.instant();
        Instant windowStart = now.minus(WINDOW);
        String clientKey = hash(clientIp);

        repository.deleteOlderThan(windowStart); // keeps the table small

        long recent = repository.countByClientKeyAndCreatedAtAfter(clientKey, windowStart);
        if (recent >= maxPerWindow) {
            Instant oldest = repository
                    .findFirstByClientKeyAndCreatedAtAfterOrderByCreatedAtAsc(clientKey, windowStart)
                    .map(RateLimitEvent::getCreatedAt)
                    .orElse(now);
            throw new RateLimitExceededException(Duration.between(now, oldest.plus(WINDOW)));
        }

        repository.save(new RateLimitEvent(clientKey, now));
    }

    /** SHA-256 of the IP, so the database never holds raw client IPs. */
    static String hash(String clientIp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(String.valueOf(clientIp).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available in the JDK", e);
        }
    }
}
