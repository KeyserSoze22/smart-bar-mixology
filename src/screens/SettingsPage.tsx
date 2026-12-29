// ============================================================================
// SETTINGS: units, appearance, backup and information about the app
// ============================================================================
import { lazy, Suspense, useRef } from 'react';
import { ALLERGEN_LABELS, type Allergen } from '../data/allergens';
import { BASE_LABELS, PICK_LABELS } from '../data/labels';
import { RECIPES } from '../data/recipes';
import { Choice, ConfirmButton, Icon, Page, Stepper, Switch, toast } from '../components/ui';
import { CURRENCIES, type Currency } from '../lib/cost';
import { apkUrl, install, useInstallMethod, isNative, saveFile, siteUrl, updatesItself } from '../lib/device';
import { WEB_URL, ZERO_EDITION } from '../lib/edition';
import { prefersLessMotion } from '../lib/motion';
import { LANGUAGES, type Language } from '../lib/language';
import { isLeftOut } from '../lib/leaveOut';
import { REGIONS, standardDrinks, type Region } from '../lib/strength';
import { STANDARD, TODAY } from '../lib/widgets';
import { GRAMS, LOOKS, MOST_SERVINGS, STARTS, type Look, type Pick, type Start } from '../state/saved';
import { actions, undoPoint, useRecipes, useSaved } from '../state/store';

const UpdateSettings = __SELF_UPDATE__ ? lazy(() => import('../components/UpdateSettings')) : null;
/** The page is long, so the top leads to each part of it. */
const SECTIONS = { measuring: 'Measuring', display: 'Display', mixing: 'Mixing and swiping', home: 'Home page', which: 'Which drinks', data: 'Your data', about: 'About' } as const;
const jump = (id: string) => {
  const heading = document.getElementById(id);
  heading?.scrollIntoView({ behavior: prefersLessMotion() ? 'auto' : 'smooth' });
  heading?.focus({ preventScroll: true }); // a screen reader goes on from there
};
const MAX_BACKUP_BYTES = 2_000_000;
const ZERO_COUNT = RECIPES.filter((r) => r.base === 'none').length;

export default function SettingsPage() {
  const { settings, home, pick } = useSaved();
  const left = useRecipes().filter((r) => isLeftOut(r, settings)).length;
  const widgets = home ?? [...STANDARD];
  const day = widgets.find((w) => w.kind === 'today');
  const how = useInstallMethod();
  const file = useRef<HTMLInputElement>(null);

  const restore = async (picked: File | undefined) => {
    if (!picked) return;
    const ok = picked.size <= MAX_BACKUP_BYTES && actions.importData(await picked.text());
    toast(ok ? 'Backup restored' : 'That file is not a Cosmic Mixology backup');
    if (file.current) file.current.value = ''; // allow choosing the same file again
  };

  const remember = (on: boolean) => {
    const undo = undoPoint('recent', 'rolled', 'settings');
    actions.setRemember(on);
    if (!on) toast('History cleared', { label: 'Undo', run: undo });
  };
  return (
    <Page title="Settings" back>
      <nav className="scroller" aria-label="Jump to">
        {Object.entries(SECTIONS).map(([id, name]) => <button key={id} type="button" className="chip" onClick={() => jump(id)}>{name}</button>)}
      </nav>
      <div className="settings">
        <section>
          <h2 id="measuring" tabIndex={-1}>{SECTIONS.measuring}</h2>
          <div className="setting"><span>Units</span><Choice label="Units" value={settings.units} options={[['oz', 'oz'], ['ml', 'ml'], ['cl', 'cl']]} onChange={(units) => actions.set({ units })} /></div>
          <div className="setting"><span>Recipes start with</span><Stepper value={settings.servings} min={1} max={MOST_SERVINGS} label="Recipes start with" format={(n) => (n === 1 ? '1 drink' : `${n} drinks`)} onChange={(servings) => actions.set({ servings })} /></div>
          <label className="setting"><span>Currency</span>
            <select value={settings.currency} onChange={(e) => actions.set({ currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          {!ZERO_EDITION && <label className="setting"><span>Count standard drinks for</span>
            <select value={settings.region} onChange={(e) => actions.set({ region: e.target.value as Region })}>{Object.entries(REGIONS).map(([id, r]) => <option key={id} value={id}>{r.label}</option>)}</select>
          </label>}
        </section>

        <section>
          <h2 id="display" tabIndex={-1}>{SECTIONS.display}</h2>
          <label className="setting"><span>Language</span>
            <select value={settings.language} onChange={(e) => actions.set({ language: e.target.value as Language })}>{Object.entries(LANGUAGES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          </label>
          {settings.language !== 'en' && <p className="small">{ZERO_EDITION ? 'Drinks keep their names.' : 'Drinks keep their names. Scan still reads English menus, recipes and labels.'}</p>}
          <div className="setting"><span>Theme</span>
            <div className="looks" role="group" aria-label="Theme">
              {(Object.entries(LOOKS) as [Look, string][]).map(([look, name]) => <button key={look} type="button" data-for={look} aria-pressed={settings.look === look} onClick={() => actions.set({ look })}><i />{name}</button>)}
            </div>
          </div>
          {settings.look === 'noir' ? <p className="small">Neon Noir is always dark.</p> : <div className="setting"><span>Light or dark</span><Choice label="Light or dark" value={settings.theme} options={[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']]} onChange={(theme) => actions.set({ theme })} /></div>}
          <div className="setting"><span>Text size</span><Choice label="Text size" value={settings.textSize} options={[['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['largest', 'Largest']]} onChange={(textSize) => actions.set({ textSize })} /></div>
          <Switch label="Less animation" hint="Your device’s own setting counts too" checked={settings.lessMotion} onChange={(lessMotion) => actions.set({ lessMotion })} />
          <Switch label="Starry background" hint="Off for a plain, calmer page" checked={settings.sky} onChange={(sky) => actions.set({ sky })} />
          <Switch label="Show calories" hint="An estimate for each drink" checked={settings.calories} onChange={(calories) => actions.set({ calories })} />
          <Switch label="Show example brands" hint="A product or two for each kind of bottle" checked={settings.brands} onChange={(brands) => actions.set({ brands })} />
        </section>

        <section>
          <h2 id="mixing" tabIndex={-1}>{SECTIONS.mixing}</h2>
          <Switch label="Swipe between drinks" hint="On any recipe. The Random tab always swipes" checked={settings.swipe} onChange={(swipe) => actions.set({ swipe })} />
          <Switch label="Go on when a timer ends" hint="In “Start mixing”, to the next step" checked={settings.goOn} onChange={(goOn) => actions.set({ goOn })} />
          <Switch label="Keep the screen on" hint="While a recipe is open" checked={settings.keepAwake} onChange={(keepAwake) => actions.set({ keepAwake })} />
          <Switch label="Vibration" hint="On taps and when a timer ends" checked={settings.haptics} onChange={(haptics) => actions.set({ haptics })} />
          <Switch label="Timer sound" hint="A short tone when time is up" checked={settings.sound} onChange={(sound) => actions.set({ sound })} />
        </section>

        <section>
          <h2 id="home" tabIndex={-1}>{SECTIONS.home}</h2>
          {day && (
            <label className="setting"><span>Drink of the day<small>{(day.of ?? 'auto') === 'auto' && 'Any drink until your bar can make a few'}</small></span>
              <select value={day.of ?? 'auto'} onChange={(e) => actions.setHome(widgets.map((w) => (w === day ? { ...w, of: e.target.value } : w)))}>{Object.entries(TODAY).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            </label>
          )}
          <p>Move, rename or remove what is on it, and add widgets of your own.</p>
          <div><a className="button" href="#/arrange"><Icon name="edit" />Change the home page</a></div>
          <label className="setting"><span>Open the app with</span>
            <select value={settings.start} onChange={(e) => actions.set({ start: e.target.value as Start })}>{Object.entries(STARTS).filter(([id]) => id !== 'scan' || settings.show !== 'zero').map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          </label>
        </section>

        <section>
          <h2 id="which" tabIndex={-1}>{SECTIONS.which}</h2>
          <label className="setting"><span>Random picks from</span>
            <select value={pick} onChange={(e) => actions.setPick(e.target.value as Pick)}>{Object.entries(PICK_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          </label>
          <fieldset className="chips"><legend>Leave out drinks with</legend>
            <div>{(Object.entries(ALLERGEN_LABELS) as [Allergen, string][]).map(([id, name]) => <button key={id} type="button" className="chip" aria-pressed={settings.avoid.includes(id)} onClick={() => actions.set({ avoid: settings.avoid.includes(id) ? settings.avoid.filter((a) => a !== id) : [...settings.avoid, id] })}>{name}</button>)}</div>
          </fieldset>
          {!ZERO_EDITION && settings.show !== 'zero' && (
            <label className="field slide"><span>Strongest drinks to show<output>{settings.strongest === null ? 'Any' : `Up to ${standardDrinks(settings.strongest, settings.region)}`}</output></span>
              <input type="range" aria-label="Strongest drinks to show" min={GRAMS.least} max={GRAMS.any} value={settings.strongest ?? GRAMS.any} aria-valuetext={settings.strongest === null ? 'Any' : `Up to ${standardDrinks(settings.strongest, settings.region)}`} onChange={(e) => actions.set({ strongest: Number(e.target.value) < GRAMS.any ? Number(e.target.value) : null })} />
            </label>
          )}
          <p className="small">{left > 0 && `${left} ${left === 1 ? 'drink is' : 'drinks are'} left out of lists and random picks. A search still finds them. `}Bottles differ, so check the label if you have an allergy.</p>
          {!ZERO_EDITION && <Switch label="Zero-proof only" hint="Hide every drink that contains alcohol" checked={settings.show === 'zero'} onChange={(on) => actions.set({ show: on ? 'zero' : null })} />}
        </section>

        {UpdateSettings && updatesItself && <Suspense><UpdateSettings /></Suspense>}

        {(how === 'button' || how === 'ios') && (
          <section>
            <h2>Put it on your home screen</h2>
            {how === 'button' ? <><p>It opens full screen, like any other app, and works offline.</p><div><button type="button" className="button primary" onClick={install}><Icon name="plus" />Install</button></div></> : <p>In Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.</p>}
          </section>
        )}

        {apkUrl && (
          <section>
            <h2>Android app</h2>
            <p>Downloads the newest version from GitHub. Open the file, and allow the install when asked. It starts empty, so save a backup here first and restore it there.</p>
            <div><a className="button" href={apkUrl}>Get the Android app</a></div>
          </section>
        )}

        {!ZERO_EDITION && (
          <section>
            <h2>Cosmic Zero</h2>
            <p>The same app with only the {ZERO_COUNT} alcohol-free drinks, and no age question. Good for families and for anyone who is not drinking. It keeps its own list and settings.</p>
            <div><a className="button" href={siteUrl(true)} target="_blank" rel="noopener">Open Cosmic Zero</a></div>
          </section>
        )}

        <section>
          <h2 id="data" tabIndex={-1}>{SECTIONS.data}</h2>
          <p>Your bar, lists, prices, notes and recipes are stored only on this device. There is no account and nothing is sent anywhere.</p>
          <Switch label="Remember drinks I open" hint="Off forgets them when you close the app" checked={settings.remember} onChange={remember} />
          <div className="inline">
            <button type="button" className="button" onClick={async () => { if (!(await saveFile('cosmic-mixology-backup.json', actions.exportData()))) toast('Could not save the backup'); }}>Save a backup</button>
            <button type="button" className="button" onClick={() => file.current?.click()}>Restore a backup</button>
            <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Choose a backup file" onChange={(e) => void restore(e.target.files?.[0])} />
            <ConfirmButton label="Erase everything" confirm="Tap again to erase" onConfirm={actions.eraseAll} />
          </div>
        </section>

        <section>
          <h2 id="about" tabIndex={-1}>{SECTIONS.about}</h2>
          <p>Version {__APP_VERSION__}. {RECIPES.length} recipes, {ZERO_EDITION ? 'all' : ZERO_COUNT} of them {BASE_LABELS.none.toLowerCase()}. Recipes name the style, so any bottle of it will do. Brand names are examples and belong to their owners. No company sponsors this app.</p>
          <p>
            <a href={isNative ? `${WEB_URL}privacy.html` : ZERO_EDITION ? '../privacy.html' : './privacy.html'}>Privacy policy</a>{' · '}
            <a href="https://github.com/KeyserSoze22/smart-bar-mixology" rel="noopener">Source code and support</a>
            {!ZERO_EDITION && <>{' · '}<a href="#/learn/sensible">Drink sensibly</a></>}
          </p>
        </section>
      </div>
    </Page>
  );
}
