// ============================================================================
// SETTINGS: UPDATES (phone apps only)
// ============================================================================
import { useSyncExternalStore } from 'react';
import { currentStatus, look, openNow, subscribe, type Status } from '../lib/phoneUpdates';
import { actions, useSaved } from '../state/store';
import { Switch } from './ui';

const SAYS: Partial<Record<Status, string>> = {
  latest: 'You have the latest version.',
  ready: 'A new version is ready. It opens the next time you open the app.',
  offline: 'The app’s website could not be reached. Try again later.',
  failed: 'The download did not finish. Try again later.',
};

export default function UpdateSettings() {
  const { is, part } = useSyncExternalStore(subscribe, currentStatus);
  const automatic = useSaved().settings.autoUpdate;
  return (
    <section>
      <h2>Updates</h2>
      <Switch label="Update automatically" hint="The app asks its own website for a newer version when you open it. Nothing about you or your drinks is sent." checked={automatic} onChange={(autoUpdate) => actions.set({ autoUpdate })} />
      <div className="inline">
        {is === 'ready' ? (
          <button type="button" className="button primary" onClick={() => void openNow()}>Update now</button>
        ) : (
          <button type="button" className="button" disabled={is === 'looking'} onClick={() => void look(true)}>{is === 'looking' ? (part ? `Downloading, ${Math.round(part * 100)}%` : 'Looking') : 'Check for updates'}</button>
        )}
      </div>
      <p role="status">
        {is === 'ready' && !automatic ? 'A new version is ready.' : SAYS[is]}
        {is === 'install' && <>This update has to be installed. <a href="https://github.com/KeyserSoze22/smart-bar-mixology/releases/latest" rel="noopener">Download it</a>, and save a backup first.</>}
      </p>
    </section>
  );
}
