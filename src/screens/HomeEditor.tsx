// ============================================================================
// ARRANGE THE HOME PAGE
// Every widget on a line of its own: drag it by its handle, or tap it to change or remove
// it. "Add a widget" makes a new one. Changes count at once, and each can be undone.
//
// Workflow: this screen only edits the list in the saved data. widgets.ts says what exists,
// Home.tsx draws it.
// ============================================================================
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Choice, Icon, Page, Sheet, Stepper, Switch, toast, useSheet } from '../components/ui';
import type { Recipe } from '../data/types';
import { tap } from '../lib/device';
import { newId } from '../lib/names';
import { FEWEST, groupName, KINDS, LOOKS, MANY, MOST, moved, NOT_IN_ZERO, OTHERS, STANDARD, TILES, TODAY, USUAL_MOST, usualTitle, YOURS, type Kind, type Look, type TileId, type Widget } from '../lib/widgets';
import { useHomeDrinks } from '../state/home';
import { actions, undoPoint, useSaved } from '../state/store';

const drinks = (n: number): string => `${n} ${n === 1 ? 'drink' : 'drinks'}`;

// --- Dragging -------------------------------------------------------------------
interface Drag {
  from: number;
  to: number;
  /** How far the finger has moved, and where each line was when it started. */
  by: number;
  lines: { middle: number; space: number }[];
}
/** This close to the edge of the screen, the page scrolls along. */
const EDGE = 110;

function useDrag(onDrop: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const finger = useRef({ y: 0, start: 0 });
  const dragging = drag !== null;

  const follow = () => {
    const by = finger.current.y + window.scrollY - finger.current.start;
    setDrag((old) => {
      if (!old) return old;
      const held = old.lines[old.from]!;
      // A line gives way once the held one's front edge is past its middle.
      const passed = (middle: number, i: number) => (i > old.from ? held.middle + by + held.space / 2 > middle : held.middle + by - held.space / 2 > middle);
      return { ...old, by, to: old.lines.filter((line, i) => i !== old.from && passed(line.middle, i)).length };
    });
  };
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const scroll = () => {
      const { y } = finger.current;
      const speed = y < EDGE ? y - EDGE : y > window.innerHeight - EDGE ? y - window.innerHeight + EDGE : 0;
      if (speed) {
        window.scrollBy({ top: speed / 9, behavior: 'instant' });
        follow();
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  /** For the handle of one line. */
  const handle = (index: number) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const boxes = [...e.currentTarget.closest('ol')!.children].map((line) => line.getBoundingClientRect());
      const gap = boxes.length > 1 ? boxes[1]!.top - boxes[0]!.bottom : 0;
      finger.current = { y: e.clientY, start: e.clientY + window.scrollY };
      tap();
      setDrag({ from: index, to: index, by: 0, lines: boxes.map((b) => ({ middle: (b.top + b.bottom) / 2 + window.scrollY, space: b.height + gap })) });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!dragging) return;
      finger.current.y = e.clientY;
      follow();
    },
    onPointerUp: () => {
      if (drag && drag.to !== drag.from) onDrop(drag.from, drag.to);
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
  });
  /** Where a line is meanwhile: under the finger, or out of its way. */
  const offset = (index: number): number => {
    if (!drag) return 0;
    const { from, to, by, lines } = drag;
    if (index === from) return by;
    return index > from && index <= to ? -lines[from]!.space : index < from && index >= to ? lines[from]!.space : 0;
  };
  return { dragged: drag?.from ?? -1, handle, offset };
}

// --- What can be set for one widget -----------------------------------------------
interface FieldsProps {
  widget: Widget;
  zero: boolean;
  every: Recipe[];
  of: (word: string) => Recipe[];
  change: (patch: Partial<Widget>) => void;
}

function Fields({ widget: w, zero, every, of, change }: FieldsProps) {
  return (
    <>
      {w.kind === 'drinks' && (
        <label className="field"><span>Which drinks</span>
          <select value={w.of} onChange={(e) => change({ of: e.target.value })}>
            <optgroup label="Yours">{Object.entries(YOURS).map(([word, name]) => <option key={word} value={word}>{name}</option>)}</optgroup>
            {Object.entries(OTHERS).map(([heading, words]) => {
              const some = Object.entries(words).filter(([word]) => !(zero && ['light', 'original'].includes(word)) && of(word).length > 0);
              return some.length > 1 && <optgroup key={heading} label={heading}>{some.map(([word, name]) => <option key={word} value={word}>{name}</option>)}</optgroup>;
            })}
          </select>
          <small>{of(w.of ?? '').length ? drinks(of(w.of ?? '').length) : 'None yet. It shows up on the page as soon as there are some.'}</small>
        </label>
      )}
      {w.kind === 'drink' && (
        <label className="field"><span>Which drink</span>
          <select value={w.drink} onChange={(e) => change({ drink: e.target.value })}>{every.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        </label>
      )}
      {w.kind === 'today' && (
        <label className="field"><span>Choose from</span>
          <select value={w.of} onChange={(e) => change({ of: e.target.value })}>{Object.entries(TODAY).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          {w.of === 'auto' && <small>Until your bar can make three drinks, it can be any drink.</small>}
        </label>
      )}
      {w.kind === 'tiles'
        ? <div>{(Object.entries(TILES) as [TileId, string][]).filter(([id]) => !(zero && NOT_IN_ZERO.includes(id))).map(([id, name]) => <Switch key={id} label={name} checked={(w.tiles ?? []).includes(id)} onChange={(on) => change({ tiles: on ? [...(w.tiles ?? []), id] : (w.tiles ?? []).filter((t) => t !== id) })} />)}</div>
        // Emptied, it goes back to the usual title.
        : <label className="field"><span>Title</span><input value={w.title ?? ''} placeholder={usualTitle(w)} maxLength={40} autoComplete="off" onChange={(e) => change({ title: e.target.value })} /></label>}
      {w.kind === 'drinks' && <>
        <div className="setting"><span>Look</span><Choice<Look> label="Look" value={w.look ?? 'cards'} options={Object.entries(LOOKS) as [Look, string][]} onChange={(look) => change({ look })} /></div>
        <div className="setting"><span>At most</span><Stepper label="Drinks at most" value={w.most ?? USUAL_MOST} min={FEWEST} max={MOST} onChange={(most) => change({ most })} /></div>
      </>}
    </>
  );
}

// --- The screen ---------------------------------------------------------------------
export default function HomeEditor() {
  const { home, settings, favourites, recent } = useSaved();
  const { every, of } = useHomeDrinks();
  const zero = settings.show === 'zero';
  const widgets = home ?? STANDARD;
  const sheet = useSheet();
  /** The widget in the sheet. null offers the kinds to add. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const open = widgets.find((w) => w.id === chosen);
  const title = (w: Widget) => w.title?.trim() || usualTitle(w);

  const set = (next: readonly Widget[]) => actions.setHome([...next]);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= widgets.length) return;
    tap();
    set(moved(widgets, from, to));
    setSaid(`${title(widgets[from]!)} is now number ${to + 1} of ${widgets.length}`);
  };
  const { dragged, handle, offset } = useDrag(move);
  const keys = (index: number) => (e: KeyboardEvent) => {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    move(index, index + by);
  };

  const add = (kind: Kind) => {
    const words = Object.values(OTHERS).flatMap((group) => Object.keys(group));
    const fresh: Widget = {
      id: newId('w', kind),
      kind,
      ...(kind === 'today' ? { of: 'auto' } : {}),
      ...(kind === 'tiles' ? { tiles: ['random', 'can', 'bar', 'list'] as TileId[] } : {}),
      ...(kind === 'drink' ? { drink: [...favourites, ...recent].find((id) => every.some((r) => r.id === id)) ?? every[0]!.id } : {}),
      // A group that is not on the page yet
      ...(kind === 'drinks' ? { of: words.find((word) => !widgets.some((w) => w.of === word) && of(word).length > 1) ?? 'favorites', look: 'cards' as const, most: USUAL_MOST } : {}),
    };
    tap();
    set([...widgets, fresh]);
    setChosen(fresh.id);
  };
  const remove = (w: Widget) => {
    tap();
    const undo = undoPoint('home');
    set(widgets.filter((other) => other.id !== w.id));
    sheet.close();
    toast(`${title(w)} removed`, { label: 'Undo', run: undo });
  };
  const standard = () => {
    const undo = undoPoint('home');
    actions.setHome(null);
    toast('The standard page is back', { label: 'Undo', run: undo });
  };

  const about = (w: Widget): string => {
    if (w.kind === 'drinks') {
      const list = of(w.of ?? '');
      return list.length ? `${w.title?.trim() ? `${groupName(w.of ?? '')}, ` : ''}${drinks(Math.min(list.length, w.most ?? USUAL_MOST))}` : 'Hidden until there are some';
    }
    if (w.kind === 'today') return Object.hasOwn(TODAY, w.of ?? '') ? TODAY[w.of as keyof typeof TODAY] : TODAY.auto;
    if (w.kind === 'drink') return every.find((r) => r.id === w.drink)?.name ?? 'Hidden: this drink is not there';
    if (w.kind === 'tiles') return (w.tiles ?? []).filter((t) => !(zero && NOT_IN_ZERO.includes(t))).map((t) => TILES[t]).join(', ') || 'Hidden: none chosen';
    return KINDS[w.kind].about;
  };
  const kinds = (Object.keys(KINDS) as Kind[]).filter((kind) => MANY.includes(kind) || !widgets.some((w) => w.kind === kind));
  const place = open ? widgets.indexOf(open) : -1;

  return (
    <Page title="Your home page" back>
      <p id="how-to-arrange">Drag a line by its dots to move it. Tap it to change or remove it.</p>
      <ol className="arrange" data-dragging={dragged >= 0 || undefined}>
        {widgets.map((w, i) => (
          <li key={w.id} data-held={i === dragged || undefined} style={offset(i) ? { translate: `0 ${offset(i)}px` } : undefined}>
            <button type="button" className="grip" aria-label={`Move ${title(w)}`} aria-describedby="how-to-keys" onKeyDown={keys(i)} {...handle(i)}><Icon name="grip" /></button>
            <button type="button" className="arrange-open" aria-haspopup="dialog" onClick={() => { setChosen(w.id); sheet.show(); }}><span><b>{title(w)}</b><small>{about(w)}</small></span><Icon name="edit" /></button>
          </li>
        ))}
      </ol>
      <p id="how-to-keys" className="hidden">Press the up and down arrow keys to move it.</p>
      <p className="hidden" role="status">{said}</p>
      <div className="inline">
        <button type="button" className="button primary" aria-haspopup="dialog" onClick={() => { setChosen(null); sheet.show(); }}><Icon name="plus" />Add a widget</button>
        <a className="button" href="#/">See the page</a>
        {home && <button type="button" className="button quiet" onClick={standard}>Standard page</button>}
      </div>

      {sheet.open && (
        <Sheet
          title={open ? title(open) : 'Add a widget'}
          onClose={sheet.close}
          footer={<>{open && <button type="button" className="button quiet" onClick={() => remove(open)}><Icon name="trash" />Remove</button>}<button type="button" className="button primary" onClick={sheet.close}>Done</button></>}
        >
          {open ? <>
            <Fields widget={open} zero={zero} every={every} of={of} change={(patch) => set(widgets.map((w) => (w === open ? { ...w, ...patch } : w)))} />
            <div className="inline">
              <button type="button" className="button" disabled={place <= 0} onClick={() => move(place, place - 1)}>Move up</button>
              <button type="button" className="button" disabled={place >= widgets.length - 1} onClick={() => move(place, place + 1)}>Move down</button>
              <span className="small">{place + 1} of {widgets.length}</span>
            </div>
          </> : kinds.map((kind) => (
            <button key={kind} type="button" className="panel nudge" onClick={() => add(kind)}><Icon name="plus" /><span><b>{KINDS[kind].name}</b><small>{KINDS[kind].about}</small></span></button>
          ))}
        </Sheet>
      )}
    </Page>
  );
}
