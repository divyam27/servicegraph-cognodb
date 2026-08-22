package com.wexa.assignment.servicegraph.model;

public record RiskHotspot(
        String id,
        String name,
        String criticality,
        String ownerTeam,
        long criticalDependents,
        long incidentCount,
        long riskScore
) {
}
