const previewMode = new URLSearchParams(window.location.search).has("preview");

const state = {
    services: [],
    hotspots: [],
    incidents: []
};

const preview = {
    services: [
        {id:"api-gateway",name:"API Gateway",description:"Public entry point that routes customer traffic to platform services.",criticality:"CRITICAL",ownerTeam:"Platform Reliability",dependentCount:0},
        {id:"auth-service",name:"Auth Service",description:"Authenticates users and issues access tokens.",criticality:"CRITICAL",ownerTeam:"Identity Engineering",dependentCount:1},
        {id:"checkout-service",name:"Checkout Service",description:"Coordinates checkout, payment, inventory and order creation.",criticality:"CRITICAL",ownerTeam:"Commerce Platform",dependentCount:1},
        {id:"payment-service",name:"Payment Service",description:"Authorizes and captures customer payments.",criticality:"CRITICAL",ownerTeam:"Risk & Payments",dependentCount:1},
        {id:"order-service",name:"Order Service",description:"Creates and tracks customer orders.",criticality:"CRITICAL",ownerTeam:"Commerce Platform",dependentCount:2},
        {id:"catalog-service",name:"Catalog Service",description:"Serves product and pricing metadata.",criticality:"HIGH",ownerTeam:"Commerce Platform",dependentCount:2},
        {id:"risk-engine",name:"Risk Engine",description:"Scores payment risk before authorization.",criticality:"HIGH",ownerTeam:"Risk & Payments",dependentCount:1},
        {id:"fraud-model",name:"Fraud Model",description:"Provides fraud probability scores consumed by the risk engine.",criticality:"HIGH",ownerTeam:"Risk & Payments",dependentCount:1},
        {id:"inventory-service",name:"Inventory Service",description:"Reserves stock during checkout.",criticality:"HIGH",ownerTeam:"Commerce Platform",dependentCount:1},
        {id:"notification-service",name:"Notification Service",description:"Sends transactional email, SMS and push notifications.",criticality:"MEDIUM",ownerTeam:"Customer Messaging",dependentCount:2},
        {id:"analytics-service",name:"Analytics Service",description:"Consumes commerce events for operational and business reporting.",criticality:"MEDIUM",ownerTeam:"Data Platform",dependentCount:0}
    ],
    hotspots: [
        {id:"notification-service",name:"Notification Service",criticality:"MEDIUM",ownerTeam:"Customer Messaging",criticalDependents:4,incidentCount:1,riskScore:14},
        {id:"risk-engine",name:"Risk Engine",criticality:"HIGH",ownerTeam:"Risk & Payments",criticalDependents:3,incidentCount:1,riskScore:11},
        {id:"payment-service",name:"Payment Service",criticality:"CRITICAL",ownerTeam:"Risk & Payments",criticalDependents:2,incidentCount:2,riskScore:10},
        {id:"order-service",name:"Order Service",criticality:"CRITICAL",ownerTeam:"Commerce Platform",criticalDependents:2,incidentCount:0,riskScore:6}
    ],
    incidents: [
        {id:"INC-1042",title:"Fraud scoring latency spike",severity:"SEV-1",status:"RESOLVED",startedAt:"2026-08-20T08:12:00Z",serviceId:"fraud-model",serviceName:"Fraud Model"},
        {id:"INC-1036",title:"Payment authorization retry storm",severity:"SEV-1",status:"RESOLVED",startedAt:"2026-08-17T14:40:00Z",serviceId:"payment-service",serviceName:"Payment Service"},
        {id:"INC-1028",title:"Inventory reservation timeout",severity:"SEV-2",status:"RESOLVED",startedAt:"2026-08-11T05:25:00Z",serviceId:"inventory-service",serviceName:"Inventory Service"},
        {id:"INC-1019",title:"Risk model dependency unavailable",severity:"SEV-2",status:"RESOLVED",startedAt:"2026-08-04T19:08:00Z",serviceId:"risk-engine",serviceName:"Risk Engine"},
        {id:"INC-1007",title:"Notification provider throttling",severity:"SEV-3",status:"RESOLVED",startedAt:"2026-07-27T10:16:00Z",serviceId:"notification-service",serviceName:"Notification Service"}
    ],
    blast: {
        rootServiceId:"fraud-model",
        maxDepth:4,
        impactedServices:[
            {id:"risk-engine",name:"Risk Engine",criticality:"HIGH",ownerTeam:"Risk & Payments",hops:1,path:["Fraud Model","Risk Engine"]},
            {id:"payment-service",name:"Payment Service",criticality:"CRITICAL",ownerTeam:"Risk & Payments",hops:2,path:["Fraud Model","Risk Engine","Payment Service"]},
            {id:"checkout-service",name:"Checkout Service",criticality:"CRITICAL",ownerTeam:"Commerce Platform",hops:3,path:["Fraud Model","Risk Engine","Payment Service","Checkout Service"]},
            {id:"api-gateway",name:"API Gateway",criticality:"CRITICAL",ownerTeam:"Platform Reliability",hops:4,path:["Fraud Model","Risk Engine","Payment Service","Checkout Service","API Gateway"]}
        ]
    },
    path: {
        from:"api-gateway",
        to:"fraud-model",
        found:true,
        path:[
            {id:"api-gateway",name:"API Gateway",criticality:"CRITICAL"},
            {id:"checkout-service",name:"Checkout Service",criticality:"CRITICAL"},
            {id:"payment-service",name:"Payment Service",criticality:"CRITICAL"},
            {id:"risk-engine",name:"Risk Engine",criticality:"HIGH"},
            {id:"fraud-model",name:"Fraud Model",criticality:"HIGH"}
        ]
    }
};

async function api(path) {
    if (previewMode) {
        await delay(110);
        if (path === "/api/health") return {status:"UP", message:"Connected to CognoDB"};
        if (path === "/api/services") return preview.services;
        if (path === "/api/risk-hotspots") return preview.hotspots;
        if (path === "/api/incidents/recent") return preview.incidents;
        if (path.startsWith("/api/services/") && path.includes("/blast-radius")) {
            const depth = Number(new URL(path, location.origin).searchParams.get("depth") || 3);
            return {
                ...preview.blast,
                maxDepth: depth,
                impactedServices: preview.blast.impactedServices.filter(item => item.hops <= depth)
            };
        }
        if (path.startsWith("/api/path")) return preview.path;
    }

    const response = await fetch(path, {headers: {"Accept": "application/json"}});
    if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try {
            const body = await response.json();
            message = body.message || message;
        } catch (_) {
            // Keep the generic message.
        }
        throw new Error(message);
    }
    return response.json();
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function $(id) {
    return document.getElementById(id);
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function showGlobalError(message) {
    const alert = $("globalError");
    alert.textContent = message;
    alert.classList.remove("hidden");
}

function hideGlobalError() {
    $("globalError").classList.add("hidden");
}

function criticalityBadge(value) {
    const safe = escapeHtml(value || "UNKNOWN");
    return `<span class="criticality ${safe}">${safe}</span>`;
}

async function loadHealth() {
    const pill = $("dbStatus");
    try {
        const health = await api("/api/health");
        pill.className = `status-pill ${health.status === "UP" ? "status-up" : "status-down"}`;
        pill.innerHTML = `<span class="status-dot"></span>${escapeHtml(health.status === "UP" ? "CognoDB connected" : "CognoDB unavailable")}`;
    } catch (_) {
        pill.className = "status-pill status-down";
        pill.innerHTML = `<span class="status-dot"></span>CognoDB unavailable`;
    }
}

async function loadDashboard() {
    try {
        hideGlobalError();
        const [services, hotspots, incidents] = await Promise.all([
            api("/api/services"),
            api("/api/risk-hotspots"),
            api("/api/incidents/recent")
        ]);

        state.services = services;
        state.hotspots = hotspots;
        state.incidents = incidents;

        renderMetrics();
        populateServiceSelects();
        renderHotspots();
        renderIncidents();
        renderServices(services);

        if (previewMode) {
            $("blastService").value = "fraud-model";
            $("blastDepth").value = "4";
            $("pathFrom").value = "api-gateway";
            $("pathTo").value = "fraud-model";
            await analyzeBlastRadius();
            await findPath();
        }
    } catch (error) {
        showGlobalError(
            `Could not load graph data. ${error.message} ` +
            "The application is still running; verify the CognoDB environment variables and instance availability."
        );
        renderEmptyCollections();
    }
}

function renderMetrics() {
    $("serviceCount").textContent = state.services.length;
    $("criticalCount").textContent = state.services.filter(
        item => ["CRITICAL", "HIGH"].includes(item.criticality)
    ).length;
    $("hotspotCount").textContent = state.hotspots.length;
    $("incidentCount").textContent = state.incidents.length;
}

function populateServiceSelects() {
    const options = state.services
        .map(service => `<option value="${escapeHtml(service.id)}">${escapeHtml(service.name)}</option>`)
        .join("");

    $("blastService").innerHTML = `<option value="">Choose a service…</option>${options}`;
    $("pathFrom").innerHTML = options;
    $("pathTo").innerHTML = options;

    if (state.services.length > 1) {
        $("pathTo").selectedIndex = 1;
    }
}

function renderHotspots() {
    const target = $("hotspots");
    if (!state.hotspots.length) {
        target.innerHTML = `<div class="empty-state"><span class="muted">No concentration-risk hotspots found.</span></div>`;
        return;
    }

    target.innerHTML = state.hotspots.map((item, index) => `
        <div class="hotspot-item">
            <span class="hotspot-rank">#${index + 1}</span>
            <div>
                <strong>${escapeHtml(item.name)}</strong>
                <small>${escapeHtml(item.ownerTeam)} · ${item.criticalDependents} critical/high dependents</small>
            </div>
            <div class="hotspot-score">
                <strong>${item.riskScore}</strong>
                <small>risk</small>
            </div>
        </div>
    `).join("");
}

function renderIncidents() {
    const target = $("incidents");
    if (!state.incidents.length) {
        target.innerHTML = `<div class="empty-state"><span class="muted">No recent incidents found.</span></div>`;
        return;
    }

    target.innerHTML = state.incidents.map(item => `
        <div class="incident-item">
            <span class="incident-dot"></span>
            <div>
                <strong>${escapeHtml(item.title)}</strong>
                <small>${escapeHtml(item.id)} · ${escapeHtml(item.serviceName)} · ${formatDate(item.startedAt)}</small>
            </div>
            <span class="incident-severity ${escapeHtml(item.severity)}">${escapeHtml(item.severity)}</span>
        </div>
    `).join("");
}

function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en", {month:"short", day:"numeric"}).format(date);
}

function renderServices(services) {
    const target = $("servicesGrid");
    if (!services.length) {
        target.innerHTML = `<div class="empty-state"><span class="muted">No matching services.</span></div>`;
        return;
    }

    target.innerHTML = services.map(service => `
        <article class="service-card">
            <div class="service-card-top">
                <div>
                    <strong>${escapeHtml(service.name)}</strong>
                    <small>${escapeHtml(service.ownerTeam)}</small>
                </div>
                ${criticalityBadge(service.criticality)}
            </div>
            <p>${escapeHtml(service.description)}</p>
            <div class="service-meta">
                <small>Direct dependents</small>
                <strong>${service.dependentCount}</strong>
            </div>
        </article>
    `).join("");
}

function renderEmptyCollections() {
    $("hotspots").innerHTML = `<span class="muted">Graph data is unavailable.</span>`;
    $("incidents").innerHTML = `<span class="muted">Graph data is unavailable.</span>`;
    $("servicesGrid").innerHTML = `<div class="empty-state"><span class="muted">Graph data is unavailable.</span></div>`;
}

async function analyzeBlastRadius() {
    const serviceId = $("blastService").value;
    const depth = Number($("blastDepth").value);

    if (!serviceId) {
        $("blastEmpty").classList.remove("hidden");
        $("blastResults").classList.add("hidden");
        return;
    }

    $("blastEmpty").classList.add("hidden");
    $("blastResults").classList.add("hidden");
    $("blastLoading").classList.remove("hidden");

    try {
        const result = await api(`/api/services/${encodeURIComponent(serviceId)}/blast-radius?depth=${depth}`);
        renderBlastRadius(result);
    } catch (error) {
        $("blastResults").innerHTML = `<div class="alert">${escapeHtml(error.message)}</div>`;
        $("blastResults").classList.remove("hidden");
    } finally {
        $("blastLoading").classList.add("hidden");
    }
}

function renderBlastRadius(result) {
    const target = $("blastResults");
    const impacts = result.impactedServices || [];

    if (!impacts.length) {
        target.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✓</div>
                <strong>No upstream impact found</strong>
                <p>No service depends on this node within ${result.maxDepth} hops.</p>
            </div>`;
        target.classList.remove("hidden");
        return;
    }

    target.innerHTML = impacts.map(item => `
        <div class="impact-row">
            <span class="hop-badge">${item.hops}H</span>
            <div>
                <strong>${escapeHtml(item.name)}</strong>
                <small>${escapeHtml(item.ownerTeam)}</small>
            </div>
            <div class="path-breadcrumb">
                ${item.path.map((name, idx) => `${idx ? '<span> → </span>' : ''}${escapeHtml(name)}`).join("")}
            </div>
            ${criticalityBadge(item.criticality)}
        </div>
    `).join("");
    target.classList.remove("hidden");
}

async function findPath() {
    const from = $("pathFrom").value;
    const to = $("pathTo").value;
    const target = $("pathResult");

    if (!from || !to) return;

    if (from === to) {
        target.innerHTML = `<span class="muted">Choose two different services.</span>`;
        return;
    }

    target.innerHTML = `<span class="muted">Finding shortest dependency path…</span>`;

    try {
        const result = await api(`/api/path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
        if (!result.found) {
            target.innerHTML = `<span class="muted">No directed dependency path exists between these services.</span>`;
            return;
        }

        target.innerHTML = `
            <div class="path-flow">
                ${result.path.map((node, index) => `
                    ${index ? '<span class="path-edge">→</span>' : ''}
                    <span class="path-node">${escapeHtml(node.name)}</span>
                `).join("")}
            </div>
        `;
    } catch (error) {
        target.innerHTML = `<span class="muted">${escapeHtml(error.message)}</span>`;
    }
}

function filterServices() {
    const query = $("serviceSearch").value.trim().toLowerCase();
    if (!query) {
        renderServices(state.services);
        return;
    }

    renderServices(state.services.filter(service =>
        [service.name, service.description, service.ownerTeam, service.criticality]
            .some(value => String(value || "").toLowerCase().includes(query))
    ));
}

document.addEventListener("DOMContentLoaded", () => {
    $("analyzeButton").addEventListener("click", analyzeBlastRadius);
    $("pathButton").addEventListener("click", findPath);
    $("serviceSearch").addEventListener("input", filterServices);

    loadHealth();
    loadDashboard();
});
