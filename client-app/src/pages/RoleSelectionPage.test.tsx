import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RoleSelectionPage from './RoleSelectionPage';

const { loadScenes, selectScene, setToken, navigate } = vi.hoisted(() => ({
  loadScenes: vi.fn(), selectScene: vi.fn(), setToken: vi.fn(), navigate: vi.fn(),
}));
vi.mock('../api/endpoints', () => ({ getAllCurrentOperationScenes: loadScenes, selectScene }));
vi.mock('../stores/authStore', () => ({ useAuthStore: () => ({ token: 'login-token', setToken }) }));
vi.mock('react-router-dom', async () => ({
  ...await vi.importActual<typeof import('react-router-dom')>('react-router-dom'),
  useNavigate: () => navigate,
}));
const scenes = [{ idoperationScene: 55, name: 'Test-Einsatz', description: null }];
const openPage = () => render(<MemoryRouter><RoleSelectionPage /></MemoryRouter>);

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  loadScenes.mockReset().mockResolvedValue({ data: scenes });
  selectScene.mockReset().mockResolvedValue({ data: { token: 'scene-token' } });
});

describe('RoleSelectionPage', () => {
  it('explains an empty scene list and reloads it without leaving the page', async () => {
    loadScenes.mockResolvedValueOnce({ data: [] });
    openPage();
    expect(await screen.findByText('Kein aktueller Einsatzort verfügbar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Einsatz öffnen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut laden' }));
    expect(await screen.findByLabelText('Einsatzort')).toBeInTheDocument();
    expect(loadScenes).toHaveBeenCalledTimes(2);
  });

  it('distinguishes a load error from no current scenes', async () => {
    loadScenes.mockRejectedValueOnce(new Error('server unavailable'));
    openPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('konnten nicht geladen werden');
    expect(screen.queryByText('Kein aktueller Einsatzort verfügbar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut laden' }));
    expect(await screen.findByLabelText('Einsatzort')).toBeInTheDocument();
  });

  it.each([['Triage', '/ScanPatient'], ['Leitstelle', '/SituationRoomTable']])('enters %s only after the server issues a scene token', async (role, destination) => {
    openPage();
    const scene = await screen.findByLabelText('Einsatzort');
    const submit = screen.getByRole('button', { name: 'Einsatz öffnen' });
    expect(submit).toBeDisabled();
    fireEvent.change(scene, { target: { value: '55' } });
    fireEvent.change(screen.getByLabelText('Funktion'), { target: { value: role } });
    fireEvent.click(submit);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(destination, {
      state: { operationSceneId: 55, operationSceneName: 'Test-Einsatz' },
    }));
    expect(selectScene).toHaveBeenCalledWith(55, 'login-token');
    expect(setToken).toHaveBeenCalledWith('scene-token');
    expect(setToken.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0]);
  });

  it('preserves selections after a failed attempt to open the scene', async () => {
    selectScene.mockRejectedValueOnce(new Error('server unavailable'));
    openPage();
    fireEvent.change(await screen.findByLabelText('Einsatzort'), { target: { value: '55' } });
    fireEvent.change(screen.getByLabelText('Funktion'), { target: { value: 'Triage' } });
    fireEvent.click(screen.getByRole('button', { name: 'Einsatz öffnen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('konnte nicht geöffnet werden');
    expect(screen.getByLabelText('Einsatzort')).toHaveValue('55');
    expect(screen.getByLabelText('Funktion')).toHaveValue('Triage');
    expect(setToken).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Einsatz öffnen' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
  });
});
