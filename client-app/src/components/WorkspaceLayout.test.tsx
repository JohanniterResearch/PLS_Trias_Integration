import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import WorkspaceLayout from './WorkspaceLayout';

function Destination() {
  const { state } = useLocation();
  return <p>Einsatzwahl: {state?.operationSceneId}</p>;
}

describe('WorkspaceLayout', () => {
  it('links back to the role selection while preserving the current context', () => {
    render(<MemoryRouter initialEntries={[{ pathname: '/TriagePage1', state: { operationSceneId: 42 } }]}><Routes>
      <Route path="/TriagePage1" element={<WorkspaceLayout><button>Vorhandene Aktion</button></WorkspaceLayout>} />
      <Route path="/RoleSelection" element={<Destination />} />
    </Routes></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Vorhandene Aktion' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Einsatz' }));
    expect(screen.getByText('Einsatzwahl: 42')).toBeInTheDocument();
  });

  it('links admin pages to the admin overview', () => {
    render(<MemoryRouter initialEntries={['/CreateOperationScene']}><WorkspaceLayout>Inhalt</WorkspaceLayout></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Verwaltung' })).toHaveAttribute('href', '/AdminSettingsPage');
  });
});
