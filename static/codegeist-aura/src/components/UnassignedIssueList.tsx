import type { IssueEvidence } from '../../../../src/shared/analysis';
import { useLanguage } from '../language';
import IssueLink from './IssueLink';

export function unitLabel(unit: string, language: 'en' | 'id', value?: number): string {
  switch (unit) {
    case 'jam': return language === 'id' ? 'jam' : value === 1 ? 'hour' : 'hours';
    case 'isu': return language === 'id' ? 'isu' : value === 1 ? 'issue' : 'issues';
    case 'story points': return language === 'id' ? 'poin cerita' : value === 1 ? 'story point' : 'story points';
    default: return unit;
  }
}

export function formatWorkload(value: number, unit: string, language: 'en' | 'id'): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${unitLabel(unit, language, rounded)}`;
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
  const { language, t } = useLanguage();
  return (
    <ul className="evidence-list">
      {issues.map((issue) => (
        <li key={issue.key}>
          <IssueLink issueKey={issue.key} browseUrl={issue.browseUrl} />{' '}
          <span className="muted">
            {issue.summary}
            {issue.status ? ` · ${issue.status}` : ''}
            {issue.priority ? ` · ${issue.priority}` : ''}
            {' · '}
            {issue.estimateValue === null
              ? t('no estimate', 'tanpa estimasi')
              : formatWorkload(issue.estimateValue, issue.estimateUnit, language)}
          </span>
        </li>
      ))}
    </ul>
  );
}
