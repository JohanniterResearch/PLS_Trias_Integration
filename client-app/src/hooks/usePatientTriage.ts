import { useRef, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { updateTriageColor, updateRespiration } from '../api/endpoints';
import type { TriageColor } from '../types/triageColor';

export function usePatientTriage(patientId: number | undefined) {
  const { token } = useAuthStore();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const save = async (request: () => Promise<{ data: { rejectedChanges?: unknown[] } }>) => {
    if (busy.current) return false;
    if (!patientId || !token) {
      setError('Speichern fehlgeschlagen. Patienten- oder Anmeldedaten fehlen.');
      return false;
    }
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const { data } = await request();
      if (data?.rejectedChanges?.length) throw new Error('Rejected patient update');
      return true;
    } catch (cause) {
      console.error('Patientenangaben konnten nicht gespeichert werden:', cause);
      setError('Speichern fehlgeschlagen. Bitte die Angaben prüfen und erneut versuchen.');
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const setTriageColor = (color: TriageColor, extra?: { respiration?: boolean; blutung?: boolean }) =>
    save(() => updateTriageColor(patientId!, { triageColor: color, ...extra }, token!));
  const setRespiration = (value: boolean) =>
    save(() => updateRespiration(patientId!, { respiration: value }, token!));

  return { setTriageColor, setRespiration, pending, error };
}
