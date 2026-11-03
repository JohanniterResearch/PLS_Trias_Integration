import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useQrScanner } from '../hooks/useQrScanner';
import CameraFeedback from '../components/CameraFeedback';
import EntryLayout from '../components/EntryLayout';
import { FiCamera, FiCheckCircle, FiMapPin } from 'react-icons/fi';
import { verifyPatientQrCode, getUnusedPatientQrCodesDev } from '../api/endpoints';
import { usePatientLocationStore } from '../stores/patientLocationStore';

function getPatientQrErrorMessage(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: { message?: string } } })?.response;

  if (response?.status === 401) return 'Anmeldung abgelaufen. Bitte erneut anmelden.';
  if (response?.status === 404) return response.data?.message ?? 'Ungültiger Patienten QR-Code.';
  if (response?.status) return `Patienten QR-Code konnte nicht verarbeitet werden. Status: ${response.status}`;

  return 'Patienten QR-Code konnte nicht verarbeitet werden.';
}

export default function ScanPatient() {
  const location = useLocation();
  const { token } = useAuthStore();
  const ensurePatientLocation = usePatientLocationStore((state) => state.ensurePatientLocation);
  const operationSceneId: number = location.state?.operationSceneId;
  const navigate = useNavigate();
  const devButtonsEnabled = import.meta.env.VITE_ENABLE_DEV_BUTTONS === 'true';

  // DEV WORKAROUND — remove before production
  const [unusedQrCodes, setUnusedQrCodes] = useState<string[]>([]);
  const [selectedQrCode, setSelectedQrCode] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!devButtonsEnabled || !token) return;
    getUnusedPatientQrCodesDev(token!)
      .then(({ data }) => setUnusedQrCodes(data))
      .catch((error) => console.error('Fehler beim Laden der QR-Codes', error));
  }, [devButtonsEnabled, token]);
  // END DEV WORKAROUND

  const onScanSuccess = (decodedText: string) => {
    if (!operationSceneId || operationSceneId < 1) {
      setErrorMessage('Bitte zuerst einen Einsatzort in der Rollenauswahl auswählen.');
      return;
    }

    setErrorMessage('');
    verifyPatientQrCode(decodedText, operationSceneId, token!)
      .then(({ data }) => {
        if (data.patientId) {
          void ensurePatientLocation(data.patientId);
          stopScanner();
          navigate('/TriagePage1', {
            state: { patientId: data.patientId, operationSceneId },
          });
        } else {
          setErrorMessage('Ungültiger QR-Code oder Fehler bei der Erstellung des Patienten.');
        }
      })
      .catch((error) => {
        console.error('Fehler beim Senden des QR-Codes', error);
        setErrorMessage(getPatientQrErrorMessage(error));
      });
  };

  const { cameraError, isStarting, retryScanner, stopScanner } = useQrScanner({
    elementId: 'reader',
    fps: 5,
    onSuccess: onScanSuccess,
  });

  return (
    <EntryLayout eyebrow="Patientenaufnahme" title="Patienten-Code scannen"
      description="Halten Sie den Patienten-Code in den markierten Bereich."
      navigation={{ to: '/RoleSelection', label: 'Einsatz wechseln', back: true }}>
      {operationSceneId && <p className="entry-context"><FiMapPin aria-hidden="true" />{location.state?.operationSceneName || `Einsatz Nr. ${operationSceneId}`} · Triage</p>}
      <section className="entry-card entry-scan-card" aria-labelledby="patient-scan-title">
      <div className="entry-card-heading"><div className="entry-section-title"><FiCamera aria-hidden="true" /><h2 id="patient-scan-title">QR-Code erfassen</h2></div><p>Der Patienten-Code wird automatisch erkannt.</p></div>
      <div className="qr-scanner-wrap">
        <div id="reader" />
      </div>
      <div className="entry-scan-footer">
        <CameraFeedback error={cameraError} isStarting={isStarting} onRetry={retryScanner} />
        {!cameraError && !isStarting && <p className="entry-scan-hint"><FiCheckCircle aria-hidden="true" />Kamera bereit.</p>}
      </div>
      </section>
      {errorMessage && <p className="msg-error" role="alert" style={{ marginTop: 20 }}>{errorMessage}</p>}
      {!operationSceneId && <p className="entry-notice" role="alert" style={{ marginTop: 20 }}>Bitte wählen Sie zuerst einen Einsatzort über „Einsatz wechseln“ aus.</p>}
      {devButtonsEnabled && (
        <details className="entry-dev">
          <summary>Entwicklungshilfen · nur lokal</summary>
          <div className="entry-field">
            <label htmlFor="dev-patient-code">Test-QR-Code</label>
            <select id="dev-patient-code"
              value={selectedQrCode}
              onChange={(e) => setSelectedQrCode(e.target.value)}
              style={{ textAlign: 'center' }}
            >
              <option value="">QR-Code aus Liste wählen</option>
              {unusedQrCodes.map((code) => (
                <option key={code} value={code}>
                  {code.slice(0, 12)}…
                </option>
              ))}
            </select>
            <button className="entry-button"
              disabled={!selectedQrCode}
              onClick={() => onScanSuccess(selectedQrCode)}
            >
              Auswählen
            </button>
          </div>
        </details>
      )}
    </EntryLayout>
  );
}
