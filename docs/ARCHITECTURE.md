# Codegeist-Aura — System Architecture

## 1. Scope

Codegeist-Aura is a Jira Cloud application built on Atlassian Forge. Its purpose is to provide engineering team leads with workload information derived from Jira project and sprint data.

The system uses Forge Custom UI for the presentation layer and Forge Functions for backend execution. Forge KVS is used for application configuration.

This document distinguishes the architecture currently implemented in the repository from the architecture required by the MVP. A component described under the target architecture must not be considered implemented until its source code and tests exist.

## 2. System Boundary

Codegeist-Aura runs inside the Atlassian Forge platform.

The application boundary consists of:

- Custom UI frontend served as a Jira global page.
- Forge Resolver functions exposed through the application manifest.
- Forge KVS for application configuration.
- Jira Cloud APIs for data access, planned for the workload analysis pipeline.

The application does not use a separately hosted backend server or an external database.

### 2.1 System Context

```text
+------------------------------------------------------+
|                    Jira Cloud                        |
|                                                      |
|  +----------------------+    +--------------------+  |
|  | Codegeist-Aura UI    |    | Forge Functions    |  |
|  |                      |    |                    |  |
|  | React + TypeScript   |    | Resolver           |  |
|  | Vite build           |    |                    |  |
|  +----------+-----------+    +----------+---------+  |
|             |                           |            |
|             | @forge/bridge             |            |
|             +-------------------------->|            |
|                                         |            |
|                              +----------+---------+  |
|                              |                    |  |
|                              v                    v  |
|                         Jira Cloud API        Forge KVS|
|                                                      |
+------------------------------------------------------+
```

The diagram describes the intended system boundary. Jira API integration for workload data is not yet implemented.

## 3. Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Platform | Atlassian Forge | Application runtime and hosting |
| Jira module | `jira:globalPage` | Application entry point in Jira |
| Frontend | React | User interface |
| Frontend language | TypeScript | Type-safe application code |
| Frontend bundler | Vite | Custom UI build |
| Frontend/backend bridge | `@forge/bridge` | Resolver invocation |
| Backend | Forge Resolver | Backend function dispatch |
| Jira API client | `@forge/api` | Planned Jira REST API access |
| Configuration storage | `@forge/kvs` | Application settings |
| Unit testing | Vitest | Automated tests |
| Static analysis | ESLint | Code quality checks |

The Forge runtime is configured as `nodejs22.x` in `manifest.yml`.

## 4. Repository Architecture

The relevant source structure is:

```text
CodeGeist-Aura/
├── docs/
├── src/
│   ├── index.ts
│   ├── shared/
│   │   ├── types.ts
│   │   └── calculations.ts
│   └── storage/
│       └── settingsStore.ts
├── static/
│   └── codegeist-aura/
│       └── src/
├── tests/
├── manifest.yml
├── package.json
├── tsconfig.json
└── AGENT.md
```

The frontend and backend are maintained in the same repository but have separate build responsibilities.

### 4.1 Frontend

Location: `static/codegeist-aura/`

The frontend is a React and TypeScript application built with Vite and served through a Forge Custom UI resource.

Its responsibilities are:

- Render the application interface through a state-based view switcher (no URL routing).
- Share one project/board/sprint selection across all views via `SprintContext` (`src/sprintContext.ts`) and the single `ContextSelector` component.
- Display backend responses for Dashboard, Sprint Analysis, Unassigned Work, Recommendations, Team Report, and Settings views.
- Collect user input for capacity, estimation-mode, and threshold settings, persisted through the Forge bridge.
- Invoke backend functions through the Forge bridge.

Current views (Stage 6): `Dashboard` (KPI + member utilization cards from `getSprintAnalysis`), `JiraExplorer` (sprint issue table + `WorkloadPanel`), `UnassignedPanel`, `RecommendationsPanel`, `TeamReport` (deterministic plain-text report + copy), and `SettingsPanel` (per-project estimation mode, thresholds, per-sprint capacity). All sprint-dependent views read `sprintId` from the shared context; non-scrum boards disable sprint selection via `supportsSprintAnalysis`.

### 4.2 Backend

Location: `src/`

The backend entry point is `src/index.ts`.

It creates a Forge Resolver instance and registers the following handlers:

| Resolver | Current responsibility |
|---|---|
| `getAppInfo` | Returns application name, version, and description. |
| `getSettings` | Loads application settings. |
| `setSettings` | Persists application settings. |
| `getBootstrap` | Lists Jira projects accessible to the current user. |
| `getBoards` | Lists boards for a project. |
| `getSprints` | Lists sprints for a board. |
| `getSprintIssues` | Returns sprint issues with pagination metadata. |
| `getStoryPointsField` | Detects the Story Points field (KVS-cached). |
| `getSprintWorkload` | Builds the Stage 3 workload report for a sprint. |
| `getSprintAnalysis` | Builds the Stage 4 sprint analysis (classification, evidence, unassigned). |
| `getSprintRecommendations` | Builds Stage 5 redistribution recommendations (advisory, read-only). |

The exported handler is connected to the `resolver` function declared in `manifest.yml`.

Jira data resolvers accept an optional `siteUrl` payload value (sourced from `view.getContext()` on the frontend) so the backend can validate and derive issue browse URLs. `getSprintWorkload`, `getSprintAnalysis`, and `getSprintRecommendations` share the same `fetchSprintIssuesData` pipeline in `workloadService.ts` — one Jira issue fetch per request, including the optional Story Points field override pass.

### 4.3 Shared Code

Location: `src/shared/`

Shared source code contains types and calculation utilities used by the application.

| File | Responsibility |
|---|---|
| `types.ts` | Shared TypeScript definitions (`AppSettings`, `AppInfo`, estimation/capacity/threshold models). |
| `calculations.ts` | Classification thresholds and utilization classification logic. |
| `workload.ts` | `buildWorkloadReport` — Stage 3 workload aggregation (pure). |
| `analysis.ts` | `buildSprintAnalysis` — Stage 4 classification, evidence, unassigned (pure). |
| `recommendations.ts` | `buildRecommendations` — Stage 5 deterministic redistribution (pure). |
| `dashboard.ts` | `buildDashboardSummary` — Stage 6b KPI/member-card aggregation over `SprintAnalysis` (pure). |
| `reportText.ts` | `buildReportText` — Stage 6d deterministic team-report plain-text generator; `generatedAt` is an explicit parameter (pure). |
| `settingsOps.ts` | Immutable `AppSettings` operations: `removeCapacityOverride`, `setCapacityOverride`, `setEstimationMode`, `setThresholds`, `isValidCapacityValue`, `sanitizeAppSettings` — server-side validation (pure). |
| `sprintSelection.ts` | `pickDefaultSprint` — deterministic default sprint selection (pure). |
| `boardCapabilities.ts` | `supportsSprintAnalysis` / `boardTypeLabel` — board-type capability helpers. |
| `jiraTypes.ts`, `jiraMapping.ts`, `jiraErrors.ts`, `jiraService`-adjacent types | Jira API contracts, mappers, error classification (`classifyJiraStatus` HTTP-status→code mapping + `classifyServiceError` code→UI, pure). |
| `pagination.ts` | Jira pagination helpers with partial-data markers. |

Calculation behavior must remain deterministic and independently testable. Business rules for workload aggregation and recommendations are fixed by ADR-011 and ADR-012 and must not change without owner approval.

### 4.4 Storage

Location: `src/storage/settingsStore.ts`

The storage module provides the settings operations used by the resolver.

The application uses Forge KVS rather than a separately managed database. Exactly two keys exist: `settings:app` (application configuration) and `cache:fields:story-points` (field-detection cache, TTL 24 jam) via `src/storage/fieldCache.ts`.

Capacity configuration and other persistent application preferences belong to this storage boundary. No Jira issue data is persisted.

The `setSettings` resolver validates the payload with `sanitizeAppSettings` (pure, `src/shared/settingsOps.ts`) **before** writing to KVS — invalid payloads are rejected and never reach storage. `loadSettings` re-sanitizes stored data: malformed stored data falls back to defaults, while KVS read failures propagate as storage errors. Storage is scoped per app installation on the Jira site (shared across users of that installation; ADR-013/ADR-014).

## 5. Runtime and Request Flow

### 5.1 Current Request Flow

The currently verified application flow is:

1. A user opens Codegeist-Aura from Jira.
2. Jira loads the Forge Custom UI resource.
3. The React application renders its initial interface.
4. The frontend invokes the backend through the Forge bridge.
5. The Forge Resolver dispatches the requested handler.
6. The backend returns the response to the frontend.
7. The frontend displays the returned application information.

The connection has been verified in the development installation. The dashboard displays the application version returned by the backend.

### 5.2 Current Settings Flow

The backend exposes two settings operations:

```text
Frontend
   |
   | invoke('getSettings')
   v
Forge Resolver
   |
   v
settingsStore.loadSettings()
   |
   v
Forge KVS
```

The write path is:

```text
Frontend
   |
   | invoke('setSettings', payload)
   v
Forge Resolver
   |
   | sanitizeAppSettings(payload) — reject invalid before storage
   v
settingsStore.saveSettings()
   |
   v
Forge KVS
```

Handlers verified by unit tests (299/299 suite, 16 files). Settings payload validation and storage behavior are covered by `sanitizeAppSettings` tests and `settingsStore` tests with an in-memory `@forge/kvs` mock; live persistence per screen remains to be verified by the owner (Stage 7 has no deployment).

## 6. Target Jira Data Pipeline

The workload analysis pipeline is a planned backend responsibility.

Its intended processing sequence is:

```text
Jira Cloud
    |
    | Read project, sprint, and issue data
    v
Jira Data Retrieval
    |
    | Normalize API responses
    v
Workload Input Model
    |
    | Apply estimation rules
    v
Workload Calculation
    |
    | Compare against configured capacity
    v
Analysis Result
    |
    +---- Member workload
    +---- Utilization
    +---- Overload indicators
    +---- Unassigned issues
    +---- Redistribution recommendations
    |
    v
Forge Resolver Response
    |
    v
Custom UI
```

The pipeline must be implemented in independently testable stages.

### 6.1 Jira Data Retrieval

The backend is expected to retrieve only the Jira information required by the selected analysis scope.

Potential data includes:

- Project metadata.
- Board and sprint information.
- Issue identifiers and summaries.
- Issue status and assignee.
- Available estimation fields.
- User information required for presentation.

The exact endpoint selection, pagination behavior, response normalization, and error handling must be established during the Jira integration implementation.

No assumption should be made that a particular Jira field or endpoint is available on every site.

### 6.2 Estimation Normalization

The system requires a consistent workload unit before issues can be aggregated.

The planned fallback order is:

1. Story Points.
2. Original time estimate, converted into hours.
3. Issue count.

The selected estimation mode and its provenance must be visible in the application. A fallback must not silently mix incompatible units.

Site-specific custom field identifiers must be discovered or configured rather than hardcoded as universal identifiers.

### 6.3 Workload Calculation

For each team member, the analysis engine will aggregate the workload of relevant unfinished issues within the selected scope.

Utilization is defined as:

```text
utilization = workload / capacity * 100
```

Overload classification must use configurable thresholds and a clearly defined boundary rule.

Issues without an assignee must be reported separately rather than included in a member's workload.

The calculation engine must handle missing estimates, missing capacities, empty datasets, and invalid values explicitly.

### 6.4 Redistribution Recommendations

The recommendation engine is implemented as a pure, deterministic module at `src/shared/recommendations.ts` (`buildRecommendations`), consuming the Stage 4 `SprintAnalysis`.

Each recommendation includes:

- Issue identifier (`issueKey`) and summary.
- Current assignee (`fromMember`, `null` for unassigned placement suggestions).
- Suggested recipient (`toMember`).
- Workload value and unit (`estimateValue`, `estimateUnit`).
- Reason for the recommendation, plus before/after utilization estimates.

The algorithm uses a single candidate ordering (unassigned first, then issues from `overloaded` members; `estimateValue` desc → `issueKey` asc) that is also the output order, a sequential workload simulation, per-candidate source re-validation, a recipient anti-overload check, and a default cap of five accepted recommendations. Skipped candidates are reported with explicit reasons, and `partialData` flags reports built on incomplete issue data.

Recommendations are advisory only. The engine must not execute Jira issue assignment or other mutations.

## 7. Data Ownership and Persistence

The system has two primary data sources.

| Data | Source | Ownership |
|---|---|---|
| Projects and issues | Jira Cloud | Jira |
| Sprint and board information | Jira Software | Jira |
| User and assignee information | Jira Cloud | Jira |
| Capacity configuration | Forge KVS | Codegeist-Aura |
| Application preferences | Forge KVS | Codegeist-Aura |
| Workload analysis | Derived at runtime | Codegeist-Aura |

Jira remains the source of truth for project and issue data.

Forge KVS stores application-specific configuration. It must not become an alternative source of truth for Jira issue information.

## 8. Authorization and Security Boundaries

Jira data access must respect the permissions of the user interacting with the application.

The intended integration model is user-context Jira access through Forge APIs, subject to the permissions and scopes declared in `manifest.yml`.

The current manifest declares read-oriented scopes:

- `read:jira-work`
- `read:jira-user`
- `read:jql:jira`
- `read:issue-details:jira`
- `read:sprint:jira-software`
- `read:board-scope:jira-software`
- `read:project:jira`

The presence of a scope in the manifest does not mean the corresponding API integration has already been implemented.

Security requirements:

1. Request only the scopes required by implemented functionality.
2. Do not introduce Jira write scopes for the workload analysis MVP.
3. Do not store user API tokens in application storage.
4. Validate resolver input before processing it.
5. Do not expose data that the requesting user cannot access in Jira.
6. Treat capacity configuration as application data, not as Jira issue data.
7. Keep recommendations separate from actual Jira mutations.

## 9. Failure Handling

The target implementation must distinguish between integration failures and valid empty results.

| Condition | Required behavior |
|---|---|
| No accessible project | Display an appropriate empty or permission state. |
| Sprint contains no relevant issues | Return an empty analysis result. |
| Issue has no estimation value | Apply the configured fallback or report missing data. |
| Member has no configured capacity | Mark capacity as unconfigured. |
| Jira API returns an authorization error | Return a controlled permission error. |
| Jira API returns rate limiting | Handle retry or report temporary unavailability. |
| Pagination is incomplete | Do not present partial results as complete. |
| KVS operation fails | Return a controlled storage error. |

Error responses should be structured so the frontend can display actionable messages without exposing internal implementation details.

## 10. Testing Boundaries

Testing is divided into three levels.

### Unit Tests

Test isolated calculation and transformation logic.

Examples:

- Workload aggregation.
- Utilization calculation.
- Threshold classification.
- Estimation fallback.
- Recommendation ordering.
- Handling of missing and invalid input.

### Backend Integration Tests

Verify:

- Resolver input and output contracts.
- Jira API response handling.
- Pagination.
- Permission failures.
- KVS read and write operations.

### Jira Environment Tests

Verify the installed application in a development Jira site:

- Custom UI loading.
- Frontend-to-resolver communication.
- Resolver execution.
- Jira data access under the current user's permissions.
- Settings persistence.
- Correct display of empty and error states.

A successful frontend build or Forge deployment alone does not establish that Jira data integration works.

## 11. Deployment Model

The application uses Forge environments.

The development workflow is:

```text
Source Changes
     |
     v
Local Validation
     |
     v
forge lint
     |
     v
forge deploy --environment development
     |
     v
forge install / forge install --upgrade
     |
     v
forge tunnel
     |
     v
Jira Development Testing
```

The development environment is used for implementation and integration testing.

Production deployment must be treated as a separate release operation after validation and review.

The application manifest defines the Jira global page, Custom UI resource, resolver function, runtime, application identifier, and required scopes.

## 12. Architectural Constraints

The following constraints apply to implementation:

- Keep the application within the Atlassian Forge platform.
- Keep frontend presentation separate from backend data access.
- Keep business calculations independent from Forge-specific APIs.
- Keep Jira data read-only.
- Keep workload calculations deterministic.
- Preserve issue-level evidence for analytical results.
- Make estimation units and fallback behavior explicit.
- Avoid external services unless a documented architectural decision justifies them.
- Test calculation logic independently from Jira API integration.

## 13. Implementation Status

| Component | Status |
|---|---|
| Forge application registration | Implemented |
| Jira global page module | Implemented |
| React Custom UI scaffold | Implemented |
| Forge Resolver entry point | Implemented |
| Application information resolver | Implemented |
| Settings resolver handlers | Implemented |
| Forge KVS settings integration | Implemented at storage layer |
| Frontend and resolver connection | Verified |
| Jira project retrieval | Implemented |
| Sprint and issue retrieval | Implemented |
| Workload analysis pipeline | Implemented |
| Capacity-based utilization | Implemented |
| Overload detection | Implemented |
| Unassigned-work analysis | Implemented |
| Redistribution engine | Implemented |
| App shell & shared sprint context | Implemented |
| Dashboard (KPI + member cards) | Implemented |
| Capacity/estimation/threshold settings | Implemented |
| Team reporting | Implemented |
| Server-side settings validation | Implemented — Stage 7b |
| Error-path classification (`classifyJiraStatus`) | Implemented — Stage 7a |
| Security & permission audit | Implemented — Stage 7d (read-only; 2 unused scopes pending owner decision) |

Status must be updated only when implementation evidence is available.

---

## Related Documents

- [README](../README.md)
- [Requirements](REQUIREMENTS.md)
- [Specification](SPECIFICATION.md)
- [Roadmap](ROADMAP.md)
- [Decisions](DECISIONS.md)
- [Compliance](COMPLIANCE.md)
- [Setup](SETUP.md)
- [Team](TEAM.md)
