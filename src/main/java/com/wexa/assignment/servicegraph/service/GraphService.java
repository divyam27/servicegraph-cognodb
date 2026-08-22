package com.wexa.assignment.servicegraph.service;

import com.wexa.assignment.servicegraph.exception.ResourceNotFoundException;
import com.wexa.assignment.servicegraph.model.*;
import com.wexa.assignment.servicegraph.repository.GraphRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class GraphService {

    private final GraphRepository repository;

    public GraphService(GraphRepository repository) {
        this.repository = repository;
    }

    public List<ServiceSummary> getServices() {
        return repository.findServices();
    }

    public ServiceDetail getService(String serviceId) {
        return repository.findService(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No service was found with id '" + serviceId + "'."
                ));
    }

    public BlastRadiusResult getBlastRadius(String serviceId, int depth) {
        if (depth < 1 || depth > 4) {
            throw new IllegalArgumentException("depth must be between 1 and 4.");
        }

        // Confirm the root exists even when it has zero upstream dependents.
        getService(serviceId);

        return new BlastRadiusResult(
                serviceId,
                depth,
                repository.findBlastRadius(serviceId, depth)
        );
    }

    public PathResult getDependencyPath(String from, String to) {
        if (from == null || from.isBlank() || to == null || to.isBlank()) {
            throw new IllegalArgumentException("Both 'from' and 'to' service ids are required.");
        }
        return repository.findDependencyPath(from, to);
    }

    public List<RiskHotspot> getRiskHotspots() {
        return repository.findRiskHotspots();
    }

    public List<IncidentSummary> getRecentIncidents() {
        return repository.findRecentIncidents();
    }

    public HealthResponse health() {
        return repository.health();
    }
}
