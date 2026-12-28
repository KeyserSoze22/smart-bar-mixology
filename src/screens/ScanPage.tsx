// ============================================================================
// READ A MENU OR A RECIPE
// Photos or a PDF of a drinks menu, or its text, become a list of drinks with a best guess
// at the amounts. A printed recipe is recognized by itself and keeps its own amounts. The
// other half of this tab, photos of bottles, is in components/BottleScan.tsx. This screen
// loads on its own when it is opened, so the rest of the app starts as fast as before.
// ============================================================================
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import BarTips from '../components/BarTips';
import BottleScan from '../components/BottleScan';
import { DrinkArt } from '../components/DrinkArt';
import { Preview } from '../components/Preview';
import { Choice, Empty, Icon, Page, tintOf, toast } from '../components/ui';
import { inSentence } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import type { GarnishArt, IngredientId, Line, Recipe } from '../data/types';
import { dropCameraPhotos, isNative, tap } from '../lib/device';
import { guess, type Guess } from '../lib/guess';
import { readMenu, type MenuDrink } from '../lib/menuText';
import { combine, gapsIn, isDoubtful, type ReadLine } from '../lib/merge';
import { finishRecipe, FROM_MENU } from '../lib/own';
import { LockedPdf } from '../lib/pdf';
import { NotAPicture, readMenuFiles, type Progress, type Tip } from '../lib/reader';
import { readRecipes, type PrintedRecipe } from '../lib/recipeText';
import { listWords } from '../lib/steps';
import { formatLine } from '../lib/units';
import { go, swap } from '../state/router';
import { plainName } from '../lib/names';
import { actions, newName, useRecipes, useSettings } from '../state/store';
import { useTaste } from '../state/taste';
import { startDraft } from '../state/draft';

/** A made-up menu, to see what this does without having one at hand. */
const EXAMPLE = `Garden Party 13
gin, elderflower, cucumber, lemon, soda

Smoke Signal 15
mezcal, grapefruit, lime, agave

Velvet Hour 14
bourbon, amaro, sweet vermouth, orange bitters

Harvest Moon 15
apple brandy, lemon, honey, cinnamon`;
/** Both sides of a menu and a few pages more. */
const MOST_FILES = 8;

/** The last menu stays while the app is open, so Back from a recipe returns to it. */
let lastLines: ReadLine[] = [];
/** The text after a change by hand. A line that is new was typed, so it is right. */
function edited(text: string, before: ReadLine[]): ReadLine[] {
  const sure = new Map(before.map((l) => [l.text, l.sure]));
  return text.trim() ? text.split('\n').map((line) => ({ text: line, sure: sure.get(line) ?? 1 })) : [];
}
const TIPS: Record<Tip, string> = {
  closer: 'Go closer this time, so the letters are larger. Part of the menu is enough.',
  light: 'Find more light if you can.',
  steady: 'Go close, hold the phone flat above it and keep it still.',
};
/** Drink on a menu -> own recipe made from it, even if that was changed since. */
const kept = new Map<string, string>();
const parts = (lines: Line[]): string => lines.map((l) => l.id).sort().join();
/** Two bars may use one name for different drinks, so the ingredients count too. */
const keyOf = (drink: MenuDrink, result: Guess): string => `${drink.name}: ${parts(result.lines)}`;

// --- Wording --------------------------------------------------------------------
type Sure = 'As printed' | 'Likely' | 'Good guess' | 'Rough guess';
function sureOf({ how, plus }: Guess, unknown: number): Sure {
  if (how === 'printed') return 'As printed';
  const level = (how === 'ratio' ? 2 : how === 'swap' || plus ? 1 : 0) + (unknown ? 1 : 0);
  return level === 0 ? 'Likely' : level === 1 ? 'Good guess' : 'Rough guess';
}

function Reason({ guess: { how, like, swap, plus, family, added }, printed }: { guess: Guess; printed: PrintedRecipe | undefined }) {
  if (how === 'printed') return <>These are the amounts on the page{printed?.makes ? <>, which makes {printed.makes}. They are shown for one</> : null}.{printed && printed.check.length > 0 && <> Check the {listWords(printed.check.map(inSentence))}: that number was hard to read.</>}</>;
  const link = like && <a href={`#/drink/${like.id}`}>{like.name}</a>;
  if (how === 'name') return <>The menu gives only the name, so this is the {link} from this app.</>;
  if (how === 'swap' && swap) return <>A {link} with {inSentence(swap.in)} in place of {inSentence(swap.out)}.</>;
  if (how === 'same') return <>The same parts as the {link}{plus && <>, plus {inSentence(plus)}</>}.</>;
  return <>Built on the usual amounts for a {family}.{added && ` We added ${inSentence(added)}, which menus often leave out.`}</>;
}

/** Decoration for a drink nobody has drawn: whatever fits its ingredients. */
const TOPPINGS: [IngredientId, GarnishArt, string][] = [['mint', 'mint', 'Mint sprig'], ['basil', 'basil', 'Basil leaf'], ['cucumber', 'cucumber', 'Cucumber slice'], ['rosemary', 'rosemary', 'Rosemary sprig'], ['pineapple-juice', 'pineapple', 'Pineapple wedge'], ['espresso', 'beans', 'Coffee beans'], ['grapefruit-juice', 'grapefruit', 'Grapefruit slice'], ['lime-juice', 'lime', 'Lime wheel'], ['lemon-juice', 'lemon', 'Lemon wheel']];

/** Pictures for a garnish that is printed in words. */
const ART_WORDS: [RegExp, GarnishArt][] = [[/twist|peel|zest/i, 'peel'], [/mint/i, 'mint'], [/basil/i, 'basil'], [/rosemary/i, 'rosemary'], [/cucumber/i, 'cucumber'], [/pineapple/i, 'pineapple'], [/strawberr/i, 'strawberry'], [/berr/i, 'berry'], [/cherr/i, 'cherry'], [/olive|onion/i, 'olive'], [/grapefruit/i, 'grapefruit'], [/lime/i, 'lime'], [/lemon/i, 'lemon'], [/orange/i, 'orange'], [/bean/i, 'beans'], [/cinnamon stick/i, 'cinnamon'], [/nutmeg|cocoa|cinnamon|dust/i, 'dust']];

/** The app's own recipe, when the guess is exactly that. Then there is nothing to save. */
const known = ({ how, plus, lines, like }: Guess): Recipe | undefined => (how === 'name' || (how === 'same' && !plus && lines.every((l) => like!.lines.some((x) => x.id === l.id))) ? like : undefined);

/** The app's drink this is a version of: one with the same name, or with exactly the same recipe. */
const original = (name: string, result: Guess): Recipe | undefined => RECIPES.find((r) => [r.name, ...(r.aka ?? [])].some((n) => plainName(n) === plainName(name))) ?? known(result);

/** The guess as a recipe that can be edited or saved. */
function draftOf({ name, rim }: MenuDrink, result: Guess, printed?: PrintedRecipe): Partial<Recipe> {
  const { lines, method, style, glass, ice, colors, like, how } = result;
  const from = original(name, result)?.id;
  const top = TOPPINGS.find(([id]) => lines.some((l) => l.id === id));
  const [art, garnish] = printed ? [ART_WORDS.find(([word]) => word.test(printed.garnish ?? ''))?.[1] ?? 'none', printed.garnish ?? 'None'] : like ? [like.art, like.garnish] : top ? [top[1], top[2]] : ['peel' as const, 'Orange twist'];
  return {
    name, lines, method, style, glass, ice, colors, art, garnish,
    ...(from ? { from } : {}),
    ...(lines.some((l) => l.id === 'egg-white') ? { foam: true } : {}),
    ...(rim ? { rim } : like?.rim ? { rim: like.rim } : {}),
    blurb: printed ? 'From a printed recipe.' : `${FROM_MENU}${how === 'ratio' ? '' : `, based on the ${like!.name}`}. The bar’s own recipe may differ.`,
  };
}

// --- One drink --------------------------------------------------------------------

interface Found {
  drink: MenuDrink;
  result: Guess;
  doubtful: boolean;
  /** Set when it is a printed recipe. */
  printed?: PrintedRecipe;
}
/** Saves them as own recipes, which can be edited like any other. */
function keep(found: Found[]): void {
  const made = found.flatMap(({ drink, result, printed }) => {
    const recipe = finishRecipe(draftOf(drink, result, printed), result.lines);
    if (!recipe) return [];
    kept.set(keyOf(drink, result), recipe.id);
    return [actions.saveRecipe(recipe)];
  });
  if (!made.length) return toast('Could not save this drink');
  tap();
  toast(made.length === 1 ? `Saved as ${made[0]!.name}` : `${made.length} drinks saved`, { label: 'Undo', run: () => made.forEach((r) => actions.deleteRecipe(r.id)) });
}

function Result({ drink, result, printed, mine, doubtful, like }: Found & { mine: Recipe | undefined; like: string | undefined }) {
  const { units } = useSettings();
  const draft = draftOf(drink, result, printed);
  const open = mine ?? known(result);
  const tipsFor = open ?? finishRecipe(draft, result.lines);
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
        {like && <p className="for-you"><Icon name="star" />Probably your taste, like the {like}</p>}
        <p className="amounts">{result.lines.map((l) => <span key={l.id}><b>{formatLine(l, units)}</b> {inSentence(l.id)}</span>)}</p>
        {doubtful && <p className="small doubt">Hard to read, so check the name and the ingredients.</p>}
        <p className="small"><Reason guess={result} printed={printed} />{drink.unknown.length > 0 && <> Not counted: {listWords(drink.unknown)}.</>}</p>
        <div className="inline">
          {open ? <a className="button" href={`#/drink/${open.id}`}>Open recipe</a> : <button type="button" className="button primary" onClick={() => keep([{ drink, result, doubtful, printed }])}><Icon name="plus" />Save</button>}
          <button type="button" className="button" onClick={edit}><Icon name="edit" />Edit</button>
        </div>
        {tipsFor && <BarTips recipe={tipsFor} fromMenu={!printed} />}
      </div>
    </li>
  );
}

// --- The screen -------------------------------------------------------------------
/** The two things this tab reads. */
export default function ScanPage({ view }: { view: string }) {
  const what = <Choice label="What to read" value={view === 'bottles' ? 'bottles' : 'menu'} options={[['menu', 'Menu or recipe'], ['bottles', 'My bottles']]} onChange={(next) => swap(next === 'bottles' ? '/scan/bottles' : '/scan')} />;
  return view === 'bottles' ? <BottleScan>{what}</BottleScan> : <MenuScan>{what}</MenuScan>;
}

function MenuScan({ children }: { children: ReactNode }) {
  const recipes = useRecipes();
  const [lines, setLines] = useState(lastLines);
  const text = lines.map((l) => l.text).join('\n');
  const setText = (now: string) => setLines((before) => edited(now, before));
  const [typing, setTyping] = useState(false);
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState('');
  const [over, setOver] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => { lastLines = lines; }, [lines]);
  useEffect(() => {
    void dropCameraPhotos(); // one may be left if the app was closed while reading
    return () => stop.current?.abort();
  }, []);

  const { results, gaps } = useMemo(() => {
    const own = recipes.filter((r) => !r.custom);
    const text = lines.map((l) => l.text).join('\n');
    // A page with recipes is not a menu, so what is between them is no drink.
    const printed = readRecipes(text, own);
    if (printed.length) {
      const results = printed.map((p): Found => ({ drink: p.drink, result: p.result, printed: p, doubtful: isDoubtful(p.drink, lines) || p.check.length > 0 }));
      return { results, gaps: results.filter((r) => r.doubtful).map((r) => r.drink.name) };
    }
    const drinks = readMenu(text, own);
    const results: Found[] = drinks.flatMap((drink) => {
      const result = guess(drink, own);
      return result ? [{ drink, result, doubtful: isDoubtful(drink, lines) }] : [];
    });
    return { results, gaps: gapsIn(drinks, lines) };
  }, [lines, recipes]);

  /** The own recipe made from a drink on this menu, now or on an earlier visit. */
  const mineOf = (drink: MenuDrink, result: Guess) =>
    recipes.find((r) => r.custom && r.id === kept.get(keyOf(drink, result))) ?? recipes.find((r) => r.custom && [drink.name, `My ${drink.name}`].includes(r.name) && parts(r.lines) === parts(result.lines));
  const fresh = results.filter(({ drink, result }) => !mineOf(drink, result) && !known(result));

  /** The two or three on this menu that the person would probably like, and why. */
  const taste = useTaste();
  const liked = new Map<MenuDrink, string>();
  if (taste) {
    const guessed = new Map(results.flatMap(({ drink, result, printed }) => { const r = finishRecipe(draftOf(drink, result, printed), result.lines); return r ? [[r, drink] as const] : []; }));
    for (const { recipe, because } of taste.picks([...guessed.keys()], results.length > 5 ? 3 : 1)) liked.set(guessed.get(recipe)!, because!.name);
  }

  const restart = () => {
    setLines([]);
    setTip(null);
    setTyping(false);
    setProblem('');
  };
  /** Reads pages and adds them to what is already there. "Start over" clears it. */
  const read = async (files: File[]) => {
    if (!files.length || progress) return;
    setTyping(false);
    setProblem('');
    const control = new AbortController();
    stop.current = control;
    try {
      const found = await readMenuFiles(files.slice(0, MOST_FILES), setPicture, setProgress, control.signal);
      // A second photo of the same page fills the gaps of the first; another page is added.
      const now = found.pages.reduce(combine, lines);
      setLines(now);
      setTip(found.tip);
      if (!found.pages.flat().length) setProblem('No words found. Fill the picture with the menu, hold the phone steady and avoid glare.');
      else if (lines.length) {
        const more = readMenu(now.map((l) => l.text).join('\n'), recipes).length - results.length;
        const filled = gaps.length - gapsIn(readMenu(now.map((l) => l.text).join('\n'), recipes), now).length;
        toast(more > 0 ? `${more === 1 ? '1 more drink' : `${more} more drinks`} found` : filled > 0 ? 'The gaps are filled' : now.map((l) => l.text).join('\n') === text ? 'Nothing new in that photo' : 'Some lines are clearer now');
      }
    } catch (error) {
      if (control.signal.aborted) return;
      setProblem(error instanceof LockedPdf ? 'This PDF is locked with a password. Take screenshots of it and choose those.' : error instanceof NotAPicture ? 'This device cannot open that file. Use a picture or a PDF, or take a screenshot of it.' : navigator.onLine ? 'The menu could not be read on this device. You can type or paste it instead.' : 'The text reader is not on this device yet. Connect to the internet once, or type the menu.');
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
    void read([...(input.files ?? [])]);
    input.value = ''; // so the same photo can be chosen again
  };

  // --- Paste and drop, for people at a computer
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length) {
      event.preventDefault();
      return void read(files);
    }
    if (event.target instanceof HTMLTextAreaElement || progress) return;
    const copied = event.clipboardData?.getData('text/plain').trim();
    if (copied) setText(text ? `${text}\n\n${copied}` : copied);
  });
  const onDrag = useEffectEvent((event: DragEvent) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault(); // or the browser would leave the app to show the file
    setOver(event.type === 'dragover' && !progress);
    if (event.type === 'drop') void read([...event.dataTransfer.files]);
  });
  useEffect(() => {
    const control = new AbortController();
    document.addEventListener('paste', (event) => onPaste(event), { signal: control.signal });
    for (const type of ['dragover', 'dragleave', 'drop'] as const) document.addEventListener(type, (event) => onDrag(event), { signal: control.signal });
    return () => control.abort();
  }, []);

  const words = (
    <label className="field"><span>{typing ? 'The menu, one drink after another' : 'Fix the text'}</span>
      <textarea className="menu-text" rows={typing ? 10 : 8} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Garden Party\ngin, elderflower, cucumber, lemon, soda'} spellCheck={false} />
    </label>
  );
  const buttons = (
    <div className="inline">
      <button type="button" className="button primary" onClick={() => camera.current?.click()}><Icon name="camera" />Take a photo</button>
      <button type="button" className="button" onClick={() => album.current?.click()}>Choose photos or a PDF</button>
    </div>
  );
  const pages = progress?.pages ?? 1;
  /** Asks for a second photo when the first left doubts. Checked is checked: then it stops asking. */
  const settle = () => {
    setLines(lines.map((line) => ({ ...line, sure: 1 })));
  };
  const askAgain = tip && gaps.length > 0 && (
    <section className="ask" role="status">
      <h2>{gaps.length === 1 ? 'One drink was hard to read' : gaps.length > 2 && gaps.length > results.length / 3 ? 'This photo was hard to read' : `${gaps.length} drinks were hard to read`}</h2>
      <p>Not sure about {gaps.length > 3 ? `${gaps.slice(0, 3).join(', ')} and ${gaps.length - 3} more` : listWords(gaps)}. A second photo of the menu fills the gaps. {TIPS[tip]}</p>
      <div className="inline">
        <button type="button" className="button primary" onClick={() => camera.current?.click()}><Icon name="camera" />Take a second photo</button>
        <button type="button" className="button" onClick={() => album.current?.click()}>Choose one</button>
        <button type="button" className="text-button" onClick={settle}>It looks right</button>
      </div>
    </section>
  );

  return (
    <Page title="Scan" actions={text && !progress ? <button type="button" className="button quiet" onClick={restart}>Start over</button> : undefined}>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of a menu" onChange={(e) => choose(e.target)} />
      <input ref={album} type="file" accept="image/*,application/pdf,.pdf" multiple hidden aria-label="Choose photos or a PDF of a menu" onChange={(e) => choose(e.target)} />

      {!progress && !text && children}
      {progress ? (
        <div className="reading">
          {picture && <Preview picture={picture} of="menu" />}
          <p aria-live="polite">{progress.step === 'loading' ? 'Getting the reader ready' : pages > 1 ? `Reading page ${progress.page} of ${pages}` : 'Reading the menu'}</p>
          <progress max={1} value={progress.step === 'reading' ? ((progress.page ?? 1) - 1 + progress.part) / pages : undefined} aria-label="Progress" />
          <button type="button" className="button" onClick={cancel}>Cancel</button>
        </div>
      ) : (
        <div className="scan-page">
          {!text && !typing ? (
            <section className="finder" data-over={over || undefined}>
              <Icon name="camera" />
              <p className="lead">Photograph a drinks menu for a best guess at each drink, or a printed recipe to keep it.</p>
              {buttons}
              <p className="small with-mouse">You can also drop a file here, or paste a screenshot.</p>
              <div className="inline">
                <button type="button" className="text-button" onClick={() => setTyping(true)}>Type it in</button>
                <button type="button" className="text-button" onClick={() => setText(EXAMPLE)}>Try an example</button>
              </div>
            </section>
          ) : !results.length && buttons}
          {problem && <p className="problem" role="alert">{problem}</p>}
          {!text && !typing && (
            <ul className="tips">
              <li>Recipe cards and book pages keep the amounts that are printed on them.</li>
              <li>Print works best. Dim light, shadows and a tilted page are fine. Handwriting often fails.</li>
              <li>Is the menu on a website? Save its PDF or take a screenshot, then choose it here.</li>
              <li>{isNative ? 'It works offline.' : 'The first time downloads the reader, about 5 MB. After that it works offline.'} Your photos and files stay on this device and are not saved.</li>
            </ul>
          )}
          {typing && words}
          {askAgain}
          {results.length > 0 && (
            <section>
              <div className="section-head"><h2>{results.length === 1 ? '1 drink' : `${results.length} drinks`}</h2>{fresh.length > 1 && <button type="button" className="text-button" onClick={() => keep(fresh)}><Icon name="plus" />Save all{fresh.length < results.length && ` ${fresh.length} new`}</button>}</div>
              <p className="small">{results[0]!.printed ? 'Read from the page, with its own amounts. Compare them with the page, then save.' : 'Menus rarely say how much of anything goes in, so these are starting points, not the bar’s own recipes. Save one to keep it, or edit any amount.'}</p>
              {results.length > 2 && (liked.size ? <p className="for-you"><Icon name="star" />You would probably like {listWords([...liked.keys()].map((d) => d.name))}</p> : !taste && <p className="small"><a href="#/taste">Rate a few drinks you know</a>, and the app points out which of these you would probably like.</p>)}
              <ul className="results">{results.map((found, i) => <Result key={`${i}-${found.drink.name}`} {...found} mine={mineOf(found.drink, found.result)} like={liked.get(found.drink)} />)}</ul>
            </section>
          )}
          {text && !results.length && <Empty title="No drinks found yet">{typing ? 'Write each drink’s name, then its ingredients on the next line.' : 'Check the text below. Each drink needs its name on one line and its ingredients on the next.'}</Empty>}
          {text && !typing && (results.length ? <details><summary>Something wrong? Fix the text</summary>{words}</details> : words)}
          {results.length > 0 && <section className="more-pages"><h2>Another page, or a clearer photo?</h2><p className="small">Both are added to this list.</p>{buttons}</section>}
        </div>
      )}
    </Page>
  );
}
