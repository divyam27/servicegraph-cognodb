package com.wexa.assignment.servicegraph.model;

public record IncidentSummary(
        String id,
        String title,
        String severity,
        String status,
        String startedAt,
        String serviceId,
        String serviceName
) {
}
