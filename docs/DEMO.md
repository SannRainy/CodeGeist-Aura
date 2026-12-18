# Codegeist-Aura: demo walkthrough

**Category:** Apps for Software Teams

Codegeist-Aura helps engineering leads decide which work to redistribute during a sprint. It compares each member's assigned workload with their capacity, identifies unassigned issues, and explains proposed moves using projected utilization. The lead decides what to change. Aura never modifies Jira issues.

## Four-minute rehearsal

Start with `npm run demo` after following the [setup steps](../README.md#local-demo-no-jira-login-required). Select English in the header for this walkthrough. The browser remembers the language when local storage is available. Keep the synthetic data label visible. Reload before each take.

| Time | Screen | What to show |
| --- | --- | --- |
| 0:00-0:40 | Dashboard | Open Nadia's **Issue details** to explain her 13 points against a capacity of 10. Toggle **Compare impact**: Nadia goes from 130% to 80%, Bima from 20% to 90%, and Sari stays at 80%. The badges reflect current status. |
| 0:40-1:15 | Dashboard | Uncheck DEMO-5. Moving only DEMO-2 brings Bima to 70% and Nadia to 80%, but leaves one issue unassigned. Select **Clear selection** to see the baseline, then **Select all** to restore both moves. |
| 1:15-1:40 | Unassigned Work | The receipt email has no owner. Its 2 points are not in anyone's assigned workload. |
| 1:40-2:40 | Recommendations | Explain how the projected load changes as recommendations accumulate. Return to the sprint to show that the original assignments are intact. |
| 2:40-3:30 | Settings | Increase Nadia's capacity from 10 to 15, save, then revisit the dashboard. Her utilization drops below 100% without moving an issue. |
| 3:30-4:00 | Team Report | Show the updated summary and the synthetic sprint label. Close with the decision the lead still needs to make. |

The Team Balance Score starts at 62.2. Moving DEMO-2 alone and selecting both moves each score 95.6: Bima is 10 percentage points below or above his teammates. Only the second scenario assigns the receipt email. Check unassigned work and overload alongside the score.

In **Sprint risk**, expand the unassigned issue to show DEMO-5. Risk starts at **High** because Nadia is at 130%, even though measured demand is only 25 of 30 points. Selecting DEMO-2 alone leaves **Needs review** because DEMO-5 has no owner. Both moves together resolve these indicators. This checks workload and assignment risks, not the probability of meeting a deadline.

This rehearsal does not verify Forge, permissions, Jira data retrieval or KVS persistence. For live verification, open the installed app inside Jira, select a Scrum board, and check the results against the actual issues. Do not present the rehearsal as a live Jira session.
