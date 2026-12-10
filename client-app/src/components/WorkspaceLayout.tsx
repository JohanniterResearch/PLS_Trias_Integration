import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../styles/workspace.css';
import { WorkspaceContext } from './workspaceContext';

const adminPages: Record<string, string> = {
  '/AdminSettingsPage': 'Verwaltung', '/EditOperationScene': 'Einsatzorte',
  '/CreateOperationScene': 'Einsatzort erstellen', '/CreateLoginQrCodesPage': 'Login-QR-Codes erstellen',
  '/ShowUnusedLoginQrCodesPage': 'Vorhandene Login-QR-Codes', '/CreatePatientQrCodePage': 'Patienten-QR-Codes erstellen',
  '/ShowUnusedPatientQrCodesPage': 'Vorhandene Patienten-QR-Codes', '/CreateNewAdminUserPage': 'Admin-Benutzer anlegen',
  '/ChangeAdminPasswordPage': 'Passwort ändern',
};
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { pathname, state } = useLocation();
  const admin = Object.hasOwn(adminPages, pathname);
  const title = adminPages[pathname] ?? (pathname.startsWith('/TriagePage') ? 'Triage' : pathname.startsWith('/ShowBody') ? 'Körperkarte' : pathname.startsWith('/Ambulanzprotokoll') ? 'Ambulanzprotokoll' : pathname === '/SituationRoomTable' ? 'Lagebild' : pathname === '/ScanPatient' ? 'Patientenaufnahme' : 'Einsatzwahl');
  return (
    <WorkspaceContext value={true}>
      <div className="workspace workspace--classic-flow">
        <header className="workspace-header">
          <div className="workspace-brand"><strong>PLS</strong><span>Johanniter<small>Patientenleitsystem</small></span></div>
          <nav className="workspace-breadcrumb" aria-label="Brotkrumennavigation">
            {pathname === (admin ? '/AdminSettingsPage' : '/RoleSelection')
              ? <strong aria-current="page">{admin ? 'Verwaltung' : 'Einsatz'}</strong>
              : <><Link to={admin ? '/AdminSettingsPage' : '/RoleSelection'} state={state}>{admin ? 'Verwaltung' : 'Einsatz'}</Link><span aria-hidden="true">›</span><strong aria-current="page">{title}</strong></>}
          </nav>
        </header>
        <main className="workspace-main">
          {!['/RoleSelection', '/ScanPatient'].includes(pathname) && <div className="workspace-page-heading"><p>{admin ? 'Arbeitsbereich Verwaltung' : 'Arbeitsbereich Einsatz'}</p><h1>{title}</h1></div>}
          {children}
        </main>
      </div>
    </WorkspaceContext>
  );
}
