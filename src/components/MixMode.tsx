// ============================================================================
// MIXING MODE
// One thing at a time in large letters, for when the phone lies on the counter and your
// hands are wet: first what to set out, then each step, then how it was. The screen
// stays on. Tap the buttons, swipe, or use the arrow keys.
// ============================================================================
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ingredient, inSentence } from '../data/ingredients';
import { VERDICT_LABELS } from '../data/labels';
import type { Recipe, Step } from '../data/types';
import { keepScreenOn, tap } from '../lib/device';
import { formatLine } from '../lib/units';
import type { Verdict } from '../state/saved';
import { useSaved } from '../state/store';
import { StockChips } from './Stock';
import { DrinkArt } from './DrinkArt';
import { Choice, Icon, IconButton, StepTimer, tint } from './ui';

interface Props {
  recipe: Recipe;
  steps: Step[];
  servings: number;
  verdict: Verdict | undefined;
  onRate: (answer: Verdict | 'none') => void;
  onClose: () => void;
}

export function MixMode({ recipe, steps, servings, verdict, onRate, onClose }: Props) {
  const { settings } = useSaved();
  const [at, setAt] = useState(0);
  const [way, setWay] = useState<'on' | 'back'>('on');
  const dialog = useRef<HTMLDialogElement>(null);
  const from = useRef<{ x: number; y: number; on?: boolean } | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const last = steps.length + 1; // 0 is what to set out, the last page is the drink

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  // The screen stays on in here, whatever the setting says for the recipe page.
  const { keepAwake } = settings;
  useEffect(() => {
    keepScreenOn(true);
    return () => keepScreenOn(keepAwake);
  }, [keepAwake]);

  const move = (by: 1 | -1) => {
    if (at + by < 0 || at + by > last) return;
    tap();
    setWay(by > 0 ? 'on' : 'back');
    setAt(at + by);
  };
  /** The page follows the finger, and the edge the next one comes from glows. At either end it only gives a little. */
  const follow = (dx: number, held: boolean) => {
    const end = dx > 0 ? at === 0 : at === last;
    if (page.current) page.current.style.translate = `${end ? dx / 5 : dx}px 0`;
    page.current?.toggleAttribute('data-held', held);
    glow.current?.setAttribute('data-side', dx > 0 ? 'back' : 'next');
    glow.current?.style.setProperty('--shine', String(end ? 0 : Math.min(1, Math.abs(dx) / 120)));
  };
  const drag = (e: PointerEvent) => {
    if (!from.current) return;
    const [dx, dy] = [e.clientX - from.current.x, e.clientY - from.current.y];
    if (!from.current.on && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) from.current = null; // scrolling
    else if (from.current.on || Math.abs(dx) > 10) {
      from.current.on = true;
      follow(dx, true);
    }
  };
  const lift = (e: PointerEvent) => {
    if (!from.current) return;
    const { x, on } = from.current;
    const dx = e.clientX - x;
    from.current = null;
    if (!on) return;
    follow(0, false);
    if (e.type === 'pointerup' && Math.abs(dx) > 45) move(dx < 0 ? 1 : -1);
  };
  const step = steps[at - 1];
  /** What this step pours, so nobody has to go back for an amount. */
  const pours = step ? recipe.lines.filter((l) => step.text.includes(inSentence(l.id))) : [];

  return (
    <dialog
      ref={dialog} className="mix" aria-label={`Mixing ${recipe.name}`} style={tint(recipe)}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}
      onPointerDown={(e) => { from.current = e.isPrimary && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY } : null; }}
      onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift}
    >
      <div ref={glow} className="edge-glow" aria-hidden="true" />
      <header className="page-head">
        <IconButton icon="close" label="Close" onClick={onClose} />
        <h2>{recipe.name}</h2>
      </header>
      <div className="mix-bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={last} aria-valuenow={at}>
        {Array.from({ length: last + 1 }, (_, i) => <i key={i} data-done={i <= at} />)}
      </div>
      <div ref={page} className="mix-page" key={at} data-way={way} aria-live="polite">
        {at === 0 ? (
          <>
            <p className="kicker">Set out{servings > 1 && ` for ${servings} drinks`}</p>
            <ul>{recipe.lines.map((l, i) => <li key={i}><b>{formatLine(l, settings.units, servings)}</b> {ingredient(l.id).name}{l.optional && <small> optional</small>}</li>)}</ul>
            <p className="small mix-hint">Swipe left for each next step</p>
          </>
        ) : step ? (
          <>
            <p className="kicker">Step {at} of {steps.length}</p>
            <p className="mix-step">{step.text}</p>
            {pours.length > 0 && <ul>{pours.map((l, i) => <li key={i}><b>{formatLine(l, settings.units, servings)}</b> {ingredient(l.id).name}</li>)}</ul>}
            {step.seconds && <StepTimer seconds={step.seconds} motion={/shake/i.test(step.text) ? 'shake' : /stir/i.test(step.text) ? 'stir' : 'wait'} onDone={() => settings.goOn && move(1)} />}
          </>
        ) : (
          <>
            <DrinkArt {...recipe} orbit />
            <p className="mix-step">Enjoy your {recipe.name}</p>
            <p className="small">How was it?</p>
            <Choice<Verdict | 'none'> label="How was it?" value={verdict ?? 'none'} options={Object.entries(VERDICT_LABELS) as [Verdict, string][]} onChange={onRate} />
            <StockChips recipe={recipe} />
          </>
        )}
      </div>
      <footer>
        <button type="button" className="button" disabled={at === 0} onClick={() => move(-1)}><Icon name="back" />Back</button>
        {at < last ? <button type="button" className="button primary" autoFocus onClick={() => move(1)}>{at === 0 ? 'Start' : at === steps.length ? 'Finish' : 'Next step'}<Icon name="next" /></button> : <button type="button" className="button primary" onClick={onClose}><Icon name="check" />Done</button>}
      </footer>
    </dialog>
  );
}
