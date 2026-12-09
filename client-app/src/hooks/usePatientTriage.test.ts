import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePatientTriage } from './usePatientTriage';
import { useAuthStore } from '../stores/authStore';
import { TRIAGE_COLOR } from '../types/triageColor';

const updateTriageColorMock = vi.fn().mockResolvedValue(undefined);
const updateRespirationMock = vi.fn().mockResolvedValue(undefined);

vi.mock('../api/endpoints', () => ({
  updateTriageColor: (...args: unknown[]) => updateTriageColorMock(...args),
  updateRespiration: (...args: unknown[]) => updateRespirationMock(...args),
}));

describe('usePatientTriage', () => {
  beforeEach(() => {
    updateTriageColorMock.mockReset().mockResolvedValue({ data: { rejectedChanges: [] } });
    updateRespirationMock.mockReset().mockResolvedValue({ data: { rejectedChanges: [] } });
    useAuthStore.setState({ token: 'test-token', adminToken: null });
  });

  it('writes triage color immediately without geolocation data', async () => {
    const { result } = renderHook(() => usePatientTriage(24));

    await act(async () => {
      await result.current.setTriageColor(TRIAGE_COLOR.GRUEN, { respiration: true });
    });

    expect(updateTriageColorMock).toHaveBeenCalledWith(
      24,
      { triageColor: TRIAGE_COLOR.GRUEN, respiration: true },
      'test-token'
    );
  });

  it('writes respiration immediately without geolocation data', async () => {
    const { result } = renderHook(() => usePatientTriage(24));

    await act(async () => {
      await result.current.setRespiration(false);
    });

    expect(updateRespirationMock).toHaveBeenCalledWith(
      24,
      { respiration: false },
      'test-token'
    );
  });
  it('does not report success when the server rejects an update', async () => {
    updateTriageColorMock.mockResolvedValue({ data: { rejectedChanges: [{ field: 'patient.triagefarbe' }] } });
    const { result } = renderHook(() => usePatientTriage(24));
    let saved: boolean | undefined;
    await act(async () => { saved = await result.current.setTriageColor(TRIAGE_COLOR.GRUEN); });
    expect(saved).toBe(false);
    expect(result.current.error).toMatch(/Speichern fehlgeschlagen/);
  });

  it('does not report success when the request fails', async () => {
    updateRespirationMock.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => usePatientTriage(24));
    let saved: boolean | undefined;
    await act(async () => { saved = await result.current.setRespiration(true); });
    expect(saved).toBe(false);
    expect(result.current.error).toMatch(/Speichern fehlgeschlagen/);
  });

  it('prevents a second write while the first is pending', async () => {
    let finish!: (value: { data: { rejectedChanges: never[] } }) => void;
    updateTriageColorMock.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(() => usePatientTriage(24));
    let first!: Promise<boolean>;
    act(() => { first = result.current.setTriageColor(TRIAGE_COLOR.GRUEN); });
    expect(result.current.pending).toBe(true);
    let second: boolean | undefined;
    await act(async () => { second = await result.current.setTriageColor(TRIAGE_COLOR.SCHWARZ); });
    expect(second).toBe(false);
    expect(updateTriageColorMock).toHaveBeenCalledTimes(1);
    await act(async () => { finish({ data: { rejectedChanges: [] } }); await first; });
    expect(result.current.pending).toBe(false);
  });

});
