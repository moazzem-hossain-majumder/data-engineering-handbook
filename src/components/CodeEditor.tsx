import { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { HighlightStyle, defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { basicSetup } from 'codemirror';
import { sql } from '@codemirror/lang-sql';
import { python } from '@codemirror/lang-python';

const TOKEN_COLOR_MAP: Record<string, string> = {
  '#404740': 'var(--cm-meta)',
  '#708': 'var(--cm-kw)',
  '#219': 'var(--cm-atom)',
  '#164': 'var(--cm-num)',
  '#a11': 'var(--cm-str)',
  '#e40': 'var(--cm-str)',
  '#00f': 'var(--cm-var)',
  '#30a': 'var(--cm-type)',
  '#085': 'var(--cm-type)',
  '#167': 'var(--cm-type)',
  '#256': 'var(--cm-type)',
  '#00c': 'var(--cm-fn)',
  '#940': 'var(--cm-comment)',
  '#f00': 'var(--cm-err)',
};

const accessibleHighlightStyle = HighlightStyle.define(
  defaultHighlightStyle.specs.map((spec) => ({
    ...spec,
    ...(typeof spec.color === 'string' && TOKEN_COLOR_MAP[spec.color]
      ? { color: TOKEN_COLOR_MAP[spec.color] }
      : {}),
  }))
);

interface CodeEditorProps {
  mode: 'sql' | 'python';
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  ariaLabel: string;
  minHeight?: string;
}

const editorTheme = EditorView.theme({
  '&': {
    backgroundColor: 'var(--bg-code)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-strong)',
    borderRadius: 'var(--radius-md)',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.9rem',
  },
  '.cm-content': {
    fontFamily: 'var(--font-mono)',
    padding: '0.65rem 0',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-muted)',
    borderRight: '1px solid var(--border-subtle)',
    fontFamily: 'var(--font-mono)',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--accent-subtle)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--accent-subtle)',
    color: 'var(--text-primary)',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--accent)',
  },
  '&.cm-focused': {
    outline: '2px solid var(--accent)',
    outlineOffset: '1px',
  },
});

export function CodeEditor({
  mode,
  value,
  onChange,
  onRun,
  ariaLabel,
  minHeight = '160px',
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const langCompartmentRef = useRef(new Compartment());

  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const langExt = mode === 'sql' ? sql() : python();

    const state = EditorState.create({
      doc: value,
      extensions: [
        syntaxHighlighting(accessibleHighlightStyle),
        basicSetup,
        langCompartmentRef.current.of(langExt),
        editorTheme,
        EditorView.theme({ '.cm-scroller': { minHeight } }),
        EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onRunRef.current?.();
              return true;
            },
          },
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [mode, ariaLabel, minHeight]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div className="cm-wrapper">
      <div ref={hostRef} />
      <p className="cm-hint">
        Keyboard: <code>Ctrl+Enter</code> (or <code>Cmd+Enter</code>) to run; press <code>Tab</code>{' '}
        to move focus out of the editor.
      </p>
    </div>
  );
}
