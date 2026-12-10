import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAmbulanzprotokollPage1Workflow } from './page1Workflow';
import type { Page1PersistedRecord } from './page1State';
import { createPage1Template } from './page1State';
import { flattenFields } from './page1Changes';
const initialVersions = Object.fromEntries(['status', ...Object.keys(flattenFields(createPage1Template()))].map(path => [`form.${path}`, '0']));

const getPage1Mock = vi.fn();
const putPage1Mock = vi.fn();

vi.mock('./page1Api', () => ({
  getPage1: (...args: unknown[]) => getPage1Mock(...args),
  putPage1: (...args: unknown[]) => putPage1Mock(...args),
}));

function buildRecord(overrides: Partial<Page1PersistedRecord>): Page1PersistedRecord {
  return {
    patientId: 7,
    fieldVersions: initialVersions,
    operationSceneId: 11,
    status: 'draft',
    updatedAt: '2026-01-01T10:00:00.000Z',
    finalizedAt: null,
    formState: {
      incident: {
        ambulanzort: '',
        datum: null,
        uhrzeit_beginn: null,
        dnr_san_1: '',
        dnr_san_2: '',
        dnr_san_3: '',
        dnr_na: '',
        pls_nummer: '',
        funkrufname: '',
      },
      patient: {
        familienname: '',
        vorname: '',
        geschlecht: null,
        vers_nr: '',
        geburtsdatum: null,
        adresse: '',
        staat: '',
        telefon: '',
        arbeitgeber: '',
        versicherungstraeger: '',
        familienstand: '',
      },
      assessment_primary: {
        naca: [],
        atemweg: [],
        atmung: [],
        kreislauf: [],
        bewusstsein: [],
        angen_notfallzeit: { zeit: null, gt24h: false, unbekannt: false },
      },
      assessment_secondary: {
        anamnese_text: '',
        bodymap: [],
      },
      medications_administered: [],
      vitals: {
        pupillen: { R: [], L: [] },
        schmerz: null,
        schmerz_nicht_beurteilbar: false,
        gcs_augenoeffnen: null,
        gcs_verbale_reaktion: null,
        gcs_motorische_reaktion: null,
        gcs_summe: null,
        keine: false,
        rr: '',
        puls: '',
        puls_rhythmus: [],
        af: '',
        temp: '',
        bz: '',
        etco2: '',
        spo2: '',
        o2_l_min: '',
        o2_beatmung_l_min: '',
      },
      measures: {
        herz_kreislauf: { massnahmen: [], dnr: '', anzahl: '', letzte_joule: '', freq: '', mv: '' },
        atmung: { massnahmen: [], dnr: '', af: '', amv: '', peep: '' },
        weitere_massnahmen: { massnahmen: [], abbinden_zeit: null, lagerung_art: '' },
      },
      history: {
        allergien: '',
        medikamente: '',
        patientengeschichte_vorerkrankungen: '',
        letzte_orale_aufnahme: '',
        ereignisse_zuvor: '',
        risikofaktoren: '',
      },
      disposition: {
        abschlussart: [],
        klinischer_zustand: [],
        uhrzeit_ende: null,
        org: '',
        typ: '',
        kennung: '',
        angehoerige_in_kenntnis: [],
        kontaktdaten: '',
      },
      signatures: { entlass_san_na: null },
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
  getPage1Mock.mockReset();
  putPage1Mock.mockReset();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

it('restores the newer local draft and autosaves updates', async () => {
  const localRecord = buildRecord({
    updatedAt: '2026-01-02T10:00:00.000Z',
    pendingFields: { 'incident.ambulanzort': { value: 'Lokal', changedAt: '2026-01-02T10:00:00.000Z', baseVersion: '0' } },
    formState: { ...buildRecord({}).formState, incident: { ...buildRecord({}).formState.incident, ambulanzort: 'Lokal' } },
  });
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(localRecord));
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: '2026-01-01T10:00:00.000Z' }) });
  putPage1Mock.mockResolvedValue({
    data: buildRecord({
      updatedAt: '2026-01-03T10:00:00.000Z',
      formState: {
        ...buildRecord({}).formState,
        incident: { ...buildRecord({}).formState.incident, ambulanzort: 'Neu' },
      },
    }),
  });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(result.current.form.getValues().incident.ambulanzort).toBe('Lokal');
  expect(result.current.source).toBe('local');

  vi.useFakeTimers();
  act(() => {
    result.current.form.setValue('incident.ambulanzort', 'Neu');
  });
  act(() => {
    vi.advanceTimersByTime(900);
  });

  await act(async () => {
    await Promise.resolve();
  });
  expect(putPage1Mock).toHaveBeenCalled();
  expect(putPage1Mock.mock.calls[0][1]).toEqual(
    expect.objectContaining({
      status: 'draft',
      formState: expect.objectContaining({
        incident: expect.objectContaining({
          ambulanzort: 'Neu',
        }),
      }),
    })
  );
  expect(putPage1Mock.mock.calls[0][1]).not.toHaveProperty('updatedAt');
  expect(putPage1Mock.mock.calls[0][1]).not.toHaveProperty('finalizedAt');
  expect(window.localStorage.getItem('ambdoku:page1:patient:7')).toContain('"Neu"');
});

it('hydrates the default server record when updatedAt is null', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: null }) });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(result.current.source).toBe('server');
  expect(result.current.lastSavedAt).toBeNull();
  expect(result.current.form.getValues().incident.ambulanzort).toBe('');
});

it('finalizes and clears the local draft', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: null }) });
  putPage1Mock.mockResolvedValue({
    data: buildRecord({
      status: 'finalized',
      finalizedAt: '2026-01-02T12:00:00.000Z',
      updatedAt: '2026-01-02T12:00:00.000Z',
    }),
  });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  await act(async () => {
    await result.current.finalize();
  });

  expect(putPage1Mock).toHaveBeenCalledWith(
    7,
    expect.objectContaining({ status: 'finalized' }),
    'token'
  );
  expect(putPage1Mock.mock.calls[0][1]).not.toHaveProperty('updatedAt');
  expect(putPage1Mock.mock.calls[0][1]).not.toHaveProperty('finalizedAt');
  expect(window.localStorage.getItem('ambdoku:page1:patient:7')).toBeNull();
  expect(result.current.exportJson).toContain('"incident"');
});

it('shows validation warnings without blocking finalization', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: null }) });
  putPage1Mock.mockResolvedValue({
    data: buildRecord({ status: 'finalized', finalizedAt: '2026-01-02T12:00:00.000Z' }),
  });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  act(() => {
    result.current.form.setValue('medications_administered', [
      { medikament: 'A', dosis: '1', art: 'iv', uhrzeit: '25:99' },
    ]);
  });
  await act(async () => {
    await result.current.finalize();
  });

  expect(result.current.status).toBe('finalized');
  expect(result.current.validationWarnings).toEqual([
    'medications_administered.0.uhrzeit: Expected HH:mm or null',
  ]);
});

it('autosaves a programmatically captured signature', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: null }) });
  putPage1Mock.mockResolvedValue({ data: buildRecord({}) });
  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  vi.useFakeTimers();
  act(() => {
    result.current.setSignature('data:image/png;base64,c2lnbmF0dXJl');
  });
  act(() => {
    vi.advanceTimersByTime(900);
  });
  await act(async () => {
    await Promise.resolve();
  });

  expect(putPage1Mock.mock.calls[0][1].formState.signatures.entlass_san_na)
    .toBe('data:image/png;base64,c2lnbmF0dXJl');
});

it('keeps a locally finalized draft when server finalize fails and retries on reconnect', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({ updatedAt: null }) });
  putPage1Mock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
    data: buildRecord({
      status: 'finalized',
      finalizedAt: '2026-01-02T12:00:00.000Z',
      updatedAt: '2026-01-02T12:00:00.000Z',
    }),
  });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  await act(async () => {
    await result.current.finalize();
  });

  const locallySaved = JSON.parse(window.localStorage.getItem('ambdoku:page1:patient:7') ?? 'null');
  expect(locallySaved?.status).toBe('finalized');
  expect(result.current.status).toBe('finalized');
  expect(result.current.syncState).toBe('saved-local');

  await act(async () => {
    window.dispatchEvent(new Event('online'));
    await Promise.resolve();
  });

  expect(putPage1Mock).toHaveBeenCalledTimes(2);
  expect(putPage1Mock.mock.calls[1][1]).toEqual(
    expect.objectContaining({ status: 'finalized' })
  );
  expect(putPage1Mock.mock.calls[1][1]).not.toHaveProperty('updatedAt');
  expect(putPage1Mock.mock.calls[1][1]).not.toHaveProperty('finalizedAt');
});

it('normalizes medication rows from hydrated data to the canonical 8-row shape', async () => {
  getPage1Mock.mockResolvedValue({
    data: buildRecord({
      formState: {
        ...buildRecord({}).formState,
        medications_administered: [
          { medikament: 'A', dosis: '1', art: 'iv', uhrzeit: '08:00', extra: 'x' } as never,
          { medikament: 'B', dosis: '2', art: 'po', uhrzeit: '' } as never,
          ...Array.from({ length: 8 }, (_, index) => ({
            medikament: `X${index}`,
            dosis: `${index}`,
            art: 'x',
            uhrzeit: null,
          })),
        ],
      },
    }),
  });
  putPage1Mock.mockResolvedValue({ data: buildRecord({}) });

  const { result } = renderHook(() =>
    useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' })
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  const meds = result.current.form.getValues().medications_administered;
  expect(meds).toHaveLength(8);
  expect(meds[0]).toEqual({ medikament: 'A', dosis: '1', art: 'iv', uhrzeit: '08:00' });
  expect(meds[1]).toEqual({ medikament: 'B', dosis: '2', art: 'po', uhrzeit: null });
});

it('preserves an older-format offline draft and later edits when reconnecting', async () => {
  const old = buildRecord({
    updatedAt: '2026-01-02T10:00:00.000Z',
    formState: { ...buildRecord({}).formState, patient: { ...buildRecord({}).formState.patient, vorname: 'Anna' } },
  });
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(old));
  getPage1Mock.mockRejectedValueOnce(new Error('offline'));
  const server = buildRecord({ updatedAt: '2026-01-01T10:00:00.000Z' });
  getPage1Mock.mockResolvedValue({ data: server });
  putPage1Mock.mockImplementation(async (_id, payload) => ({
    data: buildRecord({ formState: { ...server.formState, patient: { ...server.formState.patient, ...payload.formState.patient } } }),
  }));
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => result.current.form.setValue('patient.familienname', 'Muster'));
  await act(async () => { window.dispatchEvent(new Event('online')); await new Promise(resolve => setTimeout(resolve, 30)); });
  expect(putPage1Mock).not.toHaveBeenCalled();
  expect(result.current.recoveryRecords[0].submittedState.patient.vorname).toBe('Anna');
  expect(result.current.recoveryRecords[0].pendingFields['patient.familienname'].value).toBe('Muster');
});

it('keeps rejected submitted values separately from canonical values across remounts', async () => {
  const canonical = buildRecord({});
  canonical.formState.patient.vorname = 'Server';
  getPage1Mock.mockResolvedValue({ data: canonical });
  putPage1Mock.mockResolvedValue({ data: {
    ...canonical,
    rejectedChanges: [{ fieldId: 1, field: 'form.patient.vorname', reason: 'stale', currentValue: 'Server', currentChangedAt: null }],
  } });
  const args = { patientId: 7, operationSceneId: 11, token: 'token' };
  const first = renderHook(() => useAmbulanzprotokollPage1Workflow(args));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => first.result.current.form.setValue('patient.vorname', 'Local rejected'));
  await act(async () => { await first.result.current.finalize(); });
  expect(first.result.current.form.getValues('patient.vorname')).toBe('Server');
  expect(first.result.current.recoveryRecords[0].submittedState.patient.vorname).toBe('Local rejected');
  expect(first.result.current.recoveryRecords[0].submittedFields['patient.vorname'].value).toBe('Local rejected');
  first.unmount();
  const second = renderHook(() => useAmbulanzprotokollPage1Workflow(args));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(second.result.current.recoveryRecords).toHaveLength(1);
  expect(second.result.current.form.getValues('patient.vorname')).toBe('Server');
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(putPage1Mock).toHaveBeenCalledTimes(1);
});

it('preserves submitted and later edits when a finalized conflict removes the active draft', async () => {
  const canonical = buildRecord({ status: 'finalized' });
  canonical.formState.patient.vorname = 'Canonical';
  getPage1Mock.mockResolvedValueOnce({ data: buildRecord({}) }).mockResolvedValue({ data: canonical });
  let rejectRequest!: (error: unknown) => void;
  putPage1Mock.mockImplementation(() => new Promise((_resolve, reject) => { rejectRequest = reject; }));
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  vi.useFakeTimers();
  act(() => result.current.form.setValue('patient.vorname', 'Submitted'));
  act(() => vi.advanceTimersByTime(900));
  act(() => result.current.form.setValue('patient.vorname', 'Later edit'));
  await act(async () => {
    rejectRequest({ response: { status: 409 } });
    await Promise.resolve(); await Promise.resolve();
  });
  expect(result.current.status).toBe('finalized');
  expect(result.current.form.getValues('patient.vorname')).toBe('Canonical');
  expect(window.localStorage.getItem('ambdoku:page1:patient:7')).toBeNull();
  const recovery = JSON.parse(window.localStorage.getItem('ambdoku:page1:recovery:patient:7')!);
  expect(recovery[0].submittedState.patient.vorname).toBe('Submitted');
  expect(recovery[0].pendingFields['patient.vorname'].value).toBe('Later edit');
  await act(async () => { vi.advanceTimersByTime(2000); window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(putPage1Mock).toHaveBeenCalledTimes(1);
});

it('does not retry a rejected batch when the canonical reload fails', async () => {
  getPage1Mock.mockResolvedValueOnce({ data: buildRecord({}) }).mockRejectedValue(new Error('offline'));
  putPage1Mock.mockRejectedValue({ response: { status: 409, data: { rejectedChanges: [{ field: 'form.patient.vorname' }] } } });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => result.current.form.setValue('patient.vorname', 'Recover me'));
  await act(async () => { await result.current.finalize(); });
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(putPage1Mock).toHaveBeenCalledTimes(1);
  expect(result.current.recoveryRecords[0].submittedState.patient.vorname).toBe('Recover me');
});

it('archives a legacy draft that is older than the server without applying it', async () => {
  const local = buildRecord({ updatedAt: '2025-01-01T10:00:00.000Z' });
  local.formState.patient.vorname = 'Legacy local';
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(local));
  getPage1Mock.mockResolvedValue({ data: buildRecord({}) });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(result.current.form.getValues('patient.vorname')).toBe('');
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(result.current.recoveryRecords[0].submittedState.patient.vorname).toBe('Legacy local');
  expect(putPage1Mock).not.toHaveBeenCalled();
});

it('sends the version observed before the edit even with a skewed device clock', async () => {
  const server = buildRecord({ fieldVersions: { ...initialVersions, 'form.patient.vorname': '41' } });
  getPage1Mock.mockResolvedValue({ data: server });
  putPage1Mock.mockResolvedValue({ data: server });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2001-01-01T00:00:00Z'));
  act(() => result.current.form.setValue('patient.vorname', 'Offline edit'));
  await act(async () => { vi.advanceTimersByTime(900); await Promise.resolve(); });
  expect(putPage1Mock.mock.calls[0][1].baseFieldVersions['form.patient.vorname']).toBe('41');
  expect(putPage1Mock.mock.calls[0][1]).not.toHaveProperty('changedAt');
});

it('rebases a later edit on its own acknowledged in-flight write', async () => {
  const firstVersion = { ...initialVersions, 'form.patient.vorname': '1' };
  getPage1Mock.mockResolvedValue({ data: buildRecord({ fieldVersions: firstVersion }) });
  let finish!: (value: unknown) => void;
  putPage1Mock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValue({ data: buildRecord({ fieldVersions: { ...firstVersion, 'form.patient.vorname': '3' } }) });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  vi.useFakeTimers();
  act(() => result.current.form.setValue('patient.vorname', 'First'));
  act(() => vi.advanceTimersByTime(900));
  act(() => result.current.form.setValue('patient.vorname', 'Second'));
  await act(async () => { finish({ data: buildRecord({ fieldVersions: { ...firstVersion, 'form.patient.vorname': '2' } }) }); await Promise.resolve(); });
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(putPage1Mock.mock.calls[1][1].formState.patient.vorname).toBe('Second');
  expect(putPage1Mock.mock.calls[1][1].baseFieldVersions['form.patient.vorname']).toBe('2');
});

it('keeps the reviewed finalization versions when reconnecting after another device edits', async () => {
  const oldVersions = { ...initialVersions, 'form.patient.vorname': '1' };
  const remoteVersions = { ...oldVersions, 'form.patient.vorname': '2' };
  const draft = buildRecord({ fieldVersions: oldVersions, pendingFields: {}, pendingFinalizeAt: '2026-01-01T10:00:00Z', pendingFinalizeVersions: oldVersions, status: 'finalized' });
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(draft));
  getPage1Mock.mockResolvedValue({ data: buildRecord({ fieldVersions: remoteVersions }) });
  putPage1Mock.mockResolvedValue({ data: buildRecord({ fieldVersions: remoteVersions }) });
  renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(putPage1Mock.mock.calls[0][1].baseFieldVersions['form.patient.vorname']).toBe('1');
});

it('keeps a finalized server protocol locked when archiving a legacy draft', async () => {
  const local = buildRecord({ updatedAt: '2028-01-01T10:00:00Z' });
  local.formState.patient.vorname = 'Legacy';
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(local));
  getPage1Mock.mockResolvedValue({ data: buildRecord({ status: 'finalized', finalizedAt: '2026-01-01T10:00:00Z' }) });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(result.current.status).toBe('finalized');
  expect(result.current.recoveryRecords[0].submittedState.patient.vorname).toBe('Legacy');
  expect(putPage1Mock).not.toHaveBeenCalled();
});

it('does not send another patient’s edits after a failed stale refetch', async () => {
  let rejectOldRefetch!: (error: Error) => void;
  getPage1Mock.mockRejectedValueOnce(new Error('offline'))
    .mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectOldRefetch = reject; }))
    .mockResolvedValue({ data: buildRecord({}) });
  const hook = renderHook(({ patientId }) => useAmbulanzprotokollPage1Workflow({ patientId, operationSceneId: 11, token: 'token' }), { initialProps: { patientId: 7 } });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => hook.result.current.form.setValue('patient.vorname', 'Patient A'));
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  hook.rerender({ patientId: 8 });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => hook.result.current.form.setValue('patient.vorname', 'Patient B'));
  await act(async () => { rejectOldRefetch(new Error('offline')); await Promise.resolve(); });
  expect(putPage1Mock.mock.calls.filter(call => call[0] === 7)).toHaveLength(0);
  expect(hook.result.current.form.getValues('patient.vorname')).toBe('Patient B');
});

it('does not expose local drafts or recovery records after access is denied', async () => {
  const local = buildRecord({ pendingFields: {} });
  local.formState.patient.vorname = 'Private';
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(local));
  window.localStorage.setItem('ambdoku:page1:recovery:patient:7', JSON.stringify([{ submittedState: local.formState }]));
  getPage1Mock.mockRejectedValue({ response: { status: 403 } });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'other-user' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(result.current.accessDenied).toBe(true);
  expect(result.current.recoveryRecords).toEqual([]);
  expect(result.current.form.getValues('patient.vorname')).toBe('');
  expect(window.localStorage.getItem('ambdoku:page1:patient:7')).not.toBeNull();
});

it('does not expose recovery history when archiving offline without patient authorization', async () => {
  const local = buildRecord({ pendingFields: { 'patient.vorname': { value: 'Local', changedAt: '2026-01-01T00:00:00Z' } } });
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(local));
  window.localStorage.setItem('ambdoku:page1:recovery:patient:7', JSON.stringify([{ patientId: 7, submittedState: local.formState }]));
  getPage1Mock.mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); });
  expect(result.current.recoveryRecords).toEqual([]);
  expect(JSON.parse(window.localStorage.getItem('ambdoku:page1:recovery:patient:7')!)).toHaveLength(2);
});

it('hides the form and recovery after patient access is revoked during a write', async () => {
  getPage1Mock.mockResolvedValue({ data: buildRecord({}) });
  putPage1Mock.mockRejectedValue({ response: { status: 403 } });
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  act(() => result.current.form.setValue('patient.vorname', 'Private'));
  await act(async () => { window.dispatchEvent(new Event('online')); await Promise.resolve(); await Promise.resolve(); });
  expect(result.current.accessDenied).toBe(true);
  expect(result.current.form.getValues('patient.vorname')).toBe('');
  expect(result.current.recoveryRecords).toEqual([]);
  expect(window.localStorage.getItem('ambdoku:page1:patient:7')).toContain('Private');
});

it('does not finalize or overwrite the draft before patient hydration completes', async () => {
  getPage1Mock.mockImplementation(() => new Promise(() => {}));
  const local = buildRecord({ pendingFields: { 'patient.vorname': { value: 'Preserved', changedAt: '2026-01-01T00:00:00Z', baseVersion: '0' } } });
  window.localStorage.setItem('ambdoku:page1:patient:7', JSON.stringify(local));
  const { result } = renderHook(() => useAmbulanzprotokollPage1Workflow({ patientId: 7, operationSceneId: 11, token: 'token' }));
  await act(async () => { await result.current.finalize(); });
  expect(putPage1Mock).not.toHaveBeenCalled();
  expect(JSON.parse(window.localStorage.getItem('ambdoku:page1:patient:7')!).pendingFields['patient.vorname'].value).toBe('Preserved');
});
