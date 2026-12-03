import type { IssueEvidence } from '../../../../src/shared/analysis';
import IssueLink from './IssueLink';

function formatEstimate(e: IssueEvidence): string {
  if (e.estimateValue === null) return 'tanpa estimasi';
  const v = Math.round(e.estimateValue * 10) / 10;
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${e.estimateUnit}`;
}

/**
 * Daftar issue unfinished tanpa assignee — dipakai bersama oleh
 * WorkloadPanel (section di Analisis Sprint) dan UnassignedPanel
 * (view navigasi Stage 6a).
 */
export default function UnassignedIssueList({
  issues,
}: {
  issues: IssueEvidence[];
}) {
  return (
    <ul className="evidence-list">
      {issues.map((issue) => (
        <li key={issue.key}>
          <IssueLink issueKey={issue.key} browseUrl={issue.browseUrl} />{' '}
          <span className="muted">
            {issue.summary}
            {issue.status ? ` · ${issue.status}` : ''}
            {issue.priority ? ` · ${issue.priority}` : ''}
            {` · ${formatEstimate(issue)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}
