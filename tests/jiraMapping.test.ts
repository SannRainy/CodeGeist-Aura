import { describe, expect, it } from 'vitest';
import {
  detectStoryPointsField,
  extractValues,
  mapBoard,
  mapIssue,
  mapProject,
  mapSprint,
  parseJiraTimeEstimate,
  type JiraFieldMeta,
} from '../src/shared/jiraMapping';

describe('mapProject', () => {
  it('memetakan field yang valid', () => {
    expect(
      mapProject({ id: '10000', key: 'PROJ', name: 'Project', projectTypeKey: 'software' }),
    ).toEqual({ id: '10000', key: 'PROJ', name: 'Project', projectTypeKey: 'software' });
  });
  it('mengembalikan null jika field wajib hilang', () => {
    expect(mapProject({ key: 'PROJ' })).toBeNull();
    expect(mapProject({})).toBeNull();
  });
});

describe('mapBoard', () => {
  it('memetakan board scrum dan kanban', () => {
    expect(mapBoard({ id: 1, name: 'B1', type: 'scrum' })).toEqual({ id: 1, name: 'B1', type: 'scrum' });
    expect(mapBoard({ id: 2, name: 'B2', type: 'kanban' })?.type).toBe('kanban');
  });
  it('null jika tipe bukan scrum/kanban valid tetap dipetakan apa adanya', () => {
    expect(mapBoard({ id: 3, name: 'B3', type: 'simple' })?.type).toBe('simple');
  });
});

describe('mapSprint', () => {
  it('memetakan state valid', () => {
    expect(mapSprint({ id: 5, name: 'S1', state: 'active' })?.state).toBe('active');
    expect(mapSprint({ id: 6, name: 'S2', state: 'closed' })?.state).toBe('closed');
  });
  it('state tidak dikenal fallback ke future', () => {
    expect(mapSprint({ id: 7, name: 'S3', state: 'weird' })?.state).toBe('future');
  });
});

describe('parseJiraTimeEstimate', () => {
  it('angka → detik langsung', () => {
    expect(parseJiraTimeEstimate(7200)).toBe(7200);
  });
  it('format Jira natural', () => {
    expect(parseJiraTimeEstimate('2h')).toBe(7200);
    expect(parseJiraTimeEstimate('1h 30m')).toBe(5400);
    expect(parseJiraTimeEstimate('1d')).toBe(86400);
    expect(parseJiraTimeEstimate('1w')).toBe(604800);
  });
  it('ISO-8601 duration', () => {
    expect(parseJiraTimeEstimate('PT2H30M')).toBe(9000);
    expect(parseJiraTimeEstimate('P1DT4H')).toBe(100800);
  });
  it('null untuk nilai tidak valid', () => {
    expect(parseJiraTimeEstimate(null)).toBeNull();
    expect(parseJiraTimeEstimate('abc')).toBeNull();
    expect(parseJiraTimeEstimate('')).toBeNull();
    expect(parseJiraTimeEstimate(-5)).toBeNull();
  });
});

describe('mapIssue', () => {
  const raw = {
    id: '10001',
    key: 'PROJ-1',
    fields: {
      summary: 'Task A',
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      priority: { name: 'High' },
      assignee: {
        accountId: 'acc-1',
        displayName: 'Alice',
        avatarUrls: { '48x48': 'http://avatar' },
        active: true,
      },
      project: { id: '10000', key: 'PROJ' },
      issuetype: { name: 'Story' },
      resolution: null,
      timetracking: { originalEstimateSeconds: 14400 },
      customfield_10016: 5,
      created: '2026-01-01T00:00:00.000+0000',
    },
  };

  it('memetakan semua field yang tersedia', () => {
    const issue = mapIssue(raw, 'customfield_10016');
    expect(issue).not.toBeNull();
    expect(issue!.key).toBe('PROJ-1');
    expect(issue!.assignee?.accountId).toBe('acc-1');
    expect(issue!.storyPoints).toBe(5);
    expect(issue!.originalEstimateSeconds).toBe(14400);
    expect(issue!.resolution).toBeNull();
  });

  it('storyPoints null jika field id tidak diberikan atau nilai bukan angka', () => {
    expect(mapIssue(raw, null)!.storyPoints).toBeNull();
    expect(mapIssue({ ...raw, fields: { ...raw.fields, customfield_10016: '5' } }, 'customfield_10016')!.storyPoints).toBeNull();
  });

  it('originalEstimate fallback ke parse string', () => {
    const issue = mapIssue(
      { ...raw, fields: { ...raw.fields, timetracking: { originalEstimate: '2h' } } },
      null,
    );
    expect(issue!.originalEstimateSeconds).toBe(7200);
  });

  it('assignee null tetap null (bukan undefined/placeholder)', () => {
    const issue = mapIssue({ ...raw, fields: { ...raw.fields, assignee: null } }, null);
    expect(issue!.assignee).toBeNull();
  });

  it('issue tanpa assignee.accountId → assignee null', () => {
    const issue = mapIssue(
      { ...raw, fields: { ...raw.fields, assignee: { displayName: 'No ID' } } },
      null,
    );
    expect(issue!.assignee).toBeNull();
  });

  it('mengembalikan null jika id/key/fields hilang', () => {
    expect(mapIssue({ id: '1' }, null)).toBeNull();
    expect(mapIssue({ id: '1', key: 'K-1' }, null)).toBeNull();
  });
});

describe('detectStoryPointsField', () => {
  const fields: JiraFieldMeta[] = [
    { id: 'summary', name: 'Summary', schema: { type: 'string' } },
    { id: 'customfield_10016', name: 'Story Points', schema: { type: 'number', custom: 'com.pyxis.greenhopper.jira:jsw-story-points' } },
    { id: 'customfield_10020', name: 'Sprint', schema: { type: 'array', custom: 'com.pyxis.greenhopper.jira:gh-sprint' } },
    { id: 'customfield_99999', name: 'Story Points Estimate', schema: { type: 'number' } },
  ];

  it('mendeteksi kandidat story points', () => {
    const result = detectStoryPointsField(fields);
    expect(result.candidates.length).toBe(2);
    expect(result.selected).not.toBeNull();
    expect(result.selected!.id).toBe('customfield_10016');
  });

  it('memilih field bertipe number bila ada beberapa kandidat', () => {
    const result = detectStoryPointsField(fields);
    expect(result.selected!.name).toMatch(/story points/i);
  });

  it('selected null jika tidak ada kandidat', () => {
    const result = detectStoryPointsField([{ id: 'a', name: 'Summary' }]);
    expect(result.selected).toBeNull();
    expect(result.candidates).toEqual([]);
  });
});

describe('extractValues', () => {
  it('mengekstrak array values', () => {
    expect(extractValues({ values: [1, 2] })).toEqual([1, 2]);
    expect(extractValues({ values: 'nope' })).toEqual([]);
    expect(extractValues(null)).toEqual([]);
    expect(extractValues([1, 2])).toEqual([]); // array root bukan values
  });
});
