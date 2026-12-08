package com.familyhealth.common.web;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/system")
public class SystemHealthController {

    private final JdbcTemplate jdbcTemplate;

    public SystemHealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record HealthStatus(String status, String database, Instant timestamp) {}

    @GetMapping("/health")
    public HealthStatus health() {
        Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        String dbState = (result != null && result == 1) ? "CONNECTED" : "ERROR";
        return new HealthStatus("UP", dbState, Instant.now());
    }
}