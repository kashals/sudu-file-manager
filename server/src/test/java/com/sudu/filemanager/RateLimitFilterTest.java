package com.sudu.filemanager;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "app.rate-limit.requests-per-minute=2")
class RateLimitFilterTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void exceedingRateLimitReturns429WithRetryAfter() throws Exception {
        String deviceId = "rate-limit-device-01";

        mockMvc.perform(get("/api/notes").header("X-Device-ID", deviceId))
            .andExpect(status().isNotFound())
            .andExpect(header().string("X-RateLimit-Limit", "2"))
            .andExpect(header().string("X-RateLimit-Remaining", "1"));

        mockMvc.perform(get("/api/notes").header("X-Device-ID", deviceId))
            .andExpect(status().isNotFound())
            .andExpect(header().string("X-RateLimit-Limit", "2"))
            .andExpect(header().string("X-RateLimit-Remaining", "0"));

        mockMvc.perform(get("/api/notes").header("X-Device-ID", deviceId))
            .andExpect(status().isTooManyRequests())
            .andExpect(header().string("X-RateLimit-Limit", "2"))
            .andExpect(header().string("X-RateLimit-Remaining", "0"))
            .andExpect(header().string("Retry-After", matchesPattern("^[1-9][0-9]*$")))
            .andExpect(jsonPath("$.code").value("RATE_LIMIT_EXCEEDED"))
            .andExpect(jsonPath("$.error").exists());

        mockMvc.perform(get("/api/health").header("X-Device-ID", deviceId))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ok"));
    }
}
