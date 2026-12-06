// Übersicht aller Tastenkürzel (Taste "?")
import { Fragment } from 'react';
import { Dialog, Kbd } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useUI } from '../../store/ui';
import { modKey } from '../../lib/hooks';
import './command.css';

type Row = { keys: string[][]; label: string };
type Group = { title: string; rows: Row[] };

// keys: Liste von Alternativen, jede Alternative = Tasten, die zusammen gedrückt werden
const LEFT: Group[] = [
  {
    title: 'Navigation',
    rows: [
      { keys: [['Tab'], ['Shift', 'Tab']], label: 'Ansichten wechseln / zurück' },
      { keys: [['H']], label: 'Start' },
      { keys: [['P']], label: 'Plan' },
      { keys: [['C']], label: 'Kalender' },
      { keys: [['Q']], label: 'Ziele' },
      { keys: [['R']], label: 'Rückblick' },
      { keys: [[modKey, ',']], label: 'Einstellungen' },
    ],
  },
  {
    title: 'Aufgaben',
    rows: [
      { keys: [['N']], label: 'Neue Aufgabe' },
      { keys: [['V']], label: 'Sonstige Aufgaben ein-/ausblenden' },
    ],
  },
  {
    title: 'Fokus',
    rows: [
      { keys: [['F']], label: 'Fokusansicht' },
      { keys: [['Leertaste']], label: 'Starten / pausieren' },
      { keys: [[modKey, 'Enter']], label: 'Abschließen' },
      { keys: [['M']], label: 'Lo-Fi-Musik an / aus' },
      { keys: [['Esc']], label: 'Zurück zum Start' },
    ],
  },
];

const RIGHT: Group[] = [
  {
    title: 'Aufgabe unter dem Mauszeiger',
    rows: [
      { keys: [['Leertaste']], label: 'Timer starten / pausieren' },
      { keys: [['X']], label: 'Abschließen / wieder öffnen' },
      { keys: [['T']], label: 'Auf heute verschieben' },
      { keys: [['D']], label: 'Auf nächsten Tag verschieben' },
      { keys: [['W']], label: 'Auf nächste Woche verschieben' },
      { keys: [[modKey, 'Backspace']], label: 'Löschen' },
    ],
  },
  {
    title: 'Ansicht',
    rows: [
      { keys: [[modKey, 'K']], label: 'Befehlsleiste' },
      { keys: [['?']], label: 'Tastenkürzel-Übersicht' },
    ],
  },
  {
    title: 'Global',
    rows: [{ keys: [[modKey, 'Z']], label: 'Rückgängig (nach Löschen/Abschließen)' }],
  },
];

function Combo({ keys }: { keys: string[][] }) {
  return (
    <span className="keys-combo">
      {keys.map((alt, i) => (
        <Fragment key={i}>
          {i > 0 && <span>/</span>}
          {alt.map((k, j) => (
            <Kbd key={j}>{k}</Kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

function Column({ groups }: { groups: Group[] }) {
  return (
    <div>
      {groups.map((g) => (
        <section key={g.title} className="keys-group">
          <h3 className="keys-group-title">{g.title}</h3>
          {g.rows.map((r) => (
            <div key={r.label} className="keys-row">
              <span>{r.label}</span>
              <Combo keys={r.keys} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcutsOpen);
  const setOpen = useUI((s) => s.setShortcutsOpen);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} width={760} labelledBy="keys-title">
      <div className="dialog-head">
        <h2 className="dialog-title" id="keys-title">
          Tastenkürzel
        </h2>
        <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Schließen">
          <Icon name="close" size={15} />
        </button>
      </div>
      <div className="keys-body">
        <Column groups={LEFT} />
        <Column groups={RIGHT} />
        <p className="keys-note">Einzeltasten wirken nur, wenn du gerade nicht in ein Textfeld tippst.</p>
      </div>
    </Dialog>
  );
}
