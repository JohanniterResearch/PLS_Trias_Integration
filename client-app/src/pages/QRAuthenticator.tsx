import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { useQrScanner } from '../hooks/useQrScanner';
import CameraFeedback from '../components/CameraFeedback';
import { qrLogin, userLogin, devLogin } from '../api/endpoints';
import EntryLayout from '../components/EntryLayout';
import { FiCamera, FiCheckCircle } from 'react-icons/fi';

export default function QRAuthenticator() {
  const [accessGranted, setAccessGranted] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const { setToken, setAdminToken } = useAuthStore();
  const devButtonsEnabled = import.meta.env.VITE_ENABLE_DEV_BUTTONS === 'true';

  const onScanSuccess = (decodedText: string) => {
    qrLogin(decodedText)
      .then(({ data }) => {
        if (data.status.toLowerCase() === 'success' && data.token) {
          setAdminToken(null);
          setToken(data.token);
          stopScanner();
          setAccessGranted(true);
        } else {
          console.error('Ungültiger QR-Code');
        }
      })
      .catch((error) => console.error('Fetch error:', error));
  };

  const { cameraError, isStarting, retryScanner, stopScanner } = useQrScanner({
    elementId: 'reader',
    fps: 10,
    onSuccess: onScanSuccess,
  });

  const handleUserLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const { data } = await userLogin(loginData.username, loginData.password);
      if (data.status.toLowerCase() === 'success' && data.token) {
        setAdminToken(null);
        setToken(data.token);
        setAccessGranted(true);
      } else {
        setLoginError('Benutzername oder Passwort ist falsch.');
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginError('Fehler bei der Anmeldung. Bitte versuchen Sie es erneut.');
    }
  };

  return (
    <EntryLayout
      eyebrow="Willkommen bei PLS"
      title="Anmelden"
      description="Scannen Sie Ihren Anmeldecode, um Ihren Einsatz zu öffnen."
      navigation={{ to: '/AdminLandingPage', label: 'Admin-Anmeldung' }}
    >
      <section className="entry-card entry-scan-card" aria-labelledby="login-scan-title">
        <div className="entry-card-heading">
          <div className="entry-section-title"><FiCamera aria-hidden="true" /><h2 id="login-scan-title">QR-Code scannen</h2></div>
          <p>Halten Sie Ihren Anmeldecode in den markierten Bereich.</p>
        </div>
        <div className="qr-scanner-wrap">
          <div id="reader" title="Kamera für den Anmeldecode" />
        </div>
        <div className="entry-scan-footer">
          <CameraFeedback error={cameraError} isStarting={isStarting} onRetry={retryScanner} />
          {!cameraError && !isStarting && <p className="entry-scan-hint"><FiCheckCircle aria-hidden="true" />Kamera bereit. Der Code wird automatisch erkannt.</p>}
        </div>
      </section>

      <div className="entry-alternative">
        <div className="entry-divider">oder mit Zugangsdaten</div>
        <button type="button" onClick={() => setShowLogin((value) => !value)} className="entry-button"
          aria-expanded={showLogin} aria-controls="user-login">
          {showLogin ? 'Anmeldung ausblenden' : 'Mit Benutzername anmelden'}
        </button>
        {showLogin && (
          <form id="user-login" onSubmit={handleUserLogin} className="entry-card entry-login-form">
            <div className="entry-field">
              <label htmlFor="user-username">Benutzername</label>
              <input id="user-username" type="text" autoComplete="username"
                value={loginData.username} onChange={(event) => setLoginData((data) => ({ ...data, username: event.target.value }))} required />
            </div>
            <div className="entry-field">
              <label htmlFor="user-password">Passwort</label>
              <input id="user-password" type="password" autoComplete="current-password"
                value={loginData.password} onChange={(event) => setLoginData((data) => ({ ...data, password: event.target.value }))} required />
            </div>
            {loginError && <p className="msg-error" role="alert">{loginError}</p>}
            <button type="submit" className="entry-button entry-button--primary">Anmelden</button>
          </form>
        )}
      </div>
      <details className="entry-help">
        <summary>Wie erhalte ich Zugang?</summary>
        <p>Ihre Einsatzleitung stellt Ihnen einen Anmeldecode oder Zugangsdaten zur Verfügung. Einsatzorte und QR-Codes werden über die Admin-Anmeldung verwaltet.</p>
      </details>
      {devButtonsEnabled && (
        <details className="entry-dev">
          <summary>Entwicklungshilfen · nur lokal</summary>
          <button type="button" className="entry-button" onClick={async () => {
            try {
              const { data } = await devLogin('user');
              if (data.token) {
                setAdminToken(null);
                setToken(data.token);
                setAccessGranted(true);
              } else {
                setLoginError('DEV-Login fehlgeschlagen: ungültige Antwort.');
              }
            } catch {
              setLoginError('DEV-Login fehlgeschlagen.');
            }
          }}>DEV: Skip to Role Selection</button>
          {!showLogin && loginError && <p className="msg-error" role="alert">{loginError}</p>}
        </details>
      )}
      {accessGranted && <Navigate to="/RoleSelection" />}
    </EntryLayout>
  );
}
