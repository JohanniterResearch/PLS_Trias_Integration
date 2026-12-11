import { createBrowserRouter } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import QRAuthenticator from './pages/QRAuthenticator';
import AdminLandingPage from './pages/AdminLandingPage';
import RoleSelectionPage from './pages/RoleSelectionPage';
import ScanPatient from './pages/ScanPatient';
import TriagePage1 from './pages/TriagePage1';
import TriagePage2 from './pages/TriagePage2';
import TriagePage3 from './pages/TriagePage3';
import AmbulanzprotokollPage1 from './pages/AmbulanzprotokollPage1';
import ShowBodyFront from './pages/ShowBodyFront';
import ShowBodyBack from './pages/ShowBodyBack';
import SituationRoomTable from './pages/SituationRoomTable';
import AdminSettingsPage from './pages/AdminSettingsPage';
import ChangeAdminPasswordPage from './pages/ChangeAdminPasswordPage';
import CreateLoginQrCodesPage from './pages/CreateLoginQrCodesPage';
import ShowUnusedLoginQrCodesPage from './pages/ShowUnusedLoginQrCodesPage';
import CreatePatientQrCodes from './pages/CreatePatientQrCodes';
import ShowUnusedPatientQrCodesPage from './pages/ShowUnusedPatientQrCodesPage';
import EditOperationScene from './pages/EditOperationScene';
import CreateOperationScene from './pages/CreateOperationScene';
import CreateNewAdminUserPage from './pages/CreateNewAdminUserPage';
import NotFound from './pages/NotFound';
import WorkspaceLayout from './components/WorkspaceLayout';
import ProtectedRoute from './components/ProtectedRoute';
import ProtectedAdminRoute from './components/ProtectedAdminRoute';

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/qrAuthenticator', element: <QRAuthenticator /> },
  { path: '/AdminLandingPage', element: <AdminLandingPage /> },

  // Protected (user/QR token)
  { path: '/RoleSelection', element: <ProtectedRoute element={<WorkspaceLayout><RoleSelectionPage /></WorkspaceLayout>} /> },
  { path: '/ScanPatient', element: <ProtectedRoute element={<WorkspaceLayout><ScanPatient /></WorkspaceLayout>} /> },
  { path: '/TriagePage1', element: <ProtectedRoute element={<WorkspaceLayout><TriagePage1 /></WorkspaceLayout>} /> },
  { path: '/TriagePage2', element: <ProtectedRoute element={<WorkspaceLayout><TriagePage2 /></WorkspaceLayout>} /> },
  { path: '/TriagePage3', element: <ProtectedRoute element={<WorkspaceLayout><TriagePage3 /></WorkspaceLayout>} /> },
  { path: '/AmbulanzprotokollPage1/:patientId', element: <ProtectedRoute element={<WorkspaceLayout><AmbulanzprotokollPage1 /></WorkspaceLayout>} /> },
  { path: '/ShowBodyFront', element: <ProtectedRoute element={<WorkspaceLayout><ShowBodyFront /></WorkspaceLayout>} /> },
  { path: '/ShowBodyBack', element: <ProtectedRoute element={<WorkspaceLayout><ShowBodyBack /></WorkspaceLayout>} /> },
  { path: '/SituationRoomTable', element: <ProtectedRoute element={<WorkspaceLayout><SituationRoomTable /></WorkspaceLayout>} /> },

  // Protected (admin token)
  { path: '/AdminSettingsPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><AdminSettingsPage /></WorkspaceLayout>} /> },
  { path: '/ChangeAdminPasswordPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><ChangeAdminPasswordPage /></WorkspaceLayout>} /> },
  { path: '/CreateLoginQrCodesPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><CreateLoginQrCodesPage /></WorkspaceLayout>} /> },
  { path: '/ShowUnusedLoginQrCodesPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><ShowUnusedLoginQrCodesPage /></WorkspaceLayout>} /> },
  { path: '/CreatePatientQrCodePage', element: <ProtectedAdminRoute element={<WorkspaceLayout><CreatePatientQrCodes /></WorkspaceLayout>} /> },
  { path: '/ShowUnusedPatientQrCodesPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><ShowUnusedPatientQrCodesPage /></WorkspaceLayout>} /> },
  { path: '/EditOperationScene', element: <ProtectedAdminRoute element={<WorkspaceLayout><EditOperationScene /></WorkspaceLayout>} /> },
  { path: '/CreateOperationScene', element: <ProtectedAdminRoute element={<WorkspaceLayout><CreateOperationScene /></WorkspaceLayout>} /> },
  { path: '/CreateNewAdminUserPage', element: <ProtectedAdminRoute element={<WorkspaceLayout><CreateNewAdminUserPage /></WorkspaceLayout>} /> },

  { path: '*', element: <NotFound /> },
]);
