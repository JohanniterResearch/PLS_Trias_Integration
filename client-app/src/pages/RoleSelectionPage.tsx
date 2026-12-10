import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiMapPin } from 'react-icons/fi';
import { useAuthStore } from '../stores/authStore';
import type { OperationScene } from '../types';
import { getAllCurrentOperationScenes, selectScene } from '../api/endpoints';
import EntryLayout from '../components/EntryLayout';

export default function RoleSelectionPage() {
  const [selectedRole, setSelectedRole] = useState('');
  const [selectedOperationScene, setSelectedOperationScene] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [existingOperationScenes, setExistingOperationScenes] = useState<OperationScene[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const { token, setToken } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    async function loadScenes() {
      try {
        if (!token) throw new Error('Keine gültige Anmeldung gefunden. Bitte melden Sie sich erneut an.');
        const { data } = await getAllCurrentOperationScenes(token);
        if (!cancelled) setExistingOperationScenes(data);
      } catch {
        if (!cancelled) setErrorMessage(token
          ? 'Die Einsatzorte konnten nicht geladen werden. Bitte versuchen Sie es erneut.'
          : 'Keine gültige Anmeldung gefunden. Bitte melden Sie sich erneut an.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadScenes();
    return () => { cancelled = true; };
  }, [token, loadAttempt]);

  const reloadScenes = () => {
    setLoading(true);
    setErrorMessage('');
    setLoadAttempt((value) => value + 1);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const operationSceneId = Number(selectedOperationScene);
    if (!operationSceneId || !['Triage', 'Leitstelle'].includes(selectedRole) || submitting) return;
    if (!token) {
      setErrorMessage('Keine gültige Anmeldung gefunden. Bitte melden Sie sich erneut an.');
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    try {
      // Keep the server-issued scene claim before entering patient workflows.
      const { data } = await selectScene(operationSceneId, token);
      setToken(data.token);
      navigate(selectedRole === 'Triage' ? '/ScanPatient' : '/SituationRoomTable', {
        state: { operationSceneId, operationSceneName: existingOperationScenes.find((scene) => scene.idoperationScene === operationSceneId)?.name },
      });
    } catch {
      setErrorMessage('Der Einsatz konnte nicht geöffnet werden. Bitte versuchen Sie es erneut.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <EntryLayout eyebrow="Ihr Einsatz" title="Einsatz starten"
      description="Wählen Sie Ihren Einsatzort und die Funktion, in der Sie arbeiten."
      navigation={{ to: '/AdminLandingPage', label: 'Zur Admin-Anmeldung', back: true }}>
      <section className="entry-card" aria-label="Einsatz auswählen" aria-busy={loading || submitting}>
        {loading ? <p role="status">Einsatzorte werden geladen …</p> : (
          <>
            {errorMessage && <p className="msg-error" role="alert">{errorMessage}</p>}
            {existingOperationScenes.length === 0 ? (
              <>
                {!errorMessage && <div className="entry-notice entry-notice--neutral" role="status">
                  <strong>Kein aktueller Einsatzort verfügbar</strong>
                  <p>Bitte wenden Sie sich an die Einsatzleitung. Sobald ein aktueller Einsatzort angelegt wurde, können Sie die Liste erneut laden.</p>
                </div>}
                <button type="button" className="entry-button" onClick={reloadScenes}>Erneut laden</button>
                <Link to="/AdminLandingPage" className="entry-button">Zur Admin-Anmeldung</Link>
              </>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="entry-field">
                  <label htmlFor="operation-scene">Einsatzort</label>
                  <select id="operation-scene" value={selectedOperationScene} onChange={(event) => setSelectedOperationScene(event.target.value)} required disabled={submitting}>
                    <option value="">Einsatzort auswählen</option>
                    {existingOperationScenes.map((scene) => <option key={scene.idoperationScene} value={scene.idoperationScene}>{scene.name}</option>)}
                  </select>
                </div>
                <div className="entry-field">
                  <label htmlFor="operation-role">Funktion</label>
                  <select id="operation-role" value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)} required disabled={submitting} aria-describedby="role-description">
                    <option value="">Funktion auswählen</option>
                    <option value="Triage">Triage</option>
                    <option value="Leitstelle">Leitstelle</option>
                  </select>
                  <p id="role-description" className="entry-help" style={{ marginTop: 0 }}>
                    {selectedRole === 'Triage' ? 'Patienten aufnehmen und triagieren.' : selectedRole === 'Leitstelle' ? 'Die Patientenübersicht im Lagebild öffnen.' : 'Wählen Sie die Funktion für Ihre aktuelle Aufgabe.'}
                  </p>
                </div>
                <button type="submit" className="entry-button entry-button--primary" disabled={submitting || !selectedOperationScene || !selectedRole}>
                  {submitting ? 'Einsatz wird geöffnet …' : 'Einsatz öffnen'}<FiArrowRight aria-hidden="true" />
                </button>
                <Link to="/AdminLandingPage" className="entry-button">Zur Admin-Anmeldung</Link>
              </form>
            )}
          </>
        )}
      </section>
      <p className="entry-context" style={{ marginTop: 20 }}><FiMapPin aria-hidden="true" />Der gewählte Einsatzort gilt für die folgenden Patientenerfassungen.</p>
    </EntryLayout>
  );
}
