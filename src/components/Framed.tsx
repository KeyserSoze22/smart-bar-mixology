// ============================================================================
// SHOWN INSIDE ANOTHER PAGE
// Takes the place of the app there. See src/lib/guard.ts for the reason.
// ============================================================================
import { APP_NAME } from '../lib/edition';

export const Framed = () => (
  <main id="main" className="welcome">
    <h1>{APP_NAME}</h1>
    <p>For your safety, the app does not open inside another website.</p>
    <div className="welcome-buttons">
      <a className="button primary" href="./" target="_top">Open the app</a>
    </div>
  </main>
);
