import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { BodyMapMarker, Page1PersistedRecord, Page1RecoveryRecord, Page1RecordStatus, Page1State, PendingPage1Field } from './page1State';
import { clearPage1Draft, readPage1Draft, writePage1Draft } from './page1Storage';
import { getPage1, putPage1 } from './page1Api';
import { createPage1Template, normalizePage1State, page1FinalizeSchema, serializePage1State } from './page1State';
import { flattenFields, patchFields, pendingPayload } from './page1Changes';

export type Page1SyncState = 'loading' | 'ready' | 'saving' | 'saved-local' | 'saved-server' | 'finalized' | 'error';
export interface UsePage1WorkflowArgs {
  patientId: number;
  operationSceneId: number | null;
  token?: string | null;
}

function appendRecovery(record: Omit<Page1RecoveryRecord, 'recoveredAt'>): Page1RecoveryRecord[] {
  const key = `ambdoku:page1:recovery:patient:${record.patientId}`;
  const previous = JSON.parse(window.localStorage.getItem(key) ?? '[]') as Page1RecoveryRecord[];
  if (!Array.isArray(previous)) throw new Error('Ungültige Wiederherstellungsdaten');
  const records = [...previous, { ...record, recoveredAt: new Date().toISOString() }];
  window.localStorage.setItem(key, JSON.stringify(records));
  return records;
}

function isAccessDenied(error: unknown): boolean {
  const response = typeof error === 'object' && error !== null && 'response' in error
    ? error.response as { status?: number } : undefined;
  return response?.status === 401 || response?.status === 403 || response?.status === 404;
}

export function useAmbulanzprotokollPage1Workflow({ patientId, operationSceneId, token }: UsePage1WorkflowArgs) {
  const form = useForm<Page1State>({ defaultValues: createPage1Template(), mode: 'onChange' });
  const { getValues, reset, setValue, watch } = form;
  const [syncState, setSyncState] = useState<Page1SyncState>('loading');
  const [status, setStatus] = useState<Page1RecordStatus>('draft');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [source, setSource] = useState<'local' | 'server' | 'empty'>('empty');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [currentRecord, setCurrentRecord] = useState<Page1PersistedRecord | null>(null);
  const [recoveryRecords, setRecoveryRecords] = useState<Page1RecoveryRecord[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);
  const [watchedState, setWatchedState] = useState<Page1State>(createPage1Template);
  const pending = useRef<Record<string, PendingPage1Field>>({});
  const versions = useRef<Record<string, string> | undefined>(undefined);
  const finalizeAt = useRef<string | null>(null);
  const finalizeVersions = useRef<Record<string, string> | undefined>(undefined);
  const legacyDraft = useRef<Page1PersistedRecord['legacyDraft']>(undefined);
  const state = useRef(createPage1Template());
  const canonicalState = useRef(createPage1Template());
  const canonicalStatus = useRef<Page1RecordStatus>('draft');
  const statusRef = useRef<Page1RecordStatus>('draft');
  const hydrated = useRef(false);
  const authorized = useRef(false);
  const generation = useRef(0);
  const applying = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);

  const replaceState = useCallback((next: Page1State) => {
    applying.current = true;
    state.current = structuredClone(next);
    reset(next);
    setWatchedState(next);
    applying.current = false;
  }, [reset]);

  const denyAccess = useCallback(() => {
    hydrated.current = false;
    authorized.current = false;
    pending.current = {};
    finalizeAt.current = null;
    finalizeVersions.current = undefined;
    versions.current = undefined;
    replaceState(createPage1Template());
    setCurrentRecord(null);
    setRecoveryRecords([]);
    setAccessDenied(true);
    setErrorMessage('Kein Zugriff auf dieses Protokoll.');
    setSyncState('error');
  }, [replaceState]);

  const persistLocal = useCallback(() => {
    const changedAt = Object.values(pending.current).map(p => p.changedAt).sort().at(-1) ?? finalizeAt.current ?? new Date().toISOString();
    const record: Page1PersistedRecord = {
      patientId, operationSceneId, formState: state.current,
      status: statusRef.current, updatedAt: changedAt, finalizedAt: finalizeAt.current,
      fieldVersions: versions.current, pendingFields: pending.current, pendingFinalizeAt: finalizeAt.current, pendingFinalizeVersions: finalizeVersions.current, legacyDraft: legacyDraft.current,
    };
    writePage1Draft(record);
    setCurrentRecord(record);
    setLastSavedAt(changedAt);
    setSource('local');
  }, [operationSceneId, patientId]);

  const flush = useCallback(async (): Promise<void> => {
    // Serialize requests; edits made during a request remain in the next batch.
    const currentGeneration = generation.current;
    while (inFlight.current) await inFlight.current;
    if (currentGeneration !== generation.current) return;
    if (!hydrated.current || (!Object.keys(pending.current).length && !finalizeAt.current && !legacyDraft.current)) return;
    if (!token) { setSyncState('saved-local'); return; }
    const send = async () => {
      const saveRecovery = (record: Omit<Page1RecoveryRecord, 'recoveredAt'>) => {
        const records = appendRecovery(record);
        if (authorized.current) setRecoveryRecords(records);
      };
      if (!versions.current) {
        try {
          const { data: server } = await getPage1(patientId, token);
          if (currentGeneration !== generation.current) return;
          authorized.current = true;
          if (server?.fieldVersions) {
            versions.current = server.fieldVersions;
            canonicalState.current = normalizePage1State(server.formState);
            canonicalStatus.current = server.status;
          }
        } catch (error) {
          if (currentGeneration !== generation.current) return;
          if (isAccessDenied(error)) { denyAccess(); return; }
        }
        if (currentGeneration !== generation.current) return;
        if (!versions.current) {
          setSyncState('saved-local');
          setErrorMessage('Server unterstützt die sichere Synchronisierung noch nicht. Änderungen bleiben lokal gespeichert.');
          return;
        }
      }
      if (legacyDraft.current || (finalizeAt.current && !finalizeVersions.current) || Object.values(pending.current).some(entry => entry.baseVersion === undefined)) {
        try {
          saveRecovery({
            patientId, operationSceneId, submittedState: legacyDraft.current?.formState ?? structuredClone(state.current),
            submittedFields: structuredClone(pending.current), pendingFields: structuredClone(pending.current),
            requestedFinalizeAt: finalizeAt.current ?? legacyDraft.current?.finalizedAt ?? null, rejectedChanges: [],
          });
        } catch {
          setSyncState('saved-local');
          setErrorMessage('Wiederherstellung konnte nicht gesichert werden. Lokale Angaben bleiben erhalten.');
          return;
        }
        legacyDraft.current = undefined;
        pending.current = Object.fromEntries(Object.entries(pending.current).filter(([, entry]) => entry.baseVersion !== undefined));
        finalizeAt.current = null;
        finalizeVersions.current = undefined;
        statusRef.current = canonicalStatus.current;
        setStatus(canonicalStatus.current);
        if (canonicalStatus.current === 'finalized') pending.current = {};
        replaceState(patchFields(canonicalState.current, pending.current));
        persistLocal();
        setErrorMessage('Ältere lokale Angaben wurden zur Wiederherstellung gesichert. Bitte mit dem Serverstand vergleichen.');
        if (!Object.keys(pending.current).length) return;
      }
      const batch = { ...pending.current };
      const requestedFinalizeAt = finalizeAt.current;
      const payload = pendingPayload(batch, requestedFinalizeAt, requestedFinalizeAt ? finalizeVersions.current! : versions.current);
      const submittedState = structuredClone(state.current);
      // Recovery is separate from the active draft and is never automatically resubmitted.
      const preserveRecovery = (rejectedChanges: unknown[]) => {
        // Write before clearing any pending values; a storage failure must retain the draft.
        saveRecovery({
          patientId, operationSceneId, submittedState,
          submittedFields: batch, pendingFields: structuredClone(pending.current),
          requestedFinalizeAt: finalizeAt.current ?? requestedFinalizeAt, rejectedChanges,
        });
      };
      setSyncState('saving');
      try {
        const { data } = await putPage1(patientId, payload, token);
        if (currentGeneration !== generation.current) return;
        authorized.current = true;
        if (!data?.fieldVersions) throw new Error('Server unterstützt keine sicheren Feldversionen');
        const rejectedFields = new Set((data.rejectedChanges ?? []).map(change => change.field));
        for (const [path, entry] of Object.entries(batch)) {
          if (finalizeVersions.current && finalizeVersions.current[`form.${path}`] === entry.baseVersion && !rejectedFields.has(`form.${path}`)) {
            finalizeVersions.current = { ...finalizeVersions.current, [`form.${path}`]: data.fieldVersions[`form.${path}`] };
          }
          const later = pending.current[path];
          if (later && later !== entry && !rejectedFields.has(`form.${path}`) && later.baseVersion === entry.baseVersion) {
            pending.current[path] = { ...later, baseVersion: data.fieldVersions[`form.${path}`] };
          }
        }
        versions.current = data.fieldVersions;
        const hasRejectedChanges = Boolean(data?.rejectedChanges?.length);
        if (hasRejectedChanges || (data?.status === 'finalized' && Object.keys(pending.current).some(path => pending.current[path] !== batch[path]))) {
          preserveRecovery(data?.rejectedChanges ?? []);
        }
        for (const [path, entry] of Object.entries(batch)) {
          if (pending.current[path] === entry) delete pending.current[path];
        }
        // A conflict also cancels finalization queued while this request was in flight.
        if (hasRejectedChanges || finalizeAt.current === requestedFinalizeAt) { finalizeAt.current = null; finalizeVersions.current = undefined; }
        const nextStatus = data?.status ?? payload.status;
        statusRef.current = finalizeAt.current ? 'finalized' : nextStatus;
        setStatus(statusRef.current);
        // The server returns the canonical merged state, including winning remote values.
        const canonical = normalizePage1State(data?.formState ?? state.current);
        canonicalState.current = canonical;
        canonicalStatus.current = nextStatus;
        replaceState(nextStatus === 'finalized' ? canonical : patchFields(canonical, pending.current));
        if (hasRejectedChanges) setErrorMessage('Einige Änderungen wurden verworfen und separat zur Wiederherstellung gesichert. Bitte den gültigen Stand prüfen.');
        else setErrorMessage(null);
        if (nextStatus === 'finalized') {
          pending.current = {};
          clearPage1Draft(patientId);
          setCurrentRecord(data ? { ...data, operationSceneId } : null);
        } else persistLocal();
        setLastSavedAt(data?.updatedAt ?? null);
        setSource('server');
        setSyncState(nextStatus === 'finalized' ? 'finalized' : 'saved-server');
      } catch (error) {
        if (currentGeneration !== generation.current) return;
        if (isAccessDenied(error)) { denyAccess(); return; }
        // A finalized server record is immutable; do not keep retrying its rejected edits.
        const response = typeof error === 'object' && error !== null && 'response' in error
          ? error.response as { status?: number; data?: { rejectedChanges?: unknown[] } } : undefined;
        const hasRejectedChanges = Boolean(response?.data?.rejectedChanges?.length);
        if (hasRejectedChanges || response?.status === 409) {
          try {
            preserveRecovery(response?.data?.rejectedChanges ?? []);
          } catch {
            setSyncState('saved-local');
            setErrorMessage('Wiederherstellung konnte nicht gesichert werden. Lokale Angaben bleiben erhalten.');
            return;
          }
          // Rejected submissions are retained for manual recovery, never retried automatically.
          for (const [path, entry] of Object.entries(batch)) {
            if (pending.current[path] === entry) delete pending.current[path];
          }
          finalizeAt.current = null;
          statusRef.current = 'draft';
          setStatus('draft');
          try {
            const { data } = await getPage1(patientId, token);
            if (currentGeneration !== generation.current) return;
            if (data) {
              if (data.fieldVersions) versions.current = data.fieldVersions;
              canonicalState.current = normalizePage1State(data.formState);
              canonicalStatus.current = data.status;
              if (data.status === 'finalized' && Object.keys(pending.current).length) {
                preserveRecovery(response?.data?.rejectedChanges ?? []);
              }
              if (data.status === 'finalized') pending.current = {};
              statusRef.current = data.status;
              setStatus(data.status);
              replaceState(data.status === 'finalized'
                ? normalizePage1State(data.formState)
                : patchFields(normalizePage1State(data.formState), pending.current));
              if (data.status === 'finalized') {
                clearPage1Draft(patientId);
                setCurrentRecord({ ...data, operationSceneId });
                setSource('server');
                setSyncState('finalized');
                setErrorMessage('Protokoll ist bereits finalisiert. Lokale Angaben sind separat zur Wiederherstellung gesichert.');
                return;
              }
            }
          } catch (error) {
            if (currentGeneration !== generation.current) return;
            if (isAccessDenied(error)) { denyAccess(); return; }
          }
          if (currentGeneration !== generation.current) return;
        }
        persistLocal();
        setSyncState('saved-local');
        setErrorMessage(hasRejectedChanges
          ? 'Änderungen wurden verworfen und separat zur Wiederherstellung gesichert.'
          : error instanceof Error ? error.message : 'Lokal gespeichert; Server-Sync ausstehend');
      }
    };
    inFlight.current = send();
    try { await inFlight.current; } finally { inFlight.current = null; }
  }, [denyAccess, operationSceneId, patientId, persistLocal, replaceState, token]);

  useEffect(() => {
    let cancelled = false;
    const currentGeneration = ++generation.current;
    hydrated.current = false;
    authorized.current = false;
    pending.current = {};
    finalizeAt.current = null;
    finalizeVersions.current = undefined;
    legacyDraft.current = undefined;
    versions.current = undefined;
    async function hydrate() {
      setSyncState('loading');
      setRecoveryRecords([]);
      setAccessDenied(false);
      const local = readPage1Draft(patientId);
      try {
        const { data: server } = await getPage1(patientId, token ?? undefined);
        if (cancelled) return;
        authorized.current = true;
        try {
          const records = JSON.parse(window.localStorage.getItem(`ambdoku:page1:recovery:patient:${patientId}`) ?? '[]');
          if (!Array.isArray(records)) throw new Error('Ungültige Wiederherstellungsdaten');
          setRecoveryRecords(records);
        } catch { setErrorMessage('Gesicherte Änderungen konnten nicht gelesen werden.'); }
        const base = normalizePage1State(server?.formState ?? createPage1Template());
        canonicalState.current = base;
        canonicalStatus.current = server?.status ?? 'draft';
        pending.current = local?.pendingFields ?? {};
        finalizeAt.current = local?.pendingFinalizeAt ?? null;
        finalizeVersions.current = local?.pendingFinalizeVersions;
        legacyDraft.current = local?.legacyDraft;
        versions.current = server?.fieldVersions;
        if (local && !local.pendingFields && local.updatedAt && JSON.stringify(normalizePage1State(local.formState)) !== JSON.stringify(base)) {
          legacyDraft.current = { formState: local.formState, updatedAt: local.updatedAt, status: local.status, finalizedAt: local.finalizedAt };
        }
        const hasLocal = Object.keys(pending.current).length > 0 || !!finalizeAt.current;
        statusRef.current = server?.status === 'finalized' ? 'finalized' : finalizeAt.current ? 'finalized' : 'draft';
        setStatus(statusRef.current);
        // Pending edits must reach the API for audit even if another device finalized meanwhile.
        replaceState(server?.status === 'finalized' ? base : patchFields(base, pending.current));
        setCurrentRecord(hasLocal ? local : server ? { ...server, operationSceneId } : null);
        setLastSavedAt(hasLocal ? local?.updatedAt ?? null : server?.updatedAt ?? null);
        setSource(hasLocal ? 'local' : server ? 'server' : 'empty');
        setSyncState('ready');
      } catch (error) {
        if (cancelled) return;
        if (isAccessDenied(error)) { denyAccess(); return; }
        pending.current = local?.pendingFields ?? {};
        versions.current = local?.pendingFields ? local.fieldVersions : undefined;
        finalizeAt.current = local?.pendingFinalizeAt ?? null;
        finalizeVersions.current = local?.pendingFinalizeVersions;
        legacyDraft.current = local?.legacyDraft ?? (local && !local.pendingFields && local.updatedAt
          ? { formState: local.formState, updatedAt: local.updatedAt, status: local.status, finalizedAt: local.finalizedAt }
          : undefined);
        replaceState(normalizePage1State(local?.formState ?? createPage1Template()));
        statusRef.current = local?.status ?? 'draft';
        setStatus(statusRef.current);
        setCurrentRecord(local);
        setSource(local ? 'local' : 'empty');
        setErrorMessage(error instanceof Error ? error.message : 'Fehler beim Laden');
        setSyncState('error');
      }
      hydrated.current = true;
    }
    void hydrate();
    return () => { cancelled = true; generation.current = currentGeneration + 1; hydrated.current = false; if (timer.current) clearTimeout(timer.current); };
  }, [denyAccess, operationSceneId, patientId, replaceState, token]);

  useEffect(() => {
    const subscription = watch((value) => {
      if (!hydrated.current || applying.current || statusRef.current === 'finalized') return;
      // react-hook-form may mutate nested objects; compare against an independent snapshot.
      const next = structuredClone(normalizePage1State(value as Page1State));
      const before = flattenFields(state.current);
      const changedAt = new Date().toISOString();
      for (const [path, entry] of Object.entries(flattenFields(next))) {
        if (JSON.stringify(entry) !== JSON.stringify(before[path])) pending.current[path] = { value: entry, changedAt, baseVersion: pending.current[path]?.baseVersion ?? versions.current?.[`form.${path}`] };
      }
      state.current = next;
      setWatchedState(next);
      persistLocal();
    });
    return () => subscription.unsubscribe();
  }, [persistLocal, watch]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (hydrated.current && (Object.keys(pending.current).length || finalizeAt.current || legacyDraft.current)) timer.current = setTimeout(() => void flush(), 800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [flush, watchedState]);

  useEffect(() => {
    const online = () => void flush();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [flush]);

  const finalize = async () => {
    if (!hydrated.current) return;
    if (statusRef.current === 'finalized' && !finalizeAt.current) return;
    const validState = normalizePage1State(getValues());
    const validation = page1FinalizeSchema.safeParse(validState);
    setValidationWarnings(validation.success ? [] : validation.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`));
    if (!finalizeAt.current) {
      finalizeAt.current = new Date().toISOString();
      finalizeVersions.current = versions.current ? { ...versions.current } : undefined;
    }
    statusRef.current = 'finalized';
    setStatus('finalized');
    persistLocal();
    await flush();
  };

  const setBodyMap = useCallback((value: BodyMapMarker[]) => {
    setValue('assessment_secondary.bodymap', value, { shouldDirty: true, shouldTouch: true });
  }, [setValue]);
  const setSignature = useCallback((value: string | null) => {
    setValue('signatures.entlass_san_na', value, { shouldDirty: true, shouldTouch: true });
  }, [setValue]);
  const exportJson = useMemo(() => serializePage1State(watchedState), [watchedState]);
  return { form, finalize, exportJson, recoveryRecords, accessDenied, syncState, status, source, lastSavedAt, errorMessage, validationWarnings, currentRecord, setBodyMap, setSignature };
}
