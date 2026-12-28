// ============================================================================
// READ A MENU
// A photo of a drinks menu, or its text, becomes a list of drinks with a best guess at
// the amounts. This screen loads on its own when it is opened, so the rest of the app
// starts as fast as before.
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { Empty, Icon, Page, tintOf, toast } from '../components/ui';
import { inSentence } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import type { GarnishArt, IngredientId, Line, Recipe } from '../data/types';
import { dropCameraPhotos, isNative, tap } from '../lib/device';
import { guess, type Guess } from '../lib/guess';
import { readMenu, type MenuDrink } from '../lib/menuText';
import { finishRecipe } from '../lib/own';
import { NotAPicture, readPhoto, type Progress } from '../lib/reader';
import { listWords } from '../lib/steps';
import { formatLine } from '../lib/units';
import { go } from '../state/router';
import { plainName } from '../lib/names';
import { actions, newName, useRecipes, useSettings } from '../state/store';
import { startDraft } from '../state/draft';

/** The last menu stays while the app is open, so Back from a recipe returns to it. */
let lastText = '';
/** Drink on a menu -> own recipe made from it, even if that was changed since. */
const kept = new Map<string, string>();
const parts = (lines: Line[]): string => lines.map((l) => l.id).sort().join();
/** Two bars may use one name for different drinks, so the ingredients count too. */
const keyOf = (drink: MenuDrink, result: Guess): string => `${drink.name}: ${parts(result.lines)}`;

// --- Wording --------------------------------------------------------------------
type Sure = 'Likely' | 'Good guess' | 'Rough guess';
function sureOf({ how, plus }: Guess, unknown: number): Sure {
  const level = (how === 'ratio' ? 2 : how === 'swap' || plus ? 1 : 0) + (unknown ? 1 : 0);
  return level === 0 ? 'Likely' : level === 1 ? 'Good guess' : 'Rough guess';
}

function Reason({ guess: { how, like, swap, plus, family, added } }: { guess: Guess }) {
  const link = like && <a href={`#/drink/${like.id}`}>{like.name}</a>;
  if (how === 'name') return <>The menu gives only the name, so this is the {link} from this app.</>;
  if (how === 'swap' && swap) return <>A {link} with {inSentence(swap.in)} in place of {inSentence(swap.out)}.</>;
  if (how === 'same') return <>The same parts as the {link}{plus && <>, plus {inSentence(plus)}</>}.</>;
  return <>Built on the usual amounts for a {family}.{added && ` We added ${inSentence(added)}, which menus often leave out.`}</>;
}

/** Decoration for a drink nobody has drawn: whatever fits its ingredients. */
const TOPPINGS: [IngredientId, GarnishArt, string][] = [['mint', 'mint', 'Mint sprig'], ['basil', 'basil', 'Basil leaf'], ['cucumber', 'cucumber', 'Cucumber slice'], ['rosemary', 'rosemary', 'Rosemary sprig'], ['pineapple-juice', 'pineapple', 'Pineapple wedge'], ['espresso', 'beans', 'Coffee beans'], ['grapefruit-juice', 'grapefruit', 'Grapefruit slice'], ['lime-juice', 'lime', 'Lime wheel'], ['lemon-juice', 'lemon', 'Lemon wheel']];

/** The app's own recipe, when the guess is exactly that. Then there is nothing to save. */
const known = ({ how, plus, lines, like }: Guess): Recipe | undefined => (how === 'name' || (how === 'same' && !plus && lines.every((l) => like!.lines.some((x) => x.id === l.id))) ? like : undefined);

/** The app's drink this is a version of: one with the same name, or with exactly the same recipe. */
const original = (name: string, result: Guess): Recipe | undefined => RECIPES.find((r) => [r.name, ...(r.aka ?? [])].some((n) => plainName(n) === plainName(name))) ?? known(result);

/** The guess as a recipe that can be edited or saved. */
function draftOf({ name, rim }: MenuDrink, result: Guess): Partial<Recipe> {
  const { lines, method, style, glass, ice, colors, like, how } = result;
  const from = original(name, result)?.id;
  const top = TOPPINGS.find(([id]) => lines.some((l) => l.id === id));
  const [art, garnish] = like ? [like.art, like.garnish] : top ? [top[1], top[2]] : ['peel' as const, 'Orange twist'];
  return {
    name, lines, method, style, glass, ice, colors, art, garnish,
    ...(from ? { from } : {}),
    ...(lines.some((l) => l.id === 'egg-white') ? { foam: true } : {}),
    ...(rim ? { rim } : like?.rim ? { rim: like.rim } : {}),
    blurb: `A best guess from a menu${how === 'ratio' ? '' : `, based on the ${like!.name}`}. The bar’s own recipe may differ.`,
  };
}

// --- The photo while it is read -----------------------------------------------------
function Preview({ picture }: { picture: HTMLCanvasElement }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => frame.current?.replaceChildren(picture), [picture]);
  return <div className="scan" role="img" aria-label="Your photo of the menu" ref={frame} />;
}

// --- One drink --------------------------------------------------------------------

/** Saves guesses as own recipes, which can be edited like any other. */
function keep(found: { drink: MenuDrink; result: Guess }[]): void {
  const made = found.flatMap(({ drink, result }) => {
    const recipe = finishRecipe(draftOf(drink, result), result.lines);
    if (!recipe) return [];
    kept.set(keyOf(drink, result), recipe.id);
    return [actions.saveRecipe(recipe)];
  });
  if (!made.length) return toast('Could not save this drink');
  tap();
  toast(made.length === 1 ? `Saved as ${made[0]!.name}` : `${made.length} drinks saved`, { label: 'Undo', run: () => made.forEach((r) => actions.deleteRecipe(r.id)) });
}

function Result({ drink, result, mine }: { drink: MenuDrink; result: Guess; mine: Recipe | undefined }) {
  const { units } = useSettings();
  const draft = draftOf(drink, result);
  const open = mine ?? known(result);
  const edit = () => {
    if (mine) return go(`/edit/${mine.id}`);
    startDraft({ ...draft, name: newName(drink.name) }, (id) => kept.set(keyOf(drink, result), id));
    go('/edit/new');
  };
  const sure = sureOf(result, drink.unknown.length);
  return (
    <li style={tintOf(result.colors[Math.floor(result.colors.length / 2)]!)}>
      <DrinkArt glass={result.glass} ice={result.ice} colors={result.colors} art={draft.art} foam={draft.foam} rim={draft.rim} />
      <div>
        <div className="result-head"><h3>{drink.name}</h3><span className="tag" data-sure={sure}>{mine ? 'Saved' : sure}</span></div>
        <p className="amounts">{result.lines.map((l) => <span key={l.id}><b>{formatLine(l, units)}</b> {inSentence(l.id)}</span>)}</p>
        <p className="small"><Reason guess={result} />{drink.unknown.length > 0 && <> Not counted: {listWords(drink.unknown)}.</>}</p>
        <div className="inline">
          {open ? <a className="button" href={`#/drink/${open.id}`}>Open recipe</a> : <button type="button" className="button primary" onClick={() => keep([{ drink, result }])}><Icon name="plus" />Save</button>}
          <button type="button" className="button" onClick={edit}><Icon name="edit" />Edit</button>
        </div>
      </div>
    </li>
  );
}

// --- The screen -------------------------------------------------------------------
export default function ScanPage() {
  const recipes = useRecipes();
  const [text, setText] = useState(lastText);
  const [typing, setTyping] = useState(false);
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState('');
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => { lastText = text; }, [text]);
  useEffect(() => {
    void dropCameraPhotos(); // one may be left if the app was closed while reading
    return () => stop.current?.abort();
  }, []);

  const results = useMemo(() => readMenu(text, recipes.filter((r) => !r.custom)).flatMap((drink) => {
    const result = guess(drink, recipes.filter((r) => !r.custom));
    return result ? [{ drink, result }] : [];
  }), [text, recipes]);

  /** The own recipe made from a drink on this menu, now or on an earlier visit. */
  const mineOf = (drink: MenuDrink, result: Guess) =>
    recipes.find((r) => r.custom && r.id === kept.get(keyOf(drink, result))) ?? recipes.find((r) => r.custom && [drink.name, `My ${drink.name}`].includes(r.name) && parts(r.lines) === parts(result.lines));
  const fresh = results.filter(({ drink, result }) => !mineOf(drink, result) && !known(result));

  const restart = () => {
    setText('');
    setTyping(false);
    setProblem('');
  };
  const read = async (file: File | undefined) => {
    if (!file) return;
    restart();
    const control = new AbortController();
    stop.current = control;
    try {
      const found = await readPhoto(file, setPicture, setProgress, control.signal);
      setText(found.trim());
      if (!found.trim()) setProblem('No words found. Fill the picture with the menu, hold the phone steady and avoid glare.');
    } catch (error) {
      if (control.signal.aborted) return;
      setProblem(error instanceof NotAPicture ? 'This file is not a picture this device can open.' : navigator.onLine ? 'The photo could not be read on this device. You can type or paste the menu instead.' : 'The text reader is not on this device yet. Connect to the internet once, or type the menu.');
    } finally {
      void dropCameraPhotos();
      if (stop.current === control) {
        setProgress(null);
        setPicture(null);
      }
    }
  };
  const cancel = () => {
    stop.current?.abort();
    stop.current = null;
    setProgress(null);
    setPicture(null);
  };
  const choose = (input: HTMLInputElement) => {
    void read(input.files?.[0]);
    input.value = ''; // so the same photo can be chosen again
  };

  const words = (
    <label className="field"><span>{typing ? 'The menu, one drink after another' : 'Fix the text'}</span>
      <textarea className="menu-text" rows={typing ? 10 : 8} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Garden Party\ngin, elderflower, cucumber, lemon, soda'} spellCheck={false} />
    </label>
  );
  const buttons = (
    <div className="inline">
      <button type="button" className="button primary" onClick={() => camera.current?.click()}><Icon name="camera" />Take a photo</button>
      <button type="button" className="button" onClick={() => album.current?.click()}>Choose a photo</button>
      {!typing && !text && <button type="button" className="button quiet" onClick={() => setTyping(true)}>Type it in</button>}
    </div>
  );

  return (
    <Page title="Read a menu" back actions={text && !progress ? <button type="button" className="button quiet" onClick={restart}>Start over</button> : undefined}>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of a menu" onChange={(e) => choose(e.target)} />
      <input ref={album} type="file" accept="image/*" hidden aria-label="Choose a photo of a menu" onChange={(e) => choose(e.target)} />

      {progress ? (
        <div className="reading">
          {picture && <Preview picture={picture} />}
          <p aria-live="polite">{progress.step === 'loading' ? 'Getting the text reader ready' : 'Reading the menu'}</p>
          <progress max={1} value={progress.step === 'reading' ? progress.part : undefined} aria-label="Progress" />
          <button type="button" className="button" onClick={cancel}>Cancel</button>
        </div>
      ) : (
        <div className="scan-page">
          {!text && <p className="lead">Photograph a drinks menu and get a best guess at how to make each drink.</p>}
          {!results.length && buttons}
          {problem && <p className="problem" role="alert">{problem}</p>}
          {!text && !typing && (
            <ul className="tips">
              <li>Printed menus work best. Handwriting and fancy lettering often fail.</li>
              <li>Fill the picture with the menu, hold the phone flat above it and avoid glare.</li>
              <li>{isNative ? 'It works offline.' : 'The first photo downloads the text reader, about 4 MB. After that it works offline.'} Your photo stays on this device and is not saved.</li>
            </ul>
          )}
          {typing && words}
          {results.length > 0 && (
            <section>
              <div className="section-head"><h2>{results.length === 1 ? '1 drink' : `${results.length} drinks`}</h2>{fresh.length > 1 && <button type="button" className="text-button" onClick={() => keep(fresh)}><Icon name="plus" />Save all{fresh.length < results.length && ` ${fresh.length} new`}</button>}</div>
              <p className="small">Menus rarely say how much of anything goes in, so these are starting points, not the bar’s own recipes. Save one to keep it, or edit any amount.</p>
              <ul className="results">{results.map(({ drink, result }, i) => <Result key={`${i}-${drink.name}`} drink={drink} result={result} mine={mineOf(drink, result)} />)}</ul>
            </section>
          )}
          {text && !results.length && <Empty title="No drinks found yet">{typing ? 'Write each drink’s name, then its ingredients on the next line.' : 'Check the text below. Each drink needs its name on one line and its ingredients on the next.'}</Empty>}
          {text && !typing && (results.length ? <details><summary>Something wrong? Fix the text</summary>{words}</details> : words)}
          {results.length > 0 && buttons}
        </div>
      )}
    </Page>
  );
}
