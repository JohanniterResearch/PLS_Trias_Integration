import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { adminLogin, devLogin } from '../api/endpoints';
import EntryLayout from '../components/EntryLayout';

export default function AdminLandingPage() {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [errorMessage, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = (location.state as { successMessage?: string } | null)?.successMessage;
  const { setToken, setAdminToken } = useAuthStore();
  const devButtonsEnabled = import.meta.env.VITE_ENABLE_DEV_BUTTONS === 'true';

  const handleInputChange = ({ target }: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAdminLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const { data } = await adminLogin(formData.username, formData.password);
      if (data.status.toLowerCase() === 'success' && data.token) {
        setToken(null);
        setAdminToken(data.token);
        localStorage.setItem('Username', formData.username);
        if (data.requiresPasswordChange) {
          navigate('/ChangeAdminPasswordPage', { state: { username: formData.username } });
        } else {
          navigate('/AdminSettingsPage');
        }
      } else {
        setError('Benutzername oder Passwort ist falsch. Bitte versuchen Sie es erneut.');
      }
    } catch (error) {
      console.error('Fetch error:', error);
      setError('Fehler bei der Anmeldung. Bitte versuchen Sie es erneut.');
    }
  };

  return (
    <EntryLayout eyebrow="Verwaltung" title="Admin-Anmeldung"
      description="Melden Sie sich an, um Einsatzorte, Zugänge und QR-Codes zu verwalten."
      navigation={{ to: '/qrAuthenticator', label: 'Zur Anmeldung', back: true }}>
      <section className="entry-card" aria-label="Admin-Zugangsdaten">
        {successMessage && <p className="msg-success" role="status">{successMessage}</p>}
        {errorMessage && <p className="msg-error" role="alert">{errorMessage}</p>}
        <form onSubmit={handleAdminLogin}>
          <div className="entry-field">
            <label htmlFor="username">Benutzername</label>
            <input type="text" id="username" name="username" autoComplete="username"
              value={formData.username} onChange={handleInputChange} required />
          </div>
          <div className="entry-field">
            <label htmlFor="password">Passwort</label>
            <input type="password" id="password" name="password" autoComplete="current-password"
              value={formData.password} onChange={handleInputChange} required />
          </div>
          <button type="submit" className="entry-button entry-button--primary">Anmelden</button>
        </form>
      </section>
      <p className="entry-help">Sie sind als Einsatzkraft tätig? Verwenden Sie die Anmeldung mit Ihrem QR-Code oder Ihren Benutzerzugangsdaten.</p>
      {devButtonsEnabled && (
        <details className="entry-dev">
          <summary>Entwicklungshilfen · nur lokal</summary>
          <button type="button" className="entry-button" onClick={async () => {
            try {
              const { data } = await devLogin('admin');
              if (data.token) {
                setToken(null);
                setAdminToken(data.token);
                navigate('/AdminSettingsPage');
              } else {
                setError('DEV-Login fehlgeschlagen: ungültige Antwort.');
              }
            } catch {
              setError('DEV-Login fehlgeschlagen.');
            }
          }}>DEV: Skip to Admin Settings</button>
        </details>
      )}
    </EntryLayout>
  );
}
