// ============================================================================
// ONE RECIPE
// Picture and numbers first, then ingredients, method, pitcher maths and notes.
// Tapping an ingredient or a step ticks it off while you work.
// ============================================================================
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { Examples } from '../components/brands';
import { CostLine } from '../components/Cost';
import { RandomBar, RandomHistory, SwipeHint, useRandomDeck } from '../components/Dice';
import { MixMode } from '../components/MixMode';
import { RecipeHero } from '../components/RecipeHero';
import { PictureSheet } from '../components/ShareSheet';
import { Versions } from '../components/Versions';
import { BalanceMeter, Choice, DrinkGrid, Empty, Icon, IconButton, Page, RatioBar, Stepper, StepTimer, Switch, tint, toast, useSheet } from '../components/ui';
import { ingredient, inSentence } from '../data/ingredients';
import { VERDICT_LABELS } from '../data/labels';
import { STORIES } from '../data/stories';
import type { Line, Recipe } from '../data/types';
import { batch, canBatch } from '../lib/batch';
import { drawCard } from '../lib/card';
import { isNative, tap } from '../lib/device';
import { HOME_URL } from '../lib/edition';
import { matchRecipe, shelfId } from '../lib/match';
import { similar } from '../lib/search';
import { FROM_MENU } from '../lib/own';
import { oneSwapAway } from '../lib/swaps';
import { analyseRecipe } from '../lib/strength';
import { listWords, stepsFor } from '../lib/steps';
import { stackOf, versionsOf } from '../lib/versions';
import { formatLine, formatVolume, type UnitSystem } from '../lib/units';
import { go } from '../state/router';
import { actions, undoPoint, useDrinks, useRecipes, useSaved, useSetOf } from '../state/store';
import type { Verdict } from '../state/saved';
import { useTaste } from '../state/taste';

const AboutIngredients = lazy(() => import('../components/AboutIngredients'));
const BarTips = lazy(() => import('../components/BarTips'));

/** Ticks for one kind of row. They reset when you leave the recipe. */
function useTicks(): [ReadonlySet<number>, (i: number) => void, () => void] {
  const [ticks, setTicks] = useState<ReadonlySet<number>>(new Set());
  const toggle = (i: number) => {
    tap();
    setTicks((old) => {
      const next = new Set(old);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  };
  return [ticks, toggle, () => setTicks(new Set())];
}

/** Plain text for sharing: easy to read in any message app. */
function recipeText(recipe: Recipe, units: UnitSystem, servings: number): string {
  const lines = recipe.lines.map((l) => `${formatLine(l, units, servings)} ${ingredient(l.id).name}${l.optional ? ' (optional)' : ''}`);
  const steps = stepsFor(recipe).map((s, i) => `${i + 1}. ${s.text}`);
  const link = recipe.custom ? '' : `\n\n${HOME_URL}#/drink/${recipe.id}`;
  return `${recipe.name}${servings > 1 ? ` (${servings} drinks)` : ''}\n\n${lines.join('\n')}\n\n${steps.join('\n')}${link}`;
}

const WHEN: Partial<Record<NonNullable<Line['when']>, string>> = { muddle: 'muddled', top: 'to top', float: 'floated', sink: 'poured in to sink', rinse: 'to rinse the glass', side: 'on the side' };

/** Saves shortly after you stop typing, and at once when you leave. */
function NoteBox({ id, note }: { id: string; note: string }) {
  const [text, setText] = useState(note);
  const latest = useRef(note);
  const save = () => {
    if (latest.current !== note) actions.setNote(id, latest.current);
  };
  useEffect(() => {
    if (text === note) return;
    const timer = setTimeout(() => actions.setNote(id, text), 600);
    return () => clearTimeout(timer);
  }, [id, note, text]);
  return <textarea id="note" rows={3} maxLength={2000} value={text} placeholder="What you changed, or who liked it" onChange={(e) => { latest.current = e.target.value; setText(e.target.value); }} onBlur={save} />;
}

export function RecipePage({ id, random = false }: { id: string; random?: boolean }) {
  const recipes = useRecipes();
  const saved = useSaved();
  const have = useSetOf(saved.have);
  // A drink already on the list opens at the size you planned.
  const [servings, setServings] = useState(() => saved.menu.find((m) => m.id === id)?.servings ?? saved.settings.servings);
  const [ingredientsDone, tickIngredient, clearIngredients] = useTicks();
  const [stepsDone, tickStep, clearSteps] = useTicks();

  const sharing = useSheet();
  const history = useSheet();
  const mixing = useSheet();
  const explaining = useSheet();
  const deck = useRandomDeck(id, random);
  const [finished, setFinished] = useState(0); // counts, so finishing again sends another comet

  const recipe = recipes.find((r) => r.id === id);
  const drinks = useDrinks();
  const personal = useTaste();
  const exists = Boolean(recipe);
  useEffect(() => {
    if (exists) actions.visit(id);
  }, [id, exists]);
  if (!recipe) {
    return <Page title="Drink not found" back><Empty title="That drink is not here" action={<a className="button" href="#/all">See all drinks</a>}>It may have been renamed or deleted, or hidden by zero-proof mode.</Empty></Page>;
  }

  const { units, keepAwake } = saved.settings;
  const analysis = analyseRecipe(recipe);
  const story = __ZERO_EDITION__ ? undefined : STORIES[id];
  const steps = stepsFor(recipe);
  const match = matchRecipe(recipe, have);
  /** Other drinks, not other versions of this one. */
  const others = drinks.filter((r) => stackOf(r) !== stackOf(recipe));
  const relatives = oneSwapAway(recipe, others);
  const swaps = new Map(match.swaps.map((s) => [s.need, s.use]));
  const liked = personal && !saved.tried[id] && !saved.favourites.includes(id) ? personal.picks([recipe], 1)[0] : undefined;
  const favourite = saved.favourites.includes(id);
  const onMenu = saved.menu.find((m) => m.id === id);
  const pitcher = servings > 1 && canBatch(recipe) ? batch(recipe, servings) : null;
  const anyDone = ingredientsDone.size + stepsDone.size > 0;

  const addToList = () => {
    tap();
    const undo = undoPoint('menu');
    actions.setServings(id, servings);
    toast(onMenu ? `List changed to ${servings}` : 'Added to your list', onMenu ? { label: 'Undo', run: undo } : { label: 'View list', run: () => go('/list') });
  };
  const remove = () => {
    const undo = undoPoint('custom', 'main', 'favourites', 'menu', 'recent', 'rolled', 'tried');
    actions.deleteRecipe(id);
    go('/');
    toast(`${recipe.name} deleted`, { label: 'Undo', run: undo });
  };
  const finishStep = (i: number) => {
    tickStep(i);
    if (!stepsDone.has(i) && stepsDone.size === steps.length - 1) {
      toast('That is everything. Enjoy.');
      setFinished(finished + 1);
    }
  };

  /** The picture copies the drink's drawing from this page. */
  const draw = async () => {
    const drawing = document.querySelector<SVGSVGElement | HTMLCanvasElement>('.recipe .hero .art');
    return drawing && drawCard(recipe, analysis, units, servings, drawing);
  };

  const verdict = saved.tried[id];
  const rate = (answer: Verdict | 'none') => {
    tap();
    actions.setTried(id, answer === 'none' ? null : answer);
    if (!verdict && answer !== 'none') toast('A star was added to your sky', { label: 'View', run: () => go('/sky') });
  };

  return (
    <Page
      title={recipe.name}
      back
      className={random || versionsOf(recipe, recipes).length > 1 ? 'recipe deck stacked' : 'recipe deck'}
      actions={
        <>
          <IconButton icon="star" filled={favourite} pressed={favourite} label="Favorite" onClick={() => { tap(); actions.toggleFavourite(id); }} />
          <IconButton icon="share" label="Share recipe" onClick={sharing.show} />
          {!isNative && <span className="only-wide"><IconButton icon="print" label="Print recipe" onClick={() => window.print()} /></span>}
          {random && deck.dice}
        </>
      }
    >
      {sharing.open && <PictureSheet title={recipe.name} file={`${recipe.id}.png`} alt={`Picture of the ${recipe.name} recipe`} draw={draw} text={recipeText(recipe, units, servings)} onClose={sharing.close} />}
      {deck.under}
      {random && <RandomBar onHistory={history.show} />}
      {history.open && <RandomHistory current={id} onClose={history.close} />}
      {finished > 0 && <i className="comet" key={finished} aria-hidden="true" />}
      <RecipeHero recipe={recipe} />
      {liked && <p className="for-you"><Icon name="star" />Probably your taste, like the {liked.because!.name}</p>}
      {!random && <SwipeHint />}
      <Versions recipe={recipe} deal={deck.deal}><button type="button" className="button primary" aria-haspopup="dialog" onClick={mixing.show}><Icon name="shake" />Start mixing</button></Versions>
      {mixing.open && <MixMode recipe={recipe} steps={steps} servings={servings} verdict={verdict} onRate={rate} onClose={mixing.close} />}

      <div className="columns">
        <section aria-labelledby="ingredients">
          <div className="section-head">
            <h2 id="ingredients">Ingredients</h2>
            <Stepper value={servings} min={1} max={24} label="Servings" format={(n) => (n === 1 ? '1 drink' : `${n} drinks`)} onChange={setServings} />
          </div>
          <RatioBar analysis={analysis} units={units} legend />
          <ul className="lines">
            {recipe.lines.map((line, i) => {
              const item = ingredient(line.id);
              const swap = swaps.get(line.id);
              const missing = have.size > 0 && !swap && match.missing.includes(shelfId(line.id));
              const notes = [line.when && WHEN[line.when], line.optional && 'optional'].filter(Boolean).join(', ');
              return (
                <li key={i}>
                  <button type="button" aria-pressed={ingredientsDone.has(i)} onClick={() => tickIngredient(i)}>
                    <i data-role={item.role} />
                    <b>{formatLine(line, units, servings)}</b>
                    <span>
                      {item.name}{notes && <em>, {notes}</em>}
                      {swap && <small className="swap">You could use {inSentence(swap)}</small>}
                      {missing && <small className="missing">Not in your bar{item.subs?.length ? `; try ${inSentence(item.subs[0]!)}` : ''}</small>}
                      {missing && <Examples of={shelfId(line.id)} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="text-button" aria-haspopup="dialog" onClick={explaining.show}><Icon name="bar" />About the ingredients</button>
          {explaining.open && <Suspense fallback={null}><AboutIngredients recipe={recipe} onClose={explaining.close} /></Suspense>}
          <BalanceMeter analysis={analysis} />
          <CostLine entries={[{ recipe, servings }]} />

          {pitcher && (
            <section className="panel pitcher" aria-labelledby="pitcher">
              <h3 id="pitcher">Make it as a pitcher</h3>
              <ol>
                <li>Combine the {listWords(pitcher.jug.map((l) => inSentence(l.id)))} in a jug.</li>
                <li>Add <b>{formatVolume(Math.round(pitcher.waterOz * 2) / 2, units)}</b> of cold water. It replaces the ice that melts when you mix one drink.</li>
                <li>Chill for at least 2 hours. You will have about <b>{formatVolume(Math.round(pitcher.jugOz * 2) / 2, units)}</b>; pour <b>{formatVolume(pitcher.jugOz / servings, units)}</b> per drink.</li>
                {pitcher.perGlass.length > 0 && <li>Add to each glass: {listWords(pitcher.perGlass.map((l) => `${formatLine(l, units)} ${inSentence(l.id)}`))}.</li>}
              </ol>
              <p className="small">{pitcher.keeps}</p>
            </section>
          )}
        </section>

        <section aria-labelledby="method" style={tint(recipe)}>
          <div className="section-head">
            <h2 id="method">Method</h2>
            {anyDone && <button type="button" className="text-button" onClick={() => { clearIngredients(); clearSteps(); }}>Reset ticks</button>}
          </div>
          <ol className="steps">
            {steps.map((step, i) => (
              <li key={i} data-done={stepsDone.has(i)}>
                <button type="button" aria-pressed={stepsDone.has(i)} onClick={() => finishStep(i)}>{step.text}</button>
                {step.seconds && <StepTimer seconds={step.seconds} motion={/shake/i.test(step.text) ? 'shake' : /stir/i.test(step.text) ? 'stir' : 'wait'} onDone={() => { if (!stepsDone.has(i)) finishStep(i); }} />}
              </li>
            ))}
          </ol>
          <Switch label="Keep the screen on" checked={keepAwake} onChange={(on) => actions.set({ keepAwake: on })} />
          <Suspense><BarTips recipe={recipe} fromMenu={recipe.blurb.startsWith(FROM_MENU)} /></Suspense>
          {recipe.why && <div className="why"><h3>Why it works</h3><p>{recipe.why}</p></div>}
          {story && <div className="why"><h3>The story</h3><p>{story}</p></div>}
        </section>
      </div>

      <div className="recipe-actions">
        {onMenu?.servings === servings ? (
          <a className="button on-list" href="#/list"><Icon name="check" />{servings > 1 ? `${servings} on your list` : 'On your list'}</a>
        ) : (
          <button type="button" className="button primary" onClick={addToList}>
            <Icon name="plus" />{onMenu ? `Change list from ${onMenu.servings} to ${servings}` : servings > 1 ? `Add ${servings} to shopping list` : 'Add to shopping list'}
          </button>
        )}
        {recipe.custom && <a className="button" href={`#/edit/${id}`}><Icon name="edit" />Edit</a>}
        {recipe.custom && <button type="button" className="button quiet" onClick={remove}><Icon name="trash" />Delete</button>}
      </div>

      <section className="tried">
        <h2>Have you tried it?</h2>
        <Choice<Verdict | 'none'> label="Have you tried it?" value={verdict ?? 'none'} options={[['none', 'Not yet'], ...(Object.entries(VERDICT_LABELS) as [Verdict, string][])]} onChange={rate} />
      </section>

      <section className="notes">
        <h2><label htmlFor="note">Your notes</label></h2>
        <NoteBox id={id} note={saved.notes[id] ?? ''} />
      </section>

      {relatives.length > 0 && (
        <section>
          <h2>One swap away</h2>
          <ul className="swaps">
            {relatives.map(({ out, in: into, makes }) => (
              <li key={makes.id}><a href={`#/drink/${makes.id}`}><DrinkArt {...makes} crop /><span><b>{makes.name}</b><small>{ingredient(into).name} for {inSentence(out)}</small></span><Icon name="next" /></a></li>
            ))}
          </ul>
        </section>
      )}

      <section className="similar">
        <h2>Try next</h2>
        <DrinkGrid recipes={similar(recipe, others)} mark />
      </section>
    </Page>
  );
}
