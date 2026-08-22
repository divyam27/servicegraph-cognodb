// Optional schema hardening.
// Run these manually only if your CognoDB instance supports the corresponding
// openCypher constraint syntax. The seed script itself does not depend on them.

CREATE CONSTRAINT service_id_unique IF NOT EXISTS
FOR (service:Service)
REQUIRE service.id IS UNIQUE;

CREATE CONSTRAINT team_id_unique IF NOT EXISTS
FOR (team:Team)
REQUIRE team.id IS UNIQUE;

CREATE CONSTRAINT incident_id_unique IF NOT EXISTS
FOR (incident:Incident)
REQUIRE incident.id IS UNIQUE;

CREATE CONSTRAINT runbook_id_unique IF NOT EXISTS
FOR (runbook:Runbook)
REQUIRE runbook.id IS UNIQUE;
