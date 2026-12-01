# Codegeist-Aura — Requirements Specification

## 1. Purpose

This document defines the functional requirements, non-functional requirements, business rules, and acceptance criteria for Codegeist-Aura.

Codegeist-Aura is a Jira Cloud application intended to help engineering team leads inspect workload distribution across project members. The system derives workload information from Jira issues and compares it against capacity configured for the selected analysis period.

This document describes the required MVP behavior. A requirement is not considered implemented merely because it is specified here.

## 2. Product Scope

### 2.1 Primary User

**Engineering Team Lead / Scrum Master**

Responsible for sprint planning and workload coordination. The primary user needs to identify overloaded members, available capacity, unassigned work, and workload imbalance without manually inspecting every issue.

### 2.2 Secondary Users

| User | Responsibility |
|---|---|
| Engineering Manager | Reviews team workload and uses analysis results during planning or evaluation. |
| Individual Contributor | Inspects personal workload relative to configured capacity. |

The MVP is primarily designed around the engineering team lead workflow.

### 2.3 System Boundary

The application operates within Jira Cloud through Atlassian Forge.

Jira remains the source of truth for project, sprint, issue, and user information. Codegeist-Aura stores only application-specific configuration and derives analytical results from accessible Jira data.

The application is read-only with respect to Jira work items.

## 3. Functional Requirements

Priority definitions:

- **P0:** Required for the core MVP workflow.
- **P1:** Required for the extended MVP experience after core analysis is available.

Initial status for the requirements below is `Not Implemented` unless explicitly updated with implementation evidence.

### 3.1 Jira Data Acquisition

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-001 | Retrieve accessible Jira projects. | P0 | The user can select a project available under their Jira permissions. |
| FR-002 | Retrieve boards and sprint information relevant to the selected project. | P0 | Available sprint information is displayed without relying on hardcoded identifiers. |
| FR-003 | Retrieve issues within the selected project and sprint scope. | P0 | Returned issues belong to the requested analysis scope. |
| FR-004 | Retrieve the issue attributes required for workload analysis. | P0 | Issue key, summary, status, assignee, priority, and available estimation data are normalized into the application data model. |
| FR-005 | Handle Jira API pagination. | P0 | All pages within the supported query scope are processed before an analysis is marked complete. |
| FR-006 | Respect the requesting user's Jira permissions. | P0 | The application does not expose project or issue information unavailable to the requesting user. |

### 3.2 Workload Calculation

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-007 | Normalize issue estimates into a consistent workload unit. | P0 | Each analyzed issue has a valid workload value and an associated estimation mode, or is explicitly marked as missing. |
| FR-008 | Aggregate unfinished issue workload by assignee. | P0 | Member totals equal the sum of eligible issues assigned to that member within the selected scope. |
| FR-009 | Support an estimation fallback strategy. | P0 | The system follows the configured estimation precedence and identifies the active estimation mode. |
| FR-010 | Calculate utilization against configured capacity. | P0 | Utilization is calculated from workload and valid capacity values. |
| FR-011 | Handle missing capacity configuration. | P0 | An unconfigured capacity is identified explicitly and is not silently treated as a verified capacity value. |

### 3.3 Workload Dashboard

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-012 | Display workload totals per team member. | P0 | Each displayed member has an associated workload total and estimation unit. |
| FR-013 | Display capacity utilization. | P0 | Utilization is displayed as a percentage when valid capacity is available. |
| FR-014 | Display workload distribution across members. | P0 | The dashboard provides a comparative representation of member workload. |
| FR-015 | Allow project and sprint selection. | P0 | Changing the selected scope refreshes the analysis using the corresponding Jira data. |
| FR-016 | Provide loading, empty, and error states. | P0 | Each data-dependent view distinguishes loading, valid empty results, and failed requests. |

### 3.4 Overload Detection

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-017 | Classify workload utilization using configurable thresholds. | P0 | Members are classified according to the active threshold configuration. |
| FR-018 | Identify overloaded team members. | P0 | Members exceeding or reaching the overload threshold are explicitly identified. |
| FR-019 | Provide issue-level evidence for overload results. | P0 | Each overload result can be traced to the unfinished issues contributing to its workload total. |

### 3.5 Unassigned Work

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-020 | Identify unfinished issues without an assignee. | P0 | Unassigned issues are listed separately from member workload totals. |
| FR-021 | Display relevant issue information. | P0 | Each entry includes issue key, summary, priority, status, and available estimation data. |
| FR-022 | Provide a direct link to the original Jira issue. | P0 | Selecting an issue opens its corresponding Jira issue page. |

### 3.6 Sprint Analysis

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-023 | Compare workload distribution across sprint members. | P1 | The selected sprint provides a comparable workload view for its members. |
| FR-024 | Highlight workload concentration and imbalance. | P1 | The analysis identifies concentration using an explicit and documented rule. |

### 3.7 Redistribution Recommendations

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-025 | Generate deterministic redistribution recommendations. | P1 | Identical inputs and configuration produce identical recommendation results. |
| FR-026 | Explain each recommendation. | P1 | Each suggestion identifies the issue, current workload context, suggested recipient, and reason. |
| FR-027 | Keep recommendations advisory. | P0 | Generating or viewing a recommendation never modifies a Jira issue or assignee. |

### 3.8 Capacity Configuration

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-028 | Configure member capacity for an analysis period. | P1 | An authorized user can define capacity and its unit for a team member. |
| FR-029 | Persist capacity configuration using Forge KVS. | P1 | Saved configuration remains available after the application is reloaded. |
| FR-030 | Distinguish configured capacity from Jira workload. | P1 | The interface clearly identifies the source of both values. |
| FR-031 | Validate capacity input. | P1 | Invalid, negative, or incompatible capacity values are rejected. |

### 3.9 Team Reporting

| ID | Requirement | Priority | Acceptance Criteria |
|---|---|---|---|
| FR-032 | Display a team workload summary. | P1 | The report summarizes member utilization, overloaded members, and unassigned issues. |
| FR-033 | Preserve analysis scope in the report. | P1 | The report identifies the project and sprint used to generate its results. |

## 4. Non-Functional Requirements

### 4.1 Performance

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-001 | Support analysis of teams with up to 20 members and 500 issues per sprint. | The system completes retrieval and analysis within the defined MVP performance target. |
| NFR-002 | Avoid unnecessary Jira API requests. | Requests are limited to data required by the selected analysis scope. |
| NFR-003 | Handle paginated responses. | Performance and result completeness are evaluated across all required pages. |

The initial performance target is a dashboard response within five seconds for the reference workload of 20 members and 500 issues, subject to Jira API response time and Forge runtime constraints. This target must be measured rather than assumed.

### 4.2 Security

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-004 | Use Forge-managed authentication. | No user API token or application credential is embedded in frontend source code. |
| NFR-005 | Respect Jira authorization. | Results are limited to data accessible by the requesting user. |
| NFR-006 | Minimize application permissions. | Manifest scopes are limited to the requirements implemented by the application. |
| NFR-007 | Validate backend inputs. | Invalid resolver payloads are rejected before processing. |
| NFR-008 | Maintain read-only Jira access. | The application does not perform issue, assignee, sprint, or status mutations. |

### 4.3 Privacy

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-009 | Keep Jira information within the approved application boundary. | No external data transmission is introduced without an explicit architectural and compliance review. |
| NFR-010 | Minimize persisted data. | Forge KVS stores application configuration rather than duplicating Jira issue records unnecessarily. |

### 4.4 Reliability

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-011 | Handle Jira API failures. | Authorization, missing-resource, rate-limit, and server errors produce controlled application responses. |
| NFR-012 | Handle storage failures. | KVS failures do not silently report successful persistence. |
| NFR-013 | Distinguish incomplete results. | Partial retrieval is never presented as a complete workload analysis. |

### 4.5 Maintainability

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-014 | Use strict TypeScript. | Type checking completes without errors. |
| NFR-015 | Keep calculation logic independently testable. | Business calculations can be tested without invoking Jira APIs. |
| NFR-016 | Separate application responsibilities. | UI, resolver, data retrieval, storage, and calculation logic have defined boundaries. |
| NFR-017 | Preserve reproducible validation. | Build, lint, typecheck, and test commands are documented and executable. |

### 4.6 Compatibility

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| NFR-018 | Support Jira Cloud through Atlassian Forge. | The application installs and runs in a supported Jira Cloud environment. |
| NFR-019 | Handle site-specific Jira configuration. | Custom field identifiers and unavailable fields are not assumed to be universal. |

## 5. Business Rules

The following rules define the intended workload analysis behavior.

### 5.1 Analysis Scope

An analysis is performed against a selected project and sprint.

Only issues belonging to the selected scope are considered. The issue status determines whether an issue contributes to unfinished workload.

The exact status classification must be based on Jira status category or an explicitly documented status mapping, not assumptions about issue status names.

### 5.2 Estimation Precedence

The intended estimation precedence is:

1. Story Points.
2. Original time estimate.
3. Issue count fallback.

The active mode must be consistent within an analysis result. Values from different units must not be added together.

#### Story Points

- Use a detected or explicitly configured Jira custom field.
- Do not assume a universal custom field identifier.
- Missing or invalid values must be handled explicitly.

#### Original Time Estimate

Use `timeoriginalestimate` when available and configured.

Conversion:

```text
hours = timeoriginalestimate_seconds / 3600
```

#### Issue Count

When no supported estimate is available and fallback is enabled:

```text
issue workload = 1
```

The interface must identify this mode as issue count rather than presenting it as Story Points or hours.

### 5.3 Workload Aggregation

For member `m`:

```text
workload(m) =
    sum(issue_estimate)
    for eligible unfinished issues assigned to m
```

Issues without an assignee are excluded from member totals and included in the unassigned-work result.

### 5.4 Capacity Utilization

For a member with valid capacity:

```text
utilization(m) =
    workload(m) / capacity(m) * 100
```

Capacity must use the same unit as the workload being analyzed.

A zero or missing capacity must not result in division by zero or an invented utilization percentage.

### 5.5 Initial Classification Thresholds

The initial target thresholds are:

| Classification | Utilization |
|---|---:|
| On Track | Below 80% |
| Watch | 80% to below 100% |
| Overloaded | 100% or above |

These are initial product defaults. Threshold configuration and exact boundary behavior must be implemented and tested before being treated as configurable functionality.

### 5.6 Data Provenance

Analytical values must be traceable to their source.

- Workload totals must be traceable to contributing Jira issues.
- Capacity values must be traceable to application configuration.
- Estimation mode must be visible.
- Missing data must be identified instead of silently replaced.

## 6. Acceptance Criteria for MVP

The MVP is considered functionally complete only when all applicable criteria below have been demonstrated in a Jira development environment.

- [ ] Application installs successfully on a Jira Cloud site.
- [ ] Application retrieves accessible projects from Jira.
- [ ] User can select a project and sprint.
- [ ] Application retrieves all issues within the selected scope.
- [ ] Pagination is handled without silently omitting issues.
- [ ] Dashboard displays actual Jira data without relying on mock records.
- [ ] Workload totals are consistent with the source issues.
- [ ] Estimation mode and fallback behavior are visible.
- [ ] Utilization is calculated against valid configured capacity.
- [ ] Overload results include issue-level evidence.
- [ ] Unassigned issues are listed separately.
- [ ] Issue entries link to their original Jira pages.
- [ ] Capacity configuration persists after reload.
- [ ] Recommendations are deterministic and advisory.
- [ ] No Jira issue mutation is performed.
- [ ] Loading, empty, and error states are verified.
- [ ] Automated tests cover critical calculation and recommendation rules.
- [ ] Documentation reflects the final implementation.
- [ ] A reproducible demonstration is available.

Documentation, repository publication, and demonstration delivery are project deliverables; they do not replace functional acceptance testing.

## 7. Out of Scope

The following capabilities are excluded from the MVP:

| Excluded Capability | Reason |
|---|---|
| Automatic issue reassignment | Requires explicit approval and write permissions; conflicts with the read-only MVP. |
| Jira issue, status, or sprint mutation | Outside the current product boundary. |
| Confluence integration | Not required for workload analysis. |
| Bitbucket integration | Not required for the MVP. |
| Jira Service Management integration | Outside the selected engineering-team workflow. |
| External LLM or AI agent integration | Deterministic analysis is the selected MVP approach. |
| Historical velocity and cross-sprint trend analytics | Deferred beyond the initial workload analysis scope. |
| Burndown and forecasting | Not required for the MVP. |
| Teamwork Graph integration | Optional future evaluation, not a core dependency. |
| Native mobile application | Jira Cloud Custom UI is the selected delivery platform. |
| Independent application authentication | Jira permissions are used as the access-control boundary. |

## 8. Requirement Traceability

Requirements are implemented and verified through the project task plan.

The traceability relationship is:

```text
Requirement ID
      |
      v
Implementation Task
      |
      v
Source Code
      |
      v
Automated / Integration Test
      |
      v
Verification Evidence
```

A requirement must not be marked complete solely because its code has been written. Its acceptance criteria must be verified and the evidence recorded in the project context.

The implementation task plan is maintained separately from this document.

---

## Related Documents

- [README](../README.md)
- [Architecture](ARCHITECTURE.md)
- [Specification](SPECIFICATION.md)
- [Roadmap](ROADMAP.md)
- [Decisions](DECISIONS.md)
- [Compliance](COMPLIANCE.md)
- [Setup](SETUP.md)
- [Team](TEAM.md)
