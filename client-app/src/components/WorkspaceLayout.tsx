import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiChevronDown, FiGrid, FiMapPin, FiMenu, FiUser, FiX, FiArrowLeft, FiCamera, FiFileText } from 'react-icons/fi';
import { useAuthStore } from '../stores/authStore';
import '../styles/workspace.css';
import { WorkspaceContext } from './workspaceContext';

const adminPages: Record<string, string> = {
  '/AdminSettingsPage': 'Verwaltung', '/EditOperationScene': 'Einsatzorte',
  '/CreateOperationScene': 'Einsatzort erstellen', '/CreateLoginQrCodesPage': 'Login-QR-Codes erstellen',
  '/ShowUnusedLoginQrCodesPage': 'Vorhandene Login-QR-Codes', '/CreatePatientQrCodePage': 'Patienten-QR-Codes erstellen',
  '/ShowUnusedPatientQrCodesPage': 'Vorhandene Patienten-QR-Codes', '/CreateNewAdminUserPage': 'Admin-Benutzer anlegen',
  '/ChangeAdminPasswordPage': 'Passwort ändern',
};
const adminLinks = [
  { to: '/AdminSettingsPage', label: 'Übersicht', icon: FiGrid, paths: ['/AdminSettingsPage'] },
  { to: '/EditOperationScene', label: 'Einsatzorte', icon: FiMapPin, paths: ['/EditOperationScene', '/CreateOperationScene'] },
  { to: '/ShowUnusedLoginQrCodesPage', label: 'Login-QR-Codes', icon: FiGrid, paths: ['/ShowUnusedLoginQrCodesPage', '/CreateLoginQrCodesPage'] },
  { to: '/ShowUnusedPatientQrCodesPage', label: 'Patienten-QR-Codes', icon: FiGrid, paths: ['/ShowUnusedPatientQrCodesPage', '/CreatePatientQrCodePage'] },
  { to: '/CreateNewAdminUserPage', label: 'Admin-Benutzer anlegen', icon: FiUser, paths: ['/CreateNewAdminUserPage'] },
];

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { setToken, setAdminToken } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const account = useRef<HTMLDetailsElement>(null);
  const admin = Object.hasOwn(adminPages, location.pathname);
  const state = location.state;
  const sceneId = state?.operationSceneId;
  const isProtocol = location.pathname.startsWith('/AmbulanzprotokollPage1/');
  const patientId = isProtocol ? location.pathname.split('/').at(-1) : state?.patientId;
  const body = ['/ShowBodyFront', '/ShowBodyBack'].includes(location.pathname);
  const triageStep = ['/TriagePage1', '/TriagePage2', '/TriagePage3'].indexOf(location.pathname);
  const title = adminPages[location.pathname] ?? (triageStep >= 0 ? 'Triage' : body ? 'Körperkarte' : isProtocol ? 'Ambulanzprotokoll' : location.pathname === '/SituationRoomTable' ? 'Lagebild' : location.pathname === '/ScanPatient' ? 'Patientenaufnahme' : 'Einsatzwahl');

  useEffect(() => { if (account.current) account.current.open = false; }, [location.pathname]);

  const closeMenu = () => { setMenuOpen(false); menuButton.current?.focus(); };
  useEffect(() => {
    if (!menuOpen) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar.current?.querySelector<HTMLElement>('a,button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
      if (event.key !== 'Tab') return;
      const items = sidebar.current?.querySelectorAll<HTMLElement>('a,button');
      if (!items?.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const resize = () => { if (window.innerWidth > 900) setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', resize);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', onKey); window.removeEventListener('resize', resize); };
  }, [menuOpen]);

  const followLink = () => { if (menuOpen) { setMenuOpen(false); menuButton.current?.focus(); } };
  const home = admin ? '/AdminSettingsPage' : '/RoleSelection';
  return (
    <WorkspaceContext value={true}>
      <div className="workspace">
        <a className="workspace-skip" href="#workspace-main">Zum Inhalt springen</a>
        {menuOpen && <button className="workspace-overlay" aria-label="Menü schließen" onClick={closeMenu} />}
        <aside ref={sidebar} id="workspace-sidebar" className={`workspace-sidebar${menuOpen ? ' is-open' : ''}`} aria-label="Arbeitsbereich" role={menuOpen ? 'dialog' : undefined} aria-modal={menuOpen || undefined}>
          <div className="workspace-brand-row">
            <Link to={home} state={state} className="workspace-brand" aria-label="PLS Übersicht" onClick={followLink}><strong>PLS</strong><span>Johanniter<small>Patientenleitsystem</small></span></Link>
            <button className="workspace-close" aria-label="Menü schließen" onClick={closeMenu}><FiX aria-hidden="true" /></button>
          </div>
          <p className="workspace-group">{admin ? 'Verwaltung' : 'Einsatz'}</p>
          <nav aria-label="Hauptnavigation" onClick={(event) => { if ((event.target as HTMLElement).closest('a')) followLink(); }}>
            {admin ? adminLinks.map(({ to, label, icon: Icon, paths }) => <Link key={to} to={to} aria-current={paths.includes(location.pathname) ? 'page' : undefined}><Icon aria-hidden="true" />{label}</Link>) : (
              <>
                <Link to="/RoleSelection" state={state} aria-current={location.pathname === '/RoleSelection' ? 'page' : undefined}><FiMapPin aria-hidden="true" />Einsatzwahl</Link>
                {location.pathname === '/ScanPatient' && <span className="workspace-current" aria-current="page"><FiCamera aria-hidden="true" />Patienten-Code scannen</span>}
                {(location.pathname === '/SituationRoomTable' || isProtocol) && <Link to="/SituationRoomTable" state={state} aria-current={!isProtocol ? 'page' : undefined}><FiGrid aria-hidden="true" />Lagebild</Link>}
                {(triageStep >= 0 || body) && <>
                  <p className="workspace-group">Patient {patientId ?? '–'}</p>
                  {triageStep >= 0 ? <span className="workspace-current" aria-current="page">Triage</span> : <Link to={state?.returnTo || '/TriagePage1'} state={state}><FiArrowLeft aria-hidden="true" />Zurück zur Triage</Link>}
                  {body && <span className="workspace-current" aria-current="page">Körperkarte</span>}
                </>}
                {isProtocol && <span className="workspace-current" aria-current="page"><FiFileText aria-hidden="true" />Ambulanzprotokoll</span>}
              </>
            )}
          </nav>
          <p className="workspace-sidebar-footer">Johanniter · PLS<br />{admin ? 'Arbeitsbereich Verwaltung' : 'Arbeitsbereich Einsatz'}</p>
        </aside>
        <div className="workspace-body">
          <header className="workspace-header">
            <button ref={menuButton} className="workspace-menu-button" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-controls="workspace-sidebar"><FiMenu aria-hidden="true" />Menü</button>
            <Link to={home} state={state} className="workspace-mobile-brand" aria-label="PLS Startseite">PLS</Link>
            <div className="workspace-breadcrumb"><span>{admin ? 'Verwaltung' : 'Einsatz'}</span><span aria-hidden="true">›</span><strong>{title}</strong></div>
            <details ref={account} className="workspace-account" onKeyDown={(event) => { if (event.key === 'Escape' && account.current) { account.current.open = false; account.current.querySelector('summary')?.focus(); } }}>
              <summary><FiUser aria-hidden="true" />Konto<FiChevronDown aria-hidden="true" /></summary>
              <div className="workspace-account-panel">
                <p>{admin ? 'Admin-Zugang' : 'Angemeldet'}</p>
                {admin ? <>
                  <button onClick={() => { if (account.current) account.current.open = false; navigate('/ChangeAdminPasswordPage', { state: { username: localStorage.getItem('Username') } }); }}>Passwort ändern</button>
                  <button onClick={() => { setToken(null); setAdminToken(null); window.location.reload(); }}>Abmelden</button>
                </> : <Link to="/qrAuthenticator">Zur Anmeldung</Link>}
              </div>
            </details>
          </header>
          <main id="workspace-main" className={`workspace-main${isProtocol ? ' workspace-main--protocol' : ''}`} tabIndex={-1}>
            {!['/RoleSelection', '/ScanPatient'].includes(location.pathname) && <div className="workspace-page-heading">
              <p>{admin ? 'Arbeitsbereich Verwaltung' : 'Arbeitsbereich Einsatz'}</p><h1>{title}</h1>
              {!admin && (sceneId || ((body || triageStep >= 0 || isProtocol) && patientId)) && <div className="workspace-context">{sceneId && <span><FiMapPin aria-hidden="true" />{state?.operationSceneName || `Einsatz Nr. ${sceneId}`}</span>}{(body || triageStep >= 0 || isProtocol) && patientId && <span>Patient {patientId}</span>}</div>}
              {triageStep >= 0 && <ol className="workspace-steps" aria-label="Triagefortschritt">{['Gehfähigkeit', 'Atmung', 'Blutung'].map((label, index) => <li key={label} aria-current={index === triageStep ? 'step' : undefined}>{index + 1} · {label}</li>)}</ol>}
            </div>}
            {children}
          </main>
        </div>
      </div>
    </WorkspaceContext>
  );
}
