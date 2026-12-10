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
  it.each([['Triage', '/ScanPatient'], ['Leitstelle', '/SituationRoomTable']])('enters %s only after the server issues a scene token', async (role, destination) => {
    openPage();
    const scene = await screen.findByLabelText('Einsatzort:');
    const submit = screen.getByRole('button', { name: 'Bestätigen' });
    fireEvent.change(scene, { target: { value: '55' } });
    fireEvent.change(screen.getByLabelText('Funktion:'), { target: { value: role } });
    fireEvent.click(submit);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(destination, {
      state: { operationSceneId: 55 },
    }));
    expect(selectScene).toHaveBeenCalledWith(55, 'login-token');
    expect(setToken).toHaveBeenCalledWith('scene-token');
    expect(setToken.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0]);
  });

});
