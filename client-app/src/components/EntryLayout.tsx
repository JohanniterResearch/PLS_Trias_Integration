import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiArrowUpRight } from 'react-icons/fi';
import '../styles/entry.css';
import { useWorkspaceLayout } from './workspaceContext';

interface EntryLayoutProps {
  title: string;
  description: string;
  eyebrow: string;
  navigation: { to: string; label: string; back?: boolean };
  children: ReactNode;
}

/** Shared presentation for the PLS entry flow; styles are scoped to this shell. */
export default function EntryLayout({ title, description, eyebrow, navigation, children }: EntryLayoutProps) {
  const embedded = useWorkspaceLayout();
  if (embedded) return <div className="entry-shell entry-shell--embedded"><div className="entry-main">
    <Link to={navigation.to} className="entry-back"><FiArrowLeft aria-hidden="true" />{navigation.label}</Link>
    <div className="entry-intro"><p className="entry-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>
    {children}
  </div></div>;
  return (
    <div className="entry-shell">
      <a className="entry-skip" href="#entry-main">Zum Inhalt springen</a>
      <header className="entry-header">
        <Link to="/" className="entry-brand" aria-label="PLS Startseite">
          <span className="entry-brand-mark">PLS</span>
          <span className="entry-brand-copy"><strong>Johanniter</strong><span>Patientenleitsystem</span></span>
        </Link>
        <nav aria-label="Seitennavigation">
          <Link to={navigation.to} className="entry-nav-link">
            {navigation.back && <FiArrowLeft aria-hidden="true" />}
            {navigation.label}
            {!navigation.back && <FiArrowUpRight aria-hidden="true" />}
          </Link>
        </nav>
      </header>
      <main id="entry-main" className="entry-main" tabIndex={-1}>
        <div className="entry-intro">
          <p className="entry-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
      </main>
      <footer className="entry-footer">Johanniter · Patientenleitsystem</footer>
    </div>
  );
}
