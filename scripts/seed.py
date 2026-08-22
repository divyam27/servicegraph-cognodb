#!/usr/bin/env python3
"""
Seed ServiceGraph demo data into CognoDB.

Usage:
  export COGNODB_URI='bolt+s://<instance-id>.databases.cognodb.cloud'
  export COGNODB_USERNAME='cognodb'
  export COGNODB_PASSWORD='...'
  python scripts/seed.py
"""

import os
import sys
from neo4j import GraphDatabase


SERVICES = [
    {
        "id": "api-gateway",
        "name": "API Gateway",
        "description": "Public entry point that routes customer traffic to platform services.",
        "criticality": "CRITICAL",
    },
    {
        "id": "auth-service",
        "name": "Auth Service",
        "description": "Authenticates users and issues access tokens.",
        "criticality": "CRITICAL",
    },
    {
        "id": "catalog-service",
        "name": "Catalog Service",
        "description": "Serves product and pricing metadata.",
        "criticality": "HIGH",
    },
    {
        "id": "checkout-service",
        "name": "Checkout Service",
        "description": "Coordinates checkout, payment, inventory and order creation.",
        "criticality": "CRITICAL",
    },
    {
        "id": "payment-service",
        "name": "Payment Service",
        "description": "Authorizes and captures customer payments.",
        "criticality": "CRITICAL",
    },
    {
        "id": "risk-engine",
        "name": "Risk Engine",
        "description": "Scores payment risk before authorization.",
        "criticality": "HIGH",
    },
    {
        "id": "fraud-model",
        "name": "Fraud Model",
        "description": "Provides fraud probability scores consumed by the risk engine.",
        "criticality": "HIGH",
    },
    {
        "id": "inventory-service",
        "name": "Inventory Service",
        "description": "Reserves stock during checkout.",
        "criticality": "HIGH",
    },
    {
        "id": "order-service",
        "name": "Order Service",
        "description": "Creates and tracks customer orders.",
        "criticality": "CRITICAL",
    },
    {
        "id": "notification-service",
        "name": "Notification Service",
        "description": "Sends transactional email, SMS and push notifications.",
        "criticality": "MEDIUM",
    },
    {
        "id": "analytics-service",
        "name": "Analytics Service",
        "description": "Consumes commerce events for operational and business reporting.",
        "criticality": "MEDIUM",
    },
]

TEAMS = [
    {"id": "platform", "name": "Platform Reliability", "slack": "#platform-reliability"},
    {"id": "identity", "name": "Identity Engineering", "slack": "#identity-eng"},
    {"id": "commerce", "name": "Commerce Platform", "slack": "#commerce-platform"},
    {"id": "risk", "name": "Risk & Payments", "slack": "#risk-payments"},
    {"id": "messaging", "name": "Customer Messaging", "slack": "#customer-messaging"},
    {"id": "data", "name": "Data Platform", "slack": "#data-platform"},
]

OWNERSHIP = [
    {"service": "api-gateway", "team": "platform"},
    {"service": "auth-service", "team": "identity"},
    {"service": "catalog-service", "team": "commerce"},
    {"service": "checkout-service", "team": "commerce"},
    {"service": "payment-service", "team": "risk"},
    {"service": "risk-engine", "team": "risk"},
    {"service": "fraud-model", "team": "risk"},
    {"service": "inventory-service", "team": "commerce"},
    {"service": "order-service", "team": "commerce"},
    {"service": "notification-service", "team": "messaging"},
    {"service": "analytics-service", "team": "data"},
]

DEPENDENCIES = [
    {"from": "api-gateway", "to": "auth-service", "kind": "SYNC_HTTP"},
    {"from": "api-gateway", "to": "catalog-service", "kind": "SYNC_HTTP"},
    {"from": "api-gateway", "to": "checkout-service", "kind": "SYNC_HTTP"},
    {"from": "checkout-service", "to": "payment-service", "kind": "SYNC_HTTP"},
    {"from": "checkout-service", "to": "inventory-service", "kind": "SYNC_HTTP"},
    {"from": "checkout-service", "to": "order-service", "kind": "SYNC_HTTP"},
    {"from": "payment-service", "to": "risk-engine", "kind": "SYNC_HTTP"},
    {"from": "payment-service", "to": "notification-service", "kind": "ASYNC_EVENT"},
    {"from": "risk-engine", "to": "fraud-model", "kind": "SYNC_HTTP"},
    {"from": "order-service", "to": "notification-service", "kind": "ASYNC_EVENT"},
    {"from": "analytics-service", "to": "order-service", "kind": "ASYNC_EVENT"},
    {"from": "analytics-service", "to": "catalog-service", "kind": "ASYNC_EVENT"},
]

RUNBOOKS = [
    {
        "id": "rb-risk-fallback",
        "title": "Enable Risk Fallback",
        "summary": "Switch payment risk evaluation to the cached fallback policy.",
    },
    {
        "id": "rb-payment-retry",
        "title": "Drain Payment Retry Queue",
        "summary": "Recover deferred payment events and confirm idempotent replay.",
    },
    {
        "id": "rb-inventory-cache",
        "title": "Inventory Read-Only Mode",
        "summary": "Protect checkout by temporarily using last-known stock values.",
    },
    {
        "id": "rb-notification-buffer",
        "title": "Buffer Customer Notifications",
        "summary": "Queue outbound notifications while the provider is degraded.",
    },
]

MITIGATES = [
    {"runbook": "rb-risk-fallback", "service": "risk-engine"},
    {"runbook": "rb-risk-fallback", "service": "fraud-model"},
    {"runbook": "rb-payment-retry", "service": "payment-service"},
    {"runbook": "rb-inventory-cache", "service": "inventory-service"},
    {"runbook": "rb-notification-buffer", "service": "notification-service"},
]

INCIDENTS = [
    {
        "id": "INC-1042",
        "title": "Fraud scoring latency spike",
        "severity": "SEV-1",
        "status": "RESOLVED",
        "startedAt": "2026-08-20T08:12:00Z",
        "service": "fraud-model",
        "runbook": "rb-risk-fallback",
    },
    {
        "id": "INC-1036",
        "title": "Payment authorization retry storm",
        "severity": "SEV-1",
        "status": "RESOLVED",
        "startedAt": "2026-08-17T14:40:00Z",
        "service": "payment-service",
        "runbook": "rb-payment-retry",
    },
    {
        "id": "INC-1028",
        "title": "Inventory reservation timeout",
        "severity": "SEV-2",
        "status": "RESOLVED",
        "startedAt": "2026-08-11T05:25:00Z",
        "service": "inventory-service",
        "runbook": "rb-inventory-cache",
    },
    {
        "id": "INC-1019",
        "title": "Risk model dependency unavailable",
        "severity": "SEV-2",
        "status": "RESOLVED",
        "startedAt": "2026-08-04T19:08:00Z",
        "service": "risk-engine",
        "runbook": "rb-risk-fallback",
    },
    {
        "id": "INC-1007",
        "title": "Notification provider throttling",
        "severity": "SEV-3",
        "status": "RESOLVED",
        "startedAt": "2026-07-27T10:16:00Z",
        "service": "notification-service",
        "runbook": "rb-notification-buffer",
    },
    {
        "id": "INC-0994",
        "title": "Duplicate payment callback burst",
        "severity": "SEV-2",
        "status": "RESOLVED",
        "startedAt": "2026-07-19T03:44:00Z",
        "service": "payment-service",
        "runbook": "rb-payment-retry",
    },
]


def env(name: str, default=None):
    value = os.getenv(name, default)
    if value is None or value == "":
        print(f"Missing required environment variable: {name}", file=sys.stderr)
        sys.exit(1)
    return value


def run(session, cypher, **params):
    session.run(cypher, **params).consume()


def main():
    uri = env("COGNODB_URI")
    username = env("COGNODB_USERNAME", "cognodb")
    password = env("COGNODB_PASSWORD")

    driver = GraphDatabase.driver(uri, auth=(username, password))

    try:
        driver.verify_connectivity()
        with driver.session() as session:
            run(
                session,
                """
                UNWIND $rows AS row
                MERGE (team:Team {id: row.id})
                SET team.name = row.name,
                    team.slack = row.slack
                """,
                rows=TEAMS,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MERGE (service:Service {id: row.id})
                SET service.name = row.name,
                    service.description = row.description,
                    service.criticality = row.criticality
                """,
                rows=SERVICES,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MATCH (service:Service {id: row.service})
                MATCH (team:Team {id: row.team})
                MERGE (service)-[:OWNED_BY]->(team)
                """,
                rows=OWNERSHIP,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MATCH (source:Service {id: row.from})
                MATCH (target:Service {id: row.to})
                MERGE (source)-[rel:DEPENDS_ON]->(target)
                SET rel.kind = row.kind
                """,
                rows=DEPENDENCIES,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MERGE (runbook:Runbook {id: row.id})
                SET runbook.title = row.title,
                    runbook.summary = row.summary
                """,
                rows=RUNBOOKS,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MATCH (runbook:Runbook {id: row.runbook})
                MATCH (service:Service {id: row.service})
                MERGE (runbook)-[:MITIGATES]->(service)
                """,
                rows=MITIGATES,
            )

            run(
                session,
                """
                UNWIND $rows AS row
                MERGE (incident:Incident {id: row.id})
                SET incident.title = row.title,
                    incident.severity = row.severity,
                    incident.status = row.status,
                    incident.startedAt = row.startedAt
                WITH incident, row
                MATCH (service:Service {id: row.service})
                MERGE (incident)-[:AFFECTED]->(service)
                WITH incident, row
                MATCH (runbook:Runbook {id: row.runbook})
                MERGE (incident)-[:RESOLVED_BY]->(runbook)
                """,
                rows=INCIDENTS,
            )

            count_record = session.run(
                """
                MATCH (n)
                RETURN count(n) AS nodes
                """
            ).single()

            rel_record = session.run(
                """
                MATCH ()-[r]->()
                RETURN count(r) AS relationships
                """
            ).single()

            print(
                f"Seed complete: {count_record['nodes']} nodes, "
                f"{rel_record['relationships']} relationships."
            )
    finally:
        driver.close()


if __name__ == "__main__":
    main()
