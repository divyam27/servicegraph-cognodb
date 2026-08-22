package com.wexa.assignment.servicegraph.model;

import java.util.List;

public record BlastRadiusResult(
        String rootServiceId,
        int maxDepth,
        List<ImpactNode> impactedServices
) {
}
