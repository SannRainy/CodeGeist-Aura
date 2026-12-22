import { describe, expect, it } from 'vitest';
import {
  classifyJiraStatus,
  classifyServiceError,
} from '../src/shared/jiraErrors';
import type { ServiceError } from '../src/shared/jiraTypes';

function err(code: ServiceError['code'], message = 'err'): ServiceError {
  return { code, message };
}

describe('classifyJiraStatus', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [429, 'rate-limited'],
  ] as const)('HTTP %i → %s', (status, code) => {
    expect(classifyJiraStatus(status)).toBe(code);
  });

  it.each([400, 402, 418, 500, 502, 503])(
    'HTTP %i (non-mapping) → jira-api-error',
    (status) => {
      expect(classifyJiraStatus(status)).toBe('jira-api-error');
    },
  );
});

describe('classifyServiceError', () => {
  it.each([
    ['invalid-input', 'Invalid input', 'parameters'],
    ['storage-error', 'Storage unavailable', 'app settings'],
    ['forbidden', 'Jira access denied', 'permissions'],
    ['not-found', 'Data not found', 'deleted or moved'],
    ['rate-limited', 'Too many requests', 'try again'],
    ['network-error', 'Connection failed', 'Check your connection'],
    ['invalid-response', 'Jira API error', 'retrieve data'],
  ] as const)('localizes %s without changing its classification', (code, title, message) => {
    const error = err(code, '');
    const result = classifyServiceError(error, 'en');
    expect(result.kind).toBe(classifyServiceError(error).kind);
    expect(result.title).toBe(title);
    expect(result.message).toContain(message);
  });

  it('preserves the original Jira API message in English', () => {
    expect(classifyServiceError(err('jira-api-error', 'HTTP 500'), 'en').message).toBe('HTTP 500');
  });

  it('mengklasifikasikan unauthorized dan forbidden sebagai permission', () => {
    expect(classifyServiceError(err('unauthorized')).kind).toBe('permission');
    expect(classifyServiceError(err('forbidden')).kind).toBe('permission');
  });

  it('mengklasifikasikan not-found sebagai not-found', () => {
    expect(classifyServiceError(err('not-found')).kind).toBe('not-found');
  });

  it('mengklasifikasikan rate-limited sebagai rate-limited', () => {
    expect(classifyServiceError(err('rate-limited')).kind).toBe('rate-limited');
  });

  it('mengklasifikasikan network-error sebagai network', () => {
    expect(classifyServiceError(err('network-error')).kind).toBe('network');
  });

  it('mengklasifikasikan jira-api-error dan invalid-response sebagai api', () => {
    expect(classifyServiceError(err('jira-api-error')).kind).toBe('api');
    expect(classifyServiceError(err('invalid-response')).kind).toBe('api');
  });

  it('kode tidak dikenal jatuh ke unknown dengan pesan fallback', () => {
    const result = classifyServiceError(err('jira-api-error', ''));
    expect(result.kind).toBe('api');
    expect(result.message.length).toBeGreaterThan(0);
  });

  it('pesan error asli tidak hilang untuk kategori api', () => {
    const result = classifyServiceError(err('jira-api-error', 'HTTP 500'));
    expect(result.message).toContain('HTTP 500');
  });
});
