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

    @Transactional
    public void checkAndRecord(String clientIp) {
        Instant now = clock.instant();
        Instant windowStart = now.minus(WINDOW);
        String clientKey = hash(clientIp);

        repository.deleteOlderThan(windowStart);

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
