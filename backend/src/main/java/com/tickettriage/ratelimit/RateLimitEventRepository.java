package com.tickettriage.ratelimit;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RateLimitEventRepository extends JpaRepository<RateLimitEvent, Long> {

    long countByClientKeyAndCreatedAtAfter(String clientKey, Instant since);

    Optional<RateLimitEvent> findFirstByClientKeyAndCreatedAtAfterOrderByCreatedAtAsc(String clientKey, Instant since);

    /** Bulk delete in one SQL statement (a derived delete would load every row first). */
    @Modifying
    @Query("delete from RateLimitEvent e where e.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
