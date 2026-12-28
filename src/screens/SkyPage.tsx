// ============================================================================
// YOUR SKY
// A constellation for each style of drink. Every recipe tried lights one star in
// that drink's color, and the picture joins up as it goes.
//
// It counts recipes, never drinks: making something again adds nothing.
// ============================================================================
import { useMemo, useState } from 'react';
import { DiceButton } from '../components/Dice';
import { Empty, Icon, Page, Sheet, useSheet } from '../components/ui';
import { CONSTELLATIONS, pathUpTo, starsAlong } from '../data/constellations';
import { STYLE_LABELS, VERDICT_LABELS } from '../data/labels';
import type { Recipe, Style } from '../data/types';
import { glow } from '../lib/color';
import { useRecipes, useSaved } from '../state/store';

function Constellation({ style, tried, count }: { style: Style; tried: Recipe[]; count: number }) {
  const strokes = CONSTELLATIONS[style];
  const { stars, joined } = useMemo(() => ({ stars: starsAlong(strokes, count), joined: pathUpTo(strokes, tried.length < 2 ? 0 : (tried.length - 1) / (count - 1)) }), [strokes, count, tried.length]);
  // Close neighbors get a smaller glow, so each star stays separate.
  const glowSize = stars.length > 1 ? Math.min(6, Math.max(2.6, Math.hypot(stars[1]![0] - stars[0]![0], stars[1]![1] - stars[0]![1]) * 0.62)) : 6;
  return (
    <svg viewBox="-6 -6 112 112" aria-hidden="true" focusable="false">
      <path className="sky-guide" d={pathUpTo(strokes, 1)} />
      {joined && <path className="sky-joined" d={joined} pathLength="100" />}
      {stars.map(([x, y], i) => {
        const drink = tried[i];
        if (!drink) return <circle key={i} className="sky-star" cx={x} cy={y} r="1" />;
        const color = glow(drink.colors[Math.floor(drink.colors.length / 2)]!);
        return <g key={i} className="sky-lit"><circle cx={x} cy={y} r={glowSize} fill={color} opacity=".6" /><circle cx={x} cy={y} r="1.8" fill="#fff" /></g>;
      })}
    </svg>
  );
}

export default function SkyPage() {
  const recipes = useRecipes();
  const { tried } = useSaved();
  const sheet = useSheet();
  const [chosen, setChosen] = useState<Style>('sour');

  // Recipes in the order they were tried, then the ones still to try, by style.
  const styles = useMemo(() => {
    const order = Object.keys(tried);
    return (Object.keys(CONSTELLATIONS) as Style[])
      .map((style) => {
        const all = recipes.filter((r) => r.style === style);
        const done = all.filter((r) => tried[r.id]).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        return { style, done, rest: all.filter((r) => !tried[r.id]), count: all.length };
      })
      .filter((s) => s.count > 0);
  }, [recipes, tried]);
  const total = styles.reduce((sum, s) => sum + s.done.length, 0);
  const open = styles.find((s) => s.style === chosen);

  return (
    <Page title="Your sky" back actions={<DiceButton />}>
      <p className="lead">{total === 0 ? 'Each recipe you try lights a star.' : total === 1 ? '1 recipe tried.' : `${total} recipes tried.`}</p>
      <div className="sky">
        {styles.map(({ style, done, count }) => (
          <button key={style} type="button" aria-haspopup="dialog" onClick={() => { setChosen(style); sheet.show(); }}>
            <Constellation style={style} tried={done} count={count} />
            <b>{STYLE_LABELS[style]}</b>
            <small>{done.length} of {count} tried</small>
          </button>
        ))}
      </div>
      {total === 0 && <Empty title="An empty sky" action={<a className="button primary" href="#/all">Browse drinks</a>}>Open a drink and say what you thought of it, under “Have you tried it?”.</Empty>}
      <p className="small">One star for each recipe, however often you make it. Zero-proof drinks count the same.</p>

      {sheet.open && open && (
        <Sheet title={STYLE_LABELS[open.style]} onClose={sheet.close} footer={<button type="button" className="button primary" onClick={sheet.close}>Done</button>}>
          <ul className="sky-list">
            {[...open.done, ...open.rest].map((r) => (
              <li key={r.id}>
                {/* Replacing the sheet's own history entry means Back returns to the sky once. */}
                <a href={`#/drink/${r.id}`} onClick={(e) => { e.preventDefault(); window.location.replace(`#/drink/${r.id}`); }}>
                  <Icon name="spark" filled={Boolean(tried[r.id])} />{r.name}{tried[r.id] && <small>{VERDICT_LABELS[tried[r.id]!]}</small>}
                </a>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </Page>
  );
}
