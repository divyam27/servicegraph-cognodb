package com.wexa.assignment.servicegraph.model;

import java.util.List;

public record PathResult(
        String from,
        String to,
        boolean found,
        List<PathNode> path
) {
}
