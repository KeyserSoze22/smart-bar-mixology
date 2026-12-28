// ============================================================================
// APP SHELL
// Navigation, theme, the first-run age question, and choosing the screen.
// ============================================================================
import { lazy, Suspense, useEffect, useLayoutEffect, useState, useRef, type MouseEvent, type ReactNode } from 'react';
import { useDice } from './components/Dice';
import { DrinkArt } from './components/DrinkArt';
import { APP_NAME, ZERO_EDITION } from './lib/edition';
import { Icon, Toast, toast, type IconName } from './components/ui';
import { keepScreenOn, matchStatusBar, onNewVersion, updatesItself } from './lib/device';
import { language, loadLanguage } from './lib/language';
import { applyLook } from './lib/look';
import { prefersLessMotion } from './lib/motion';
import { skyAt } from './lib/sky';
import { Drinks } from './screens/Drinks';
import { List } from './screens/List';
import { MenuPage } from './screens/MenuPage';
import { MyBar } from './screens/MyBar';
import { RecipePage } from './screens/RecipePage';
import { canGoBack, useRoute, useScrollMemory, type Route, swap } from './state/router';
import { actions, useSaved } from './state/store';

/** Loaded when opened, so the app starts faster. Cosmic Zero cannot read menus: they are mostly alcohol. */
const Lab = lazy(() => import('./screens/Lab'));
const Learn = lazy(() => import('./screens/Learn'));
const Editor = lazy(() => import('./screens/Editor'));
const PartyPage = lazy(() => import('./screens/PartyPage'));
const SkyPage = lazy(() => import('./screens/SkyPage'));
const TastePage = lazy(() => import('./screens/TastePage'));
const HomeEditor = lazy(() => import('./screens/HomeEditor'));
const SettingsPage = lazy(() => import('./screens/SettingsPage'));
const ScanPage = __ZERO_EDITION__ ? null : lazy(() => import('./screens/ScanPage'));

// Five at most: more would be too narrow to hit on a small phone. The shopping list is part of
// "My bar" and the lab part of "Learn" (src/components/Halves.tsx).
const TABS: { screen: string; label: string; icon: IconName }[] = [
  { screen: '', label: 'Home', icon: 'home' },
  { screen: 'random', label: 'Random', icon: 'dice' },
  { screen: 'scan', label: 'Scan', icon: 'camera' },
  { screen: 'bar', label: 'My bar', icon: 'bar' },
  { screen: 'learn', label: 'Learn', icon: 'learn' },
];

// Fetched while nothing else is going on, so opening them later is instant.
setTimeout(() => {
  if ('leaving' in document.documentElement.dataset) return; // a new version is about to open
  for (const load of [...(__ZERO_EDITION__ ? [] : [() => import('./screens/ScanPage'), () => import('./screens/Lab')]), () => import('./screens/Learn'), () => import('./screens/Editor'), () => import('./screens/TastePage'), () => import('./screens/PartyPage'), () => import('./screens/SkyPage'), () => import('./screens/HomeEditor'), () => import('./screens/SettingsPage')]) load().catch(() => {});
}, 4000);

/** The placeholder had the focus and is gone now, so screen readers go on from the real screen. */
function Arrived({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (canGoBack() && document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true });
  }, []);
  return children;
}
const later = (title: string, screen: ReactNode) => <Suspense fallback={<main id="main" className="page" aria-busy="true"><h1 className="hidden">{title}</h1></main>}><Arrived>{screen}</Arrived></Suspense>;

function Screen({ route: { screen, param, raw }, zero }: { route: Route; zero: boolean }) {
  switch (screen) {
    case 'drink':
      return <RecipePage key={param} id={param} />;
    case 'all':
      return <Drinks key={param} start={param} />;
    case 'bar':
      return <MyBar />;
    case 'lab':
      return __ZERO_EDITION__ || zero ? <Drinks home /> : later('Ratio lab', <Lab />);
    case 'list':
      return <List />;
    case 'learn':
      return later('Learn', <Learn topic={param} />);
    case 'edit':
      return later('Recipe', <Editor key={param} id={param} />);
    case 'sky':
      return later('Your sky', <SkyPage />);
    case 'taste':
      return later('Your taste', <TastePage />);
    case 'arrange':
      return later('Your home page', <HomeEditor />);
    case 'scan':
      return ScanPage && !zero ? later('Scan', <ScanPage view={param} />) : <Drinks home />;
    case 'party':
      return later('Plan a party', <PartyPage />);
    case 'menu':
      return <MenuPage key={raw} code={raw} />;
    case 'random':
      return param ? <RecipePage key={param} id={param} random /> : <RandomDrink />;
    case 'settings':
      return later('Settings', <SettingsPage />);
    default:
      return <Drinks home />;
  }
}

/** Opened from the app icon's shortcut. Takes its own place in the history, so Back works. */
function RandomDrink() {
  const roll = useDice({ plain: true });
  const rolled = useRef(false);
  useEffect(() => {
    if (rolled.current) return;
    rolled.current = true;
    roll(swap);
  }, [roll]);
  return <main id="main" className="page" aria-busy="true"><h1 className="hidden">Picking a drink</h1></main>;
}

/** Asked once. Answering "no" opens the zero-proof side of the app. */
function AgeQuestion({ invited }: { invited: boolean }) {
  return (
    <main id="main" className="welcome">
      <DrinkArt glass="coupe" colors={['#e2703a', '#f4b46a']} art="orange" orbit />
      <h1>{APP_NAME}</h1>
      <p>{invited ? 'Someone shared a drinks menu with you.' : 'Balanced cocktail recipes, made with whatever is on your shelf.'}</p>
      <h2>Are you old enough to drink alcohol where you live?</h2>
      <div className="welcome-buttons">
        <button type="button" className="button primary" onClick={() => actions.set({ show: 'all' })}>Yes, show all drinks</button>
        <button type="button" className="button" onClick={() => actions.set({ show: 'zero' })}>No, show zero-proof drinks</button>
      </div>
      <p className="small">Your answer stays on this device. Please drink responsibly.</p>
    </main>
  );
}

/** Everything is drawn anew in another language, because text can be anywhere. */
export function App() {
  const { language: wanted } = useSaved().settings;
  const [shown, setShown] = useState(language);
  useEffect(() => {
    let current = true;
    void loadLanguage(wanted).then(() => {
      if (!current) return;
      setShown(language());
      if (language() !== wanted) toast('That language is not on this device yet. Connect to the internet and open the app again.');
    });
    return () => { current = false; };
  }, [wanted]);
  return <Screens key={shown} />;
}

function Screens() {
  const route = useRoute();
  const { settings, menu } = useSaved();
  const { look, textSize, lessMotion, sky } = settings;
  const roll = useDice({ plain: true });
  useScrollMemory(route);

  // Dark unless changed in Settings. With "Auto" the page and the browser's own bar follow
  // the device when it switches.
  const theme = look === 'noir' ? 'dark' : settings.theme;
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    matchStatusBar(theme);
    const apply = () => void applyLook({ look, textSize, sky, lessMotion });
    apply();
    const device = window.matchMedia('(prefers-color-scheme: light)');
    device.addEventListener('change', apply);
    return () => device.removeEventListener('change', apply);
  }, [theme, look, textSize, sky, lessMotion]);

  // The dark sky follows the clock, checked on each new screen and on returning.
  useEffect(() => {
    const paintSky = () => { document.documentElement.dataset.sky = skyAt(new Date().getHours()); };
    paintSky();
    document.addEventListener('visibilitychange', paintSky);
    return () => document.removeEventListener('visibilitychange', paintSky);
  }, [route.screen]);

  useEffect(() => {
    onNewVersion(() => toast('A new version is ready', { label: 'Reload', run: () => window.location.reload() }));
    // The phone apps fetch theirs. That this runs at all is the proof that a new version works.
    if (__SELF_UPDATE__ && updatesItself) void import('./lib/phoneUpdates').then(({ watch, openNow }) => watch(() => toast('A new version opens next time', { label: 'Update now', run: () => void openNow() }), () => toast(`Updated to version ${__APP_VERSION__}`)));
  }, []);

  // The screen only stays on while a recipe is open.
  useEffect(() => keepScreenOn(settings.keepAwake && ['drink', 'random', 'party'].includes(route.screen)), [settings.keepAwake, route.screen]);

  if (settings.show === null) return <AgeQuestion invited={route.screen === 'menu'} />;

  const zero = settings.show === 'zero';
  /** Tapping the tab you are on: the next random card, or back to the top. */
  const tapped = (e: MouseEvent, screen: string) => {
    if (screen === 'random' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      // The drink is picked before the screen changes, so there is no empty screen in between.
      e.preventDefault();
      if (route.screen === 'random') document.querySelector<HTMLElement>('main .dice button')?.click();
      else roll();
    } else if (route.screen !== screen) return;
    else if (!route.param) window.scrollTo({ top: 0, behavior: prefersLessMotion() ? 'auto' : 'smooth' });
  };
  // A recipe belongs to the Home tab, so that tab stays lit.
  const active = ['all', 'drink', 'edit', 'arrange'].includes(route.screen) ? '' : ['list', 'party'].includes(route.screen) ? 'bar' : route.screen === 'lab' ? 'learn' : route.screen;
  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <nav className="tabs" aria-label="Main">
        <a className="wordmark" href="#/">Cosmic<span>{ZERO_EDITION ? 'Zero' : 'Mixology'}</span></a>
        {TABS.filter((t) => !(zero && t.screen === 'scan')).map(({ screen, label, icon }) => (
          <a key={screen} href={`#/${screen}`} aria-current={active === screen ? 'page' : undefined} onClick={(e) => tapped(e, screen)}>
            <Icon name={icon} />
            <span>{label}</span>
            {screen === 'bar' && menu.length > 0 && <b className="badge" key={menu.length} aria-label={menu.length === 1 ? "1 drink to buy for" : `${menu.length} drinks to buy for`}>{menu.length}</b>}
          </a>
        ))}
        <a className="only-wide" href="#/settings" aria-current={active === 'settings' ? 'page' : undefined}><Icon name="settings" /><span>Settings</span></a>
      </nav>
      <Screen route={route} zero={zero} />
      <Toast />
    </div>
  );
}
