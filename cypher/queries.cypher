// 1) Service list
MATCH (s:Service)
OPTIONAL MATCH (s)-[:OWNED_BY]->(team:Team)
OPTIONAL MATCH (s)<-[:DEPENDS_ON]-(dependent:Service)
WITH s, team, count(DISTINCT dependent) AS dependentCount
RETURN s.id, s.name, s.criticality, team.name, dependentCount
ORDER BY dependentCount DESC;

// 2) Multi-hop blast radius.
// Application parameter: $serviceId and $maxDepth (1..4).
MATCH p=(root:Service {id: $serviceId})<-[:DEPENDS_ON*1..4]-(dependent:Service)
WHERE length(p) <= $maxDepth
RETURN dependent.id,
       dependent.name,
       length(p) AS hops,
       [node IN nodes(p) | node.name] AS path
ORDER BY hops;

// 3) Shortest dependency chain.
// Application parameters: $fromId and $toId.
MATCH (source:Service {id: $fromId}), (target:Service {id: $toId})
OPTIONAL MATCH p=shortestPath((source)-[:DEPENDS_ON*1..8]->(target))
RETURN p IS NOT NULL AS found,
       CASE WHEN p IS NULL
            THEN []
            ELSE [node IN nodes(p) | node.name]
       END AS path;

// 4) "Awkward in SQL" transitive concentration-risk query.
// It recursively discovers services that multiple critical/high services
// depend on within three hops, then combines that with incident history.
MATCH (dependency:Service)
OPTIONAL MATCH (critical:Service)-[:DEPENDS_ON*1..3]->(dependency)
  WHERE critical.criticality IN ['CRITICAL', 'HIGH']
OPTIONAL MATCH (incident:Incident)-[:AFFECTED]->(dependency)
WITH dependency,
     count(DISTINCT critical) AS criticalDependents,
     count(DISTINCT incident) AS incidentCount
WHERE criticalDependents >= 2 OR incidentCount >= 2
RETURN dependency.id,
       dependency.name,
       criticalDependents,
       incidentCount,
       (criticalDependents * 3 + incidentCount * 2) AS riskScore
ORDER BY riskScore DESC;
