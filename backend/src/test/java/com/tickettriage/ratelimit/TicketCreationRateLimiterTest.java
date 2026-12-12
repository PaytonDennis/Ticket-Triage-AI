package com.tickettriage.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;

/** Runs against H2 with the real migration; time is controlled by a test clock. */
@DataJpaTest
class TicketCreationRateLimiterTest {

    private static final int LIMIT = 3;

    @Autowired
    private RateLimitEventRepository repository;

    private TestClock clock;
    private TicketCreationRateLimiter limiter;

    @BeforeEach
    void setUp() {
        clock = new TestClock(Instant.parse("2026-12-01T10:00:00Z"));
        limiter = new TicketCreationRateLimiter(repository, clock, LIMIT);
    }

    @Test
    void allowsUpToTheLimitThenRejectsWithRetryAfter() {
        limiter.checkAndRecord("203.0.113.5");
        clock.advance(Duration.ofMinutes(10));
        limiter.checkAndRecord("203.0.113.5");
        limiter.checkAndRecord("203.0.113.5");

        assertThatThrownBy(() -> limiter.checkAndRecord("203.0.113.5"))
                .isInstanceOf(RateLimitExceededException.class)
                .satisfies(ex -> assertThat(((RateLimitExceededException) ex).getRetryAfter())
                        .isEqualTo(Duration.ofMinutes(50))); // first attempt leaves the window in 50 min
    }

    @Test
    void countsEachIpSeparately() {
        for (int i = 0; i < LIMIT; i++) {
            limiter.checkAndRecord("203.0.113.5");
        }

        limiter.checkAndRecord("198.51.100.7"); // a different client is unaffected
    }

    @Test
    void allowsAgainOnceOldAttemptsLeaveTheWindow() {
        for (int i = 0; i < LIMIT; i++) {
            limiter.checkAndRecord("203.0.113.5");
        }

        clock.advance(Duration.ofMinutes(61));
        limiter.checkAndRecord("203.0.113.5");

        assertThat(repository.count()).isEqualTo(1); // expired rows were cleaned up
    }

    @Test
    void storesAHashNotTheRawIp() {
        limiter.checkAndRecord("203.0.113.5");

        String stored = repository.findAll().get(0).getClientKey();
        assertThat(stored).hasSize(64).doesNotContain("203.0.113.5");
        assertThat(stored).isEqualTo(TicketCreationRateLimiter.hash("203.0.113.5"));
    }

    /** A Clock the test can move forward. */
    private static final class TestClock extends Clock {
        private Instant now;

        TestClock(Instant start) {
            this.now = start;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}
