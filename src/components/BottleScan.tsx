// ============================================================================
// BOTTLES FROM A PHOTO
// Photos of a shelf become ticks in "My bar". Labels are hard to read, so nothing is
// added by itself: what was found is shown, sure finds ticked and doubtful ones not, and
// the person decides.
//
// Workflow: choose photos, finds appear while they are read, check them, add what is
// missing by name, then put all of it on the shelf at once.
// ============================================================================
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ingredient } from '../data/ingredients';
import { rememberBarView } from '../lib/barView';
import { CLEAR, findBottles, surer } from '../lib/bottles';
import { dropCameraPhotos, isNative, tap } from '../lib/device';
import { matchRecipe, shelfId, STOCKABLE } from '../lib/match';
import { NotAPicture, readBottles, type Progress } from '../lib/reader';
import { both, normalize } from '../lib/search';
import { go } from '../state/router';
import { actions, undoPoint, useDrinks, useSaved, useSetOf } from '../state/store';
import { Preview } from './Preview';
import { Icon, Page, toast } from './ui';

const MOST_PHOTOS = 12;

/** What was found stays while the app is open: how sure, and what the person changed. */
let lastFound: Record<string, number> = {};
let lastChoice: Record<string, boolean> = {};

export default function BottleScan({ children }: { children: ReactNode }) {
  const saved = useSaved();
  const have = useSetOf(saved.have);
  const drinks = useDrinks();
  const [found, setFound] = useState(lastFound);
  const [choice, setChoice] = useState(lastChoice);
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState('');
  const [dark, setDark] = useState(false);
  const [query, setQuery] = useState('');
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => { [lastFound, lastChoice] = [found, choice]; }, [found, choice]);
  useEffect(() => {
    void dropCameraPhotos(); // one may be left if the app was closed while reading
    return () => stop.current?.abort();
  }, []);

  // --- What to show -----------------------------------------------------------
  const zero = saved.settings.show === 'zero';
  const allowed = (id: string) => !(zero && ingredient(id).abv > 0);
  const ids = [...new Set([...Object.keys(found), ...Object.keys(choice)])].filter(allowed);
  const fresh = ids.filter((id) => !have.has(id));
  const already = ids.filter((id) => have.has(id));
  const isOn = (id: string) => choice[id] ?? (found[id] ?? 0) >= CLEAR;
  // A chip stays in its group when it is ticked, so nothing jumps under the finger.
  const clear = fresh.filter((id) => found[id] === undefined || found[id] >= CLEAR);
  const unsure = fresh.filter((id) => !clear.includes(id));
  const ticked = fresh.filter(isOn);
  const matches = query.trim() ? [...STOCKABLE, ...saved.items.map((i) => i.id)].filter((id) => allowed(id) && !ids.includes(id) && !have.has(id) && normalize(both(ingredient(id).name)).includes(normalize(query))).slice(0, 8) : [];

  // --- Reading ------------------------------------------------------------------
  const read = async (files: File[]) => {
    if (!files.length || progress) return;
    setProblem('');
    setDark(false);
    const control = new AbortController();
    stop.current = control;
    const before = found;
    /** The best score of each bottle, for every photo on its own. */
    const photos: Map<string, number>[] = [];
    try {
      await readBottles(files.slice(0, MOST_PHOTOS), setPicture, setProgress, (words, photo, dim) => {
        photos[photo] = new Map(findBottles(words).map((b) => [shelfId(b.id), b.score]));
        const now = { ...before };
        for (const list of photos) for (const [id, score] of list ?? []) now[id] = surer(score, now[id] ?? 0);
        if (dim) setDark(true);
        setFound(now);
      }, control.signal);
      if (!photos.some((list) => list.size)) setProblem('No label could be read. Go closer, so that 3 to 5 bottles fill the picture, and turn the labels to the front.');
    } catch (error) {
      if (control.signal.aborted) return;
      setProblem(error instanceof NotAPicture ? 'This device cannot open that file. Choose a photo.' : navigator.onLine ? 'The photo could not be read on this device. You can add your bottles by name instead.' : 'The text reader is not on this device yet. Connect to the internet once, or add your bottles by name.');
    } finally {
      void dropCameraPhotos();
      if (stop.current === control) {
        setProgress(null);
        setPicture(null);
      }
    }
  };
  /** Stops reading and keeps what was found until then. */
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

  const flip = (id: string) => {
    tap();
    setChoice({ ...choice, [id]: !isOn(id) });
  };
  const pick = (id: string) => {
    tap();
    setChoice({ ...choice, [id]: true });
    setQuery('');
  };
  const restart = () => {
    setFound({});
    setChoice({});
    setProblem('');
  };
  const add = () => {
    tap();
    const undo = undoPoint('have', 'low', 'out');
    const ready = (shelf: ReadonlySet<string>) => drinks.filter((r) => matchRecipe(r, shelf).status === 'ready').length;
    const gained = ready(new Set([...have, ...ticked])) - ready(have);
    actions.addHave(ticked);
    restart();
    rememberBarView('shelf');
    go('/bar');
    toast(`${ticked.length === 1 ? '1 bottle' : `${ticked.length} bottles`} added${gained > 0 ? `, ${gained} more ${gained === 1 ? 'drink' : 'drinks'} ready` : ''}`, { label: 'Undo', run: undo });
  };

  // --- Parts of the screen --------------------------------------------------------
  const chips = (list: string[]) => <div>{list.map((id) => <button key={id} type="button" className="chip" aria-pressed={isOn(id)} onClick={() => flip(id)}>{isOn(id) && <Icon name="check" />}{ingredient(id).name}</button>)}</div>;
  const buttons = (
    <div className="inline">
      <button type="button" className={ids.length ? 'button' : 'button primary'} onClick={() => camera.current?.click()}><Icon name="camera" />Take a photo</button>
      <button type="button" className="button" onClick={() => album.current?.click()}>Choose photos</button>
    </div>
  );
  const results = ids.length > 0 && (
    <section className="bottles" aria-live="polite">
      {clear.length > 0 && <fieldset className="chips"><legend>Found on the labels</legend>{chips(clear)}</fieldset>}
      {unsure.length > 0 && <fieldset className="chips"><legend>Not sure. Do you have these?</legend>{chips(unsure)}</fieldset>}
      {already.length > 0 && <p className="small">Already on your shelf: {already.map((id) => ingredient(id).name).join(', ')}.</p>}
    </section>
  );

  return (
    <Page title="Scan" actions={ids.length > 0 && !progress ? <button type="button" className="button quiet" onClick={restart}>Start over</button> : undefined}>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of your bottles" onChange={(e) => choose(e.target)} />
      <input ref={album} type="file" accept="image/*" multiple hidden aria-label="Choose photos of your bottles" onChange={(e) => choose(e.target)} />
      {!progress && !ids.length && children}
      {progress ? (
        <div className="reading">
          {picture && <Preview picture={picture} of="bottles" />}
          <p aria-live="polite">{progress.step === 'loading' ? 'Getting the reader ready' : (progress.pages ?? 1) > 1 ? `Reading the labels, photo ${progress.page} of ${progress.pages}` : 'Reading the labels'}</p>
          <progress max={1} value={progress.step === 'reading' ? ((progress.page ?? 1) - 1 + progress.part) / (progress.pages ?? 1) : undefined} aria-label="Progress" />
          {results}
          <button type="button" className="button" onClick={cancel}>{ids.length ? 'Stop here' : 'Cancel'}</button>
        </div>
      ) : (
        <div className="scan-page">
          {!ids.length && (
            <section className="finder">
              <Icon name="camera" />
              <p className="lead">Photograph your bottles, then tick what is right. It goes on your shelf in one go.</p>
              {buttons}
            </section>
          )}
          {problem && <p className="problem" role="alert">{problem}</p>}
          {results}
          {ids.length > 0 && (
            <>
              <section>
                <div className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Add one that is missing" aria-label="Add one that is missing" autoComplete="off" /></div>
                {query.trim() && <div className="chips"><div>{matches.map((id) => <button key={id} type="button" className="chip" onClick={() => pick(id)}><Icon name="plus" />{ingredient(id).name}</button>)}</div>{!matches.length && <p className="small">Nothing new with that name.</p>}</div>}
              </section>
              <button type="button" className="button primary" disabled={!ticked.length} onClick={add}><Icon name="bar" />{ticked.length ? `Put ${ticked.length} on my shelf` : 'Tick what you have'}</button>
              <section className="more-pages"><h2>More bottles?</h2><p className="small">{dark ? 'This photo is dark. With more light, or from closer, it can read more labels. New finds are added to this list.' : 'Take another photo. New finds are added to this list.'}</p>{buttons}</section>
            </>
          )}
          {!ids.length && (
            <ul className="tips">
              <li>Go close: 3 to 5 bottles in a photo work best. From across the room no label can be read.</li>
              <li>Turn on a light, and turn the labels to the front. Take as many photos as you like.</li>
              <li>The app looks for the kind of drink, so a bottle of any maker counts. It misses some, and you can add those by name.</li>
              <li>{isNative ? 'It works offline.' : 'The first time downloads the reader, about 17 MB. After that it works offline.'} Your photos stay on this device and are not saved.</li>
            </ul>
          )}
        </div>
      )}
    </Page>
  );
}
