import { Link } from 'react-router-dom';
import EntryLayout from '../components/EntryLayout';

export default function NotFound() {
  return <EntryLayout eyebrow="Seite nicht gefunden" title="Hier geht es nicht weiter"
    description="Die angeforderte Seite ist nicht vorhanden. Kehren Sie zur Startseite zurück."
    navigation={{ to: '/', label: 'Zur Startseite', back: true }}>
    <Link to="/" className="entry-button entry-button--primary">Zur Startseite</Link>
  </EntryLayout>;
}
