package com.wexa.assignment.servicegraph.model;

public record ServiceSummary(
        String id,
        String name,
        String description,
        String criticality,
        String ownerTeam,
        long dependentCount
) {
}
