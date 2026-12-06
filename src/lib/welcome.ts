// Merkt sich pro Gerät, ob der Begrüßungsbildschirm (Namensabfrage) schon einmal durchlaufen wurde.
// Bewusst nur lokal (localStorage): jedes Gerät fragt einmal, auch wenn der Name später per Sync ankommt.
const KEY = 'life-os-2:welcomed';

export function hasWelcomed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // z. B. Speicher gesperrt: lieber nicht bei jedem Start fragen
    return true;
  }
}

export function markWelcomed(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* ignorieren – dann fragt die App beim nächsten Start noch einmal */
  }
}

/** Name bereinigen: Leerzeichen am Rand und mehrfache Leerzeichen weg, maximal 40 Zeichen */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40);
}
