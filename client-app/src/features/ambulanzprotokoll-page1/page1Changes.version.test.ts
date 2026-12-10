import { describe, expect, it } from 'vitest';
import { pendingPayload } from './page1Changes';

describe('versioned protocol saves', () => {
  it('uses the original field version, not the device timestamp', () => {
    const payload = pendingPayload({ 'patient.vorname': { value: 'Test', changedAt: '2000-01-01T00:00:00Z', baseVersion: '21' } }, null, { 'form.patient.vorname': '31', 'form.status': '0' });
    expect(payload).toEqual({ status: 'draft', formState: { patient: { vorname: 'Test' } }, baseFieldVersions: { 'form.patient.vorname': '21' } });
  });
  it('includes the whole observed version set when finalizing', () => {
    const payload = pendingPayload({ 'patient.vorname': { value: 'Test', changedAt: '2000-01-01T00:00:00Z', baseVersion: '21' } }, 'local', { 'form.patient.vorname': '31', 'form.patient.familienname': '45', 'form.status': '0' });
    expect(payload.baseFieldVersions).toEqual({ 'form.patient.vorname': '21', 'form.patient.familienname': '45', 'form.status': '0' });
  });
  it('refuses to submit legacy edits whose base is unknown', () => {
    expect(() => pendingPayload({ 'patient.vorname': { value: 'Test', changedAt: '2000-01-01T00:00:00Z' } }, null, {})).toThrow();
  });
});
