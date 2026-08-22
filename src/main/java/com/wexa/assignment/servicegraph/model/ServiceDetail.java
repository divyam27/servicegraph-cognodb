package com.wexa.assignment.servicegraph.model;

import java.util.List;

public record ServiceDetail(
        String id,
        String name,
        String description,
        String criticality,
        String ownerTeam,
        List<String> directDependencies,
        List<String> runbooks
) {
}
