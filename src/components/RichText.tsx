// Rich-Text-Editor (TipTap) für Notizen und Beschreibungen.
// Bewusst "unsichtbar": kein Rahmen, die Formatierungsleiste erscheint erst bei Hover/Fokus.
import { memo, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Icon, type IconName } from './Icon';
import { Floating, MenuItem } from './ui';
import './RichText.css';

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}

/** Ein leeres Dokument liefert TipTap als "<p></p>" – wir speichern dann lieber "" */
const clean = (html: string) => (html === '<p></p>' ? '' : html);

type BlockType = 'p' | 'h1' | 'h2' | 'h3' | 'quote' | 'code';
const BLOCKS: { value: BlockType; label: string }[] = [
  { value: 'p', label: 'Text' },
  { value: 'h1', label: 'Überschrift 1' },
  { value: 'h2', label: 'Überschrift 2' },
  { value: 'h3', label: 'Überschrift 3' },
  { value: 'quote', label: 'Zitat' },
  { value: 'code', label: 'Codeblock' },
];

function RichTextInner({ value, onChange, placeholder = '', autoFocus, className = '' }: Props) {
  const [expanded, setExpanded] = useState(false);
  // onChange in einer Ref halten, damit der Editor nicht bei jedem Render neu erstellt wird
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Link ist in StarterKit v3 enthalten – Klick soll bearbeiten, nicht navigieren
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: value || '',
    autofocus: autoFocus ? 'end' : false,
    // Kein Re-Render bei jeder Transaktion – die Toolbar liest ihren Zustand über useEditorState
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor: ed }) => onChangeRef.current(clean(ed.getHTML())),
  });

  // Wert von außen geändert (z. B. Rückgängig)? Nur übernehmen, wenn der Nutzer gerade nicht tippt.
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    if (clean(editor.getHTML()) !== (value || '')) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [editor, value]);

  // Esc verkleinert den erweiterten Editor wieder (Capture-Phase, damit es vor anderen Handlern greift)
  useEffect(() => {
    if (!expanded) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.rt-floating')) return;
      e.preventDefault();
      setExpanded(false);
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [expanded]);

  const isEmpty = useEditorState({ editor, selector: (c) => c.editor?.isEmpty ?? true });

  const body = (
    <div className={`rt${expanded ? ' rt-expanded' : ''} ${className}`} data-rt-expanded={expanded || undefined}>
      {editor && <Toolbar editor={editor} expanded={expanded} onToggleExpand={() => setExpanded((x) => !x)} />}
      <div className="rt-body" onClick={() => editor && !editor.isFocused && editor.commands.focus('end')}>
        {isEmpty && placeholder && <div className="rt-placeholder">{placeholder}</div>}
        <EditorContent editor={editor} />
      </div>
    </div>
  );

  // Die Abdunklung liegt bewusst im selben Stapelkontext wie der Editor (kein Portal),
  // sonst läge sie in Dialogen/fixierten Seiten über dem Editor.
  return (
    <>
      {expanded && <div className="rt-scrim" onPointerDown={() => setExpanded(false)} />}
      {body}
    </>
  );
}

export const RichText = memo(RichTextInner);

/** true, wenn gerade ein Editor groß geöffnet ist – Dialoge sollen dann Esc ignorieren */
export const richTextExpanded = () => !!document.querySelector('[data-rt-expanded]');

function Toolbar({ editor, expanded, onToggleExpand }: { editor: Editor; expanded: boolean; onToggleExpand: () => void }) {
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: (e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : e.isActive('blockquote')
              ? 'quote'
              : e.isActive('codeBlock')
                ? 'code'
                : 'p') as BlockType,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      href: (e.getAttributes('link').href as string | undefined) ?? '',
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
    }),
  });

  const [blockAnchor, setBlockAnchor] = useState<HTMLElement | null>(null);
  const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
  useDismiss(blockAnchor, () => setBlockAnchor(null));
  useDismiss(linkAnchor, () => setLinkAnchor(null));

  const setBlock = (b: BlockType) => {
    const c = editor.chain().focus();
    // Zuerst Zitat/Codeblock aufheben, damit die Typen sich nicht verschachteln
    if (editor.isActive('blockquote') && b !== 'quote') c.lift('blockquote');
    if (b === 'p') c.setParagraph();
    else if (b === 'h1' || b === 'h2' || b === 'h3') c.setHeading({ level: Number(b[1]) as 1 | 2 | 3 });
    else if (b === 'quote') {
      if (!editor.isActive('blockquote')) c.setParagraph().setBlockquote();
    } else if (b === 'code') c.setCodeBlock();
    c.run();
    setBlockAnchor(null);
  };

  const btn = (icon: IconName, label: string, active: boolean, run: () => void, extra?: (el: HTMLButtonElement) => void) => (
    <button
      type="button"
      className={`rt-btn${active ? ' active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      // mousedown verhindern, sonst verliert der Editor die Auswahl
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        run();
        extra?.(e.currentTarget);
      }}
    >
      <Icon name={icon} size={15} />
    </button>
  );

  return (
    <div className="rt-toolbar" role="toolbar" aria-label="Formatierung">
      <button
        type="button"
        className="rt-block"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => setBlockAnchor(blockAnchor ? null : e.currentTarget)}
      >
        {BLOCKS.find((b) => b.value === st.block)?.label}
        <Icon name="chevronDown" size={12} />
      </button>
      <Floating anchor={blockAnchor} open={!!blockAnchor} onClose={() => setBlockAnchor(null)} className="rt-floating">
        <div className="menu">
          {BLOCKS.map((b) => (
            <MenuItem key={b.value} onClick={() => setBlock(b.value)} active={st.block === b.value}>
              <span className={`rt-menu-${b.value}`}>{b.label}</span>
            </MenuItem>
          ))}
        </div>
      </Floating>
      <span className="rt-sep" />
      {btn('bold', 'Fett', st.bold, () => editor.chain().focus().toggleBold().run())}
      {btn('italic', 'Kursiv', st.italic, () => editor.chain().focus().toggleItalic().run())}
      {btn('strike', 'Durchgestrichen', st.strike, () => editor.chain().focus().toggleStrike().run())}
      {btn('code', 'Code', st.code, () => editor.chain().focus().toggleCode().run())}
      {btn('link', 'Link', st.link, () => {}, (el) => setLinkAnchor(linkAnchor ? null : el))}
      <span className="rt-sep" />
      {btn('list', 'Aufzählung', st.bullet, () => editor.chain().focus().toggleBulletList().run())}
      {btn('listOrdered', 'Nummerierte Liste', st.ordered, () => editor.chain().focus().toggleOrderedList().run())}
      {btn('checklist', 'Checkliste', st.task, () => editor.chain().focus().toggleTaskList().run())}
      {btn('minus', 'Trennlinie', false, () => editor.chain().focus().setHorizontalRule().run())}
      <span className="rt-spacer" />
      {btn(expanded ? 'close' : 'expand', expanded ? 'Verkleinern (Esc)' : 'Erweitern', false, onToggleExpand)}
      {linkAnchor && <LinkPopover editor={editor} anchor={linkAnchor} initial={st.href} onClose={() => setLinkAnchor(null)} />}
    </div>
  );
}

/**
 * Klick außerhalb schließt das Popover. Floating selbst ignoriert Klicks innerhalb von
 * Dialogen (z. B. im Ziel-Dialog) – darum hier zusätzlich.
 */
function useDismiss(anchor: HTMLElement | null, close: () => void) {
  const cb = useRef(close);
  cb.current = close;
  useEffect(() => {
    if (!anchor) return;
    const h = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.rt-floating') && !anchor.contains(t)) cb.current();
    };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [anchor]);
}

/** Kleines Eingabe-Popover für Links (statt window.prompt) */
function LinkPopover({ editor, anchor, initial, onClose }: { editor: Editor; anchor: HTMLElement; initial: string; onClose: () => void }) {
  const [url, setUrl] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);
  // autoFocus reicht nicht: Floating ist im ersten Frame noch unsichtbar (wird erst positioniert)
  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(id);
  }, []);
  const apply = () => {
    const v = url.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!v) chain.unsetLink().run();
    else {
      // ohne Schema (z. B. "example.com") https:// ergänzen
      const href = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
      if (editor.state.selection.empty && !editor.isActive('link')) {
        // keine Auswahl: die URL selbst als verlinkten Text einfügen
        chain.insertContent({ type: 'text', text: v, marks: [{ type: 'link', attrs: { href } }] }).run();
      } else chain.setLink({ href }).run();
    }
    onClose();
  };
  return (
    <Floating anchor={anchor} open onClose={onClose} width={300} className="rt-floating">
      <form
        className="rt-link"
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
      >
        <input
          ref={inputRef}
          className="input"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-label="Link-Adresse"
        />
        <button type="submit" className="btn btn-primary" disabled={!url.trim() && !initial}>
          {url.trim() || !initial ? 'Setzen' : 'Entfernen'}
        </button>
      </form>
    </Floating>
  );
}
