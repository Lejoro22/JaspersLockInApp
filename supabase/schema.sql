-- Life OS 2.0 – Datenbank-Schema für Supabase
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und auf "Run" klicken.
--
-- Idee: Eine einzige Tabelle "records" speichert alle Datensätze der App
-- (Ziele, Ordner, Aufgaben, Wiederholungen, Zeiteinträge, Einstellungen) als JSON.
-- Jede Zeile gehört genau einem Nutzer; Row Level Security sorgt dafür,
-- dass jeder nur seine eigenen Zeilen sehen und ändern kann.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('goals', 'folders', 'tasks', 'recurrences', 'timeEntries', 'settings')),
  id text not null,
  data jsonb not null,
  -- Zeitpunkt der Änderung auf dem Gerät (entscheidet bei Konflikten: neuere gewinnt)
  updated_at timestamptz not null,
  deleted boolean not null default false,
  -- Zeitpunkt, an dem der Server die Zeile gespeichert hat (für "gib mir alles seit X")
  server_updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create index if not exists records_user_server_updated_idx
  on public.records (user_id, server_updated_at);

-- Grundberechtigung für angemeldete Nutzer (neuere Supabase-Projekte vergeben sie
-- für per SQL angelegte Tabellen nicht automatisch → sonst "permission denied", Code 42501).
-- Welche Zeilen jemand sehen/ändern darf, regeln danach die Policies.
grant select, insert, update, delete on table public.records to authenticated;

-- Row Level Security: nur eigene Zeilen
alter table public.records enable row level security;

drop policy if exists "records_select_own" on public.records;
drop policy if exists "records_insert_own" on public.records;
drop policy if exists "records_update_own" on public.records;
drop policy if exists "records_delete_own" on public.records;

create policy "records_select_own" on public.records for select to authenticated using (auth.uid() = user_id);
create policy "records_insert_own" on public.records for insert to authenticated with check (auth.uid() = user_id);
create policy "records_update_own" on public.records for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "records_delete_own" on public.records for delete to authenticated using (auth.uid() = user_id);

-- Trigger: Server-Zeitstempel setzen und ältere Änderungen ignorieren ("last write wins")
create or replace function public.records_before_write()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null; -- ältere Version: Update verwerfen, die neuere bleibt stehen
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Live-Updates: andere Geräte werden sofort über Änderungen informiert
do $$
begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null;
end;
$$;
