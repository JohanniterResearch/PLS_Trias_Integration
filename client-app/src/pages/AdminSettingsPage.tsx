import { useNavigate } from 'react-router-dom';
import Appbar from '../components/Appbar';

export default function AdminSettingsPage() {
  const navigate = useNavigate();
  return (
    <>
      <Appbar />
      <div className="page">
        <div className="page-container workspace-admin-grid">
          <div className="settings-section">
            <h2 className="settings-section-title">Login-QR-Codes</h2>
            <button onClick={() => navigate('/CreateLoginQrCodesPage')} className="wide-button">
              Login-Codes erstellen
            </button>
            <button onClick={() => navigate('/ShowUnusedLoginQrCodesPage')} className="wide-button">
              Nicht verwendete QR-Codes anzeigen
            </button>
          </div>

          <div className="settings-section">
            <h2 className="settings-section-title">Patienten-QR-Codes</h2>
            <button onClick={() => navigate('/CreatePatientQrCodePage')} className="wide-button">
              Patienten-Codes erstellen
            </button>
            <button onClick={() => navigate('/ShowUnusedPatientQrCodesPage')} className="wide-button">
              Nicht verwendete QR-Codes anzeigen
            </button>
          </div>

          <div className="settings-section">
            <h2 className="settings-section-title">Einsatzorte</h2>
            <button onClick={() => navigate('/EditOperationScene')} className="wide-button" style={{ flex: '1 1 100%' }}>
              Einsatzort erstellen/bearbeiten
            </button>
          </div>

          <div className="settings-section">
            <h2 className="settings-section-title">Admin-Benutzer</h2>
            <button onClick={() => navigate('/CreateNewAdminUserPage')} className="wide-button" style={{ flex: '1 1 100%' }}>
              Admin-Benutzer anlegen
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
