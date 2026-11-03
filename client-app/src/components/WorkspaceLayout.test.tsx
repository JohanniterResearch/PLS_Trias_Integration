import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import WorkspaceLayout from './WorkspaceLayout';
import EntryLayout from './EntryLayout';

function Destination() {
  const location = useLocation();
  return <pre data-testid="destination">{JSON.stringify({ path: location.pathname, state: location.state })}</pre>;
}
function renderAt(path: string, state?: object) {
  return render(<MemoryRouter initialEntries={[{ pathname: path, state }]}>
    <Routes>
      <Route path={path} element={<WorkspaceLayout><p>Seiteninhalt</p></WorkspaceLayout>} />
      <Route path="*" element={<Destination />} />
    </Routes>
  </MemoryRouter>);
}
afterEach(() => { cleanup(); localStorage.clear(); });

describe('WorkspaceLayout', () => {
  it('groups existing admin destinations and marks the current group', () => {
    renderAt('/CreateOperationScene');
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getByRole('link', { name: 'Einsatzorte' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Login-QR-Codes' })).toHaveAttribute('href', '/ShowUnusedLoginQrCodesPage');
    expect(within(nav).queryByText('Triage')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'PLS Übersicht' }));
    expect(JSON.parse(screen.getByTestId('destination').textContent!)).toEqual({ path: '/AdminSettingsPage', state: null });
  });

  it('does not show patient context in the admin workspace', () => {
    renderAt('/AdminSettingsPage', { patientId: 9, operationSceneId: 55 });
    expect(screen.queryByText('Patient 9')).not.toBeInTheDocument();
    expect(screen.queryByText('Einsatz Nr. 55')).not.toBeInTheDocument();
  });

  it('keeps the existing scanner return action when embedding the entry layout', () => {
    render(<MemoryRouter initialEntries={['/ScanPatient']}><WorkspaceLayout>
      <EntryLayout title="Patienten-Code scannen" eyebrow="Patientenaufnahme" description="Kamera"
        navigation={{ to: '/RoleSelection', label: 'Einsatz wechseln', back: true }}>
        <p>Scanner</p>
      </EntryLayout>
    </WorkspaceLayout></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Einsatz wechseln' })).toHaveAttribute('href', '/RoleSelection');
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('does not introduce clinical step jumps, a protocol shortcut or a situation-room shortcut', () => {
    renderAt('/TriagePage1', { patientId: 9, operationSceneId: 55 });
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect([...nav.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['/RoleSelection']);
    expect(within(nav).getByText('Patient 9')).toBeInTheDocument();
    expect(within(nav).getByText('Triage')).toBeInTheDocument();
  });

  it('keeps the complete existing return context from the body map', () => {
    const state = { patientId: 9, operationSceneId: 55, returnTo: '/TriagePage2', triageResult: 'rot' };
    renderAt('/ShowBodyFront', state);
    fireEvent.click(screen.getByRole('link', { name: 'Zurück zur Triage' }));
    expect(JSON.parse(screen.getByTestId('destination').textContent!)).toEqual({ path: '/TriagePage2', state });
  });

  it('preserves scene context on the existing return from protocol to situation room', () => {
    const state = { operationSceneId: 55 };
    renderAt('/AmbulanzprotokollPage1/9', state);
    fireEvent.click(screen.getByRole('link', { name: 'Lagebild' }));
    expect(JSON.parse(screen.getByTestId('destination').textContent!)).toEqual({ path: '/SituationRoomTable', state });
  });

  it('opens and closes mobile navigation with focus and scroll restoration', () => {
    const { unmount } = renderAt('/AdminSettingsPage');
    const button = screen.getByRole('button', { name: 'Menü' });
    button.focus();
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Arbeitsbereich' });
    const links = within(dialog).getAllByRole('link');
    expect(links[0]).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    links.at(-1)!.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(links[0]).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    fireEvent.click(button);
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('retains the existing admin password-change destination and username', () => {
    localStorage.setItem('Username', 'test-admin');
    renderAt('/AdminSettingsPage');
    fireEvent.click(screen.getByText('Konto'));
    fireEvent.click(screen.getByRole('button', { name: 'Passwort ändern' }));
    expect(JSON.parse(screen.getByTestId('destination').textContent!)).toEqual({ path: '/ChangeAdminPasswordPage', state: { username: 'test-admin' } });
  });
});
