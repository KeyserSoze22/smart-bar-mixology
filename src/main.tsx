// ============================================================================
// START-UP: load saved data, connect device features, then draw the app
// ============================================================================
import { framed } from './lib/guard'; // first, so it is there before anything else runs
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './styles/app.css';
import { App } from './App';
import { Framed } from './components/Framed';
import { Rescue } from './components/Rescue';
import { setUpDevice, updatesItself } from './lib/device';
import { loadLanguage } from './lib/language';
import { applyLook } from './lib/look';
import { followMouse } from './lib/tilt';
import { startAt } from './state/router';
import { getSettings, loadState } from './state/store';

setUpDevice();
followMouse();
// The phone apps update themselves. A new version may be waiting to open.
const updates = __SELF_UPDATE__ && updatesItself ? import('./lib/phoneUpdates') : null;
void loadState().then(async () => {
  if (await (await updates)?.openIfReady().catch(() => false)) return;
  const settings = getSettings();
  const { show, start } = settings;
  await Promise.all([applyLook(settings), loadLanguage(settings.language)]); // so the first picture is already right
  if (show !== null) startAt(start);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Rescue>
        {framed ? <Framed /> : <App />}
      </Rescue>
    </StrictMode>,
  );
});
