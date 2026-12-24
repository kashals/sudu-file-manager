package com.sudu.filemanager.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Order(3)
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_SECONDS = 60L;

    private final FilterErrorResponseWriter errorWriter;
    private final boolean enabled;
    private final int requestsPerMinute;
    private final int maxBuckets;
    private final ConcurrentHashMap<String, WindowCounter> buckets = new ConcurrentHashMap<>();

    public RateLimitFilter(
        FilterErrorResponseWriter errorWriter,
        @Value("${app.rate-limit.enabled:true}") boolean enabled,
        @Value("${app.rate-limit.requests-per-minute:120}") int requestsPerMinute,
        @Value("${app.rate-limit.max-buckets:10000}") int maxBuckets
    ) {
        this.errorWriter = errorWriter;
        this.enabled = enabled;
        this.requestsPerMinute = requestsPerMinute;
        this.maxBuckets = maxBuckets;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        if (!enabled
            || errorWriter.isPreflight(request)
            || !errorWriter.isApiPath(request)
            || errorWriter.isHealthEndpoint(request)) {
            filterChain.doFilter(request, response);
            return;
        }

        long now = Instant.now().getEpochSecond();
        evictIfNeeded(now);

        String bucketKey = resolveBucketKey(request);
        WindowCounter counter = buckets.computeIfAbsent(bucketKey, ignored -> new WindowCounter(now));

        RateDecision decision = counter.tryAcquire(now, requestsPerMinute);
        response.setHeader("X-RateLimit-Limit", String.valueOf(requestsPerMinute));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(decision.remaining()));

        if (!decision.allowed()) {
            response.setHeader("Retry-After", String.valueOf(decision.retryAfterSeconds()));
            errorWriter.writeError(
                response,
                HttpStatus.TOO_MANY_REQUESTS,
                "Rate limit exceeded. Try again later.",
                "RATE_LIMIT_EXCEEDED"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String resolveBucketKey(HttpServletRequest request) {
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        String rawDevice = request.getHeader(DeviceIdFilter.HEADER_DEVICE_ID);
        String deviceKey = "default";
        if (rawDevice != null && !rawDevice.isBlank()) {
            String trimmed = rawDevice.trim();
            deviceKey = trimmed.length() > 64 ? trimmed.substring(0, 64) : trimmed;
        }
        return ip + ":" + deviceKey;
    }

    private void evictIfNeeded(long now) {
        if (buckets.size() < maxBuckets) {
            return;
        }
        buckets.entrySet().removeIf(entry -> entry.getValue().isExpired(now));
        if (buckets.size() >= maxBuckets) {
            buckets.clear();
        }
    }

    private record RateDecision(boolean allowed, int remaining, long retryAfterSeconds) {
    }

    private static final class WindowCounter {

        private long windowStartEpochSec;
        private int count;

        WindowCounter(long nowEpochSec) {
            this.windowStartEpochSec = nowEpochSec;
            this.count = 0;
        }

        synchronized boolean isExpired(long nowEpochSec) {
            return (nowEpochSec - windowStartEpochSec) >= WINDOW_SECONDS;
        }

        synchronized RateDecision tryAcquire(long nowEpochSec, int limit) {
            if ((nowEpochSec - windowStartEpochSec) >= WINDOW_SECONDS) {
                windowStartEpochSec = nowEpochSec;
                count = 0;
            }
            count++;
            if (count > limit) {
                long retryAfter = Math.max(1L, WINDOW_SECONDS - (nowEpochSec - windowStartEpochSec));
                return new RateDecision(false, 0, retryAfter);
            }
            int remaining = Math.max(0, limit - count);
            return new RateDecision(true, remaining, 0L);
        }
    }
}
