import '../styles/title.css';
import { useWorkspaceLayout } from './workspaceContext';

export default function Appbar() {
  const embedded = useWorkspaceLayout();
  if (embedded) return null;
  return (
    <div className="header">
      <div className="logo">
        <img src="/logo.png" alt="Logo" />
      </div>
      <div className="links">
        <a href="/AdminSettingsPage" className="admin-text">Admin</a>
        <a href="/" className="admin-text">Home</a>
      </div>
    </div>
  );
}
