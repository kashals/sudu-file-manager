package com.sudu.filemanager.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.regex.Pattern;

@Component
@Order(4)
public class DeviceIdFilter extends OncePerRequestFilter {

    public static final String HEADER_DEVICE_ID = "X-Device-ID";
    public static final String ATTR_DEVICE_ID = "sudu.deviceId";
    public static final String DEFAULT_DEVICE_ID = "default-workspace";

    private static final Pattern DEVICE_ID_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{8,64}$");

    private final FilterErrorResponseWriter errorWriter;

    public DeviceIdFilter(FilterErrorResponseWriter errorWriter) {
        this.errorWriter = errorWriter;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        if (errorWriter.isPreflight(request)
            || !errorWriter.isApiPath(request)
            || errorWriter.isHealthEndpoint(request)) {
            filterChain.doFilter(request, response);
            return;
        }

        String raw = request.getHeader(HEADER_DEVICE_ID);
        if (raw == null || raw.isBlank()) {
            request.setAttribute(ATTR_DEVICE_ID, DEFAULT_DEVICE_ID);
            filterChain.doFilter(request, response);
            return;
        }

        String trimmed = raw.trim();
        if (!DEVICE_ID_PATTERN.matcher(trimmed).matches()) {
            errorWriter.writeError(
                response,
                HttpStatus.BAD_REQUEST,
                "Invalid X-Device-ID header format",
                "INVALID_DEVICE_ID"
            );
            return;
        }

        request.setAttribute(ATTR_DEVICE_ID, trimmed);
        filterChain.doFilter(request, response);
    }

    public static String resolveDeviceId(HttpServletRequest request) {
        Object attr = request.getAttribute(ATTR_DEVICE_ID);
        if (attr instanceof String deviceId && !deviceId.isBlank()) {
            return deviceId;
        }
        return DEFAULT_DEVICE_ID;
    }
}
