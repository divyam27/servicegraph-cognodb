package com.wexa.assignment.servicegraph.controller;

import com.wexa.assignment.servicegraph.model.*;
import com.wexa.assignment.servicegraph.service.GraphService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class GraphController {

    private final GraphService graphService;

    public GraphController(GraphService graphService) {
        this.graphService = graphService;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return graphService.health();
    }

    @GetMapping("/services")
    public List<ServiceSummary> services() {
        return graphService.getServices();
    }

    @GetMapping("/services/{serviceId}")
    public ServiceDetail service(@PathVariable String serviceId) {
        return graphService.getService(serviceId);
    }

    @GetMapping("/services/{serviceId}/blast-radius")
    public BlastRadiusResult blastRadius(
            @PathVariable String serviceId,
            @RequestParam(defaultValue = "3") int depth) {
        return graphService.getBlastRadius(serviceId, depth);
    }

    @GetMapping("/path")
    public PathResult path(
            @RequestParam String from,
            @RequestParam String to) {
        return graphService.getDependencyPath(from, to);
    }

    @GetMapping("/risk-hotspots")
    public List<RiskHotspot> riskHotspots() {
        return graphService.getRiskHotspots();
    }

    @GetMapping("/incidents/recent")
    public List<IncidentSummary> recentIncidents() {
        return graphService.getRecentIncidents();
    }
}
