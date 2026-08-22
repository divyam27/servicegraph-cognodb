package com.wexa.assignment.servicegraph.model;

import java.util.List;

public record ImpactNode(
        String id,
        String name,
        String criticality,
        String ownerTeam,
        long hops,
        List<String> path
) {
}
