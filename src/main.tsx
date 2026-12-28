// ============================================================================
// START-UP: load saved data, connect device features, then draw the app
// ============================================================================
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './styles/app.css';
import { App } from './App';
import { Rescue } from './components/Rescue';
import { setUpDevice } from './lib/device';
import { followMouse } from './lib/tilt';
import { loadState } from './state/store';

setUpDevice();
followMouse();
void loadState().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Rescue>
        <App />
      </Rescue>
    </StrictMode>,
  );
});
