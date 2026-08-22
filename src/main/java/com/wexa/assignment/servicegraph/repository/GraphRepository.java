package com.wexa.assignment.servicegraph.repository;

import com.wexa.assignment.servicegraph.exception.DatabaseUnavailableException;
import com.wexa.assignment.servicegraph.model.*;
import org.neo4j.driver.Driver;
import org.neo4j.driver.Record;
import org.neo4j.driver.Session;
import org.neo4j.driver.Value;
import org.neo4j.driver.exceptions.Neo4jException;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

import static org.neo4j.driver.Values.parameters;

@Repository
public class GraphRepository {

    private final Driver driver;

    public GraphRepository(Driver driver) {
        this.driver = driver;
    }

    public List<ServiceSummary> findServices() {
        String cypher = """
                MATCH (s:Service)
                OPTIONAL MATCH (s)-[:OWNED_BY]->(team:Team)
                OPTIONAL MATCH (s)<-[:DEPENDS_ON]-(dependent:Service)
                WITH s, team, count(DISTINCT dependent) AS dependentCount
                RETURN s.id AS id,
                       s.name AS name,
                       s.description AS description,
                       s.criticality AS criticality,
                       coalesce(team.name, 'Unassigned') AS ownerTeam,
                       dependentCount
                ORDER BY
                  CASE s.criticality
                    WHEN 'CRITICAL' THEN 0
                    WHEN 'HIGH' THEN 1
                    WHEN 'MEDIUM' THEN 2
                    ELSE 3
                  END,
                  dependentCount DESC,
                  s.name
                """;

        return query(cypher, null, result ->
                result.list(record -> new ServiceSummary(
                        record.get("id").asString(),
                        record.get("name").asString(),
                        record.get("description").asString(""),
                        record.get("criticality").asString("UNKNOWN"),
                        record.get("ownerTeam").asString("Unassigned"),
                        record.get("dependentCount").asLong(0)
                )));
    }

    public Optional<ServiceDetail> findService(String serviceId) {
        String cypher = """
                MATCH (s:Service {id: $serviceId})
                OPTIONAL MATCH (s)-[:OWNED_BY]->(team:Team)
                OPTIONAL MATCH (s)-[:DEPENDS_ON]->(dependency:Service)
                OPTIONAL MATCH (runbook:Runbook)-[:MITIGATES]->(s)
                RETURN s.id AS id,
                       s.name AS name,
                       s.description AS description,
                       s.criticality AS criticality,
                       coalesce(team.name, 'Unassigned') AS ownerTeam,
                       [x IN collect(DISTINCT dependency.name) WHERE x IS NOT NULL] AS dependencies,
                       [x IN collect(DISTINCT runbook.title) WHERE x IS NOT NULL] AS runbooks
                """;

        return query(cypher, parameters("serviceId", serviceId), result -> {
            if (!result.hasNext()) {
                return Optional.empty();
            }
            Record record = result.next();
            return Optional.of(new ServiceDetail(
                    record.get("id").asString(),
                    record.get("name").asString(),
                    record.get("description").asString(""),
                    record.get("criticality").asString("UNKNOWN"),
                    record.get("ownerTeam").asString("Unassigned"),
                    toStringList(record.get("dependencies")),
                    toStringList(record.get("runbooks"))
            ));
        });
    }

    public List<ImpactNode> findBlastRadius(String serviceId, int maxDepth) {
        String cypher = """
                MATCH p=(root:Service {id: $serviceId})<-[:DEPENDS_ON*1..4]-(dependent:Service)
                WHERE length(p) <= $maxDepth
                WITH dependent, p
                ORDER BY length(p)
                WITH dependent, head(collect(p)) AS shortestPath
                OPTIONAL MATCH (dependent)-[:OWNED_BY]->(team:Team)
                RETURN dependent.id AS id,
                       dependent.name AS name,
                       dependent.criticality AS criticality,
                       coalesce(team.name, 'Unassigned') AS ownerTeam,
                       length(shortestPath) AS hops,
                       [node IN nodes(shortestPath) | node.name] AS path
                ORDER BY hops,
                         CASE dependent.criticality
                           WHEN 'CRITICAL' THEN 0
                           WHEN 'HIGH' THEN 1
                           WHEN 'MEDIUM' THEN 2
                           ELSE 3
                         END,
                         name
                """;

        return query(cypher, parameters("serviceId", serviceId, "maxDepth", maxDepth), result ->
                result.list(record -> new ImpactNode(
                        record.get("id").asString(),
                        record.get("name").asString(),
                        record.get("criticality").asString("UNKNOWN"),
                        record.get("ownerTeam").asString("Unassigned"),
                        record.get("hops").asLong(),
                        toStringList(record.get("path"))
                )));
    }

    public PathResult findDependencyPath(String fromId, String toId) {
        String cypher = """
                MATCH (source:Service {id: $fromId}), (target:Service {id: $toId})
                OPTIONAL MATCH p=shortestPath((source)-[:DEPENDS_ON*1..8]->(target))
                RETURN p IS NOT NULL AS found,
                       CASE
                         WHEN p IS NULL THEN []
                         ELSE [node IN nodes(p) | {
                           id: node.id,
                           name: node.name,
                           criticality: node.criticality
                         }]
                       END AS path
                """;

        return query(cypher, parameters("fromId", fromId, "toId", toId), result -> {
            if (!result.hasNext()) {
                return new PathResult(fromId, toId, false, List.of());
            }

            Record record = result.next();
            List<PathNode> nodes = record.get("path").asList(value -> new PathNode(
                    value.get("id").asString(),
                    value.get("name").asString(),
                    value.get("criticality").asString("UNKNOWN")
            ));

            return new PathResult(
                    fromId,
                    toId,
                    record.get("found").asBoolean(false),
                    nodes
            );
        });
    }

    public List<RiskHotspot> findRiskHotspots() {
        String cypher = """
                MATCH (dependency:Service)
                OPTIONAL MATCH (critical:Service)-[:DEPENDS_ON*1..3]->(dependency)
                  WHERE critical.criticality IN ['CRITICAL', 'HIGH']
                OPTIONAL MATCH (incident:Incident)-[:AFFECTED]->(dependency)
                WITH dependency,
                     count(DISTINCT critical) AS criticalDependents,
                     count(DISTINCT incident) AS incidentCount
                WHERE criticalDependents >= 2 OR incidentCount >= 2
                OPTIONAL MATCH (dependency)-[:OWNED_BY]->(team:Team)
                WITH dependency, team, criticalDependents, incidentCount,
                     (criticalDependents * 3 + incidentCount * 2) AS riskScore
                RETURN dependency.id AS id,
                       dependency.name AS name,
                       dependency.criticality AS criticality,
                       coalesce(team.name, 'Unassigned') AS ownerTeam,
                       criticalDependents,
                       incidentCount,
                       riskScore
                ORDER BY riskScore DESC, name
                LIMIT 8
                """;

        return query(cypher, null, result ->
                result.list(record -> new RiskHotspot(
                        record.get("id").asString(),
                        record.get("name").asString(),
                        record.get("criticality").asString("UNKNOWN"),
                        record.get("ownerTeam").asString("Unassigned"),
                        record.get("criticalDependents").asLong(0),
                        record.get("incidentCount").asLong(0),
                        record.get("riskScore").asLong(0)
                )));
    }

    public List<IncidentSummary> findRecentIncidents() {
        String cypher = """
                MATCH (incident:Incident)-[:AFFECTED]->(service:Service)
                RETURN incident.id AS id,
                       incident.title AS title,
                       incident.severity AS severity,
                       incident.status AS status,
                       incident.startedAt AS startedAt,
                       service.id AS serviceId,
                       service.name AS serviceName
                ORDER BY incident.startedAt DESC
                LIMIT 6
                """;

        return query(cypher, null, result ->
                result.list(record -> new IncidentSummary(
                        record.get("id").asString(),
                        record.get("title").asString(),
                        record.get("severity").asString("UNKNOWN"),
                        record.get("status").asString("UNKNOWN"),
                        record.get("startedAt").asString(""),
                        record.get("serviceId").asString(),
                        record.get("serviceName").asString()
                )));
    }

    public HealthResponse health() {
        try {
            driver.verifyConnectivity();
            return new HealthResponse("UP", "Connected to CognoDB");
        } catch (Exception ex) {
            return new HealthResponse(
                    "DOWN",
                    "CognoDB is unreachable. Check COGNODB_URI, COGNODB_USERNAME and COGNODB_PASSWORD."
            );
        }
    }

    private List<String> toStringList(Value value) {
        return value.asList(Value::asString);
    }

    private <T> T query(String cypher, Value parameters, ResultMapper<T> mapper) {
        try (Session session = driver.session()) {
            if (parameters == null) {
                return mapper.map(session.run(cypher));
            }
            return mapper.map(session.run(cypher, parameters));
        } catch (Neo4jException ex) {
            throw new DatabaseUnavailableException(
                    "The graph database could not complete the request. Please retry in a moment.",
                    ex
            );
        }
    }

    @FunctionalInterface
    private interface ResultMapper<T> {
        T map(org.neo4j.driver.Result result);
    }
}
