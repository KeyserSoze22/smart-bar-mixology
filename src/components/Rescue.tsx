// ============================================================================
// RESCUE SCREEN
// Shown instead of a blank page if a screen crashes. The saved data is still on the
// device, so the first thing offered is a copy of it.
// ============================================================================
import { Component, type ReactNode } from 'react';
import { saveFile } from '../lib/device';
import { actions } from '../state/store';

export class Rescue extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main id="main" className="welcome" role="alert">
        <h1>Something went wrong</h1>
        <p>Your bar, lists, notes and recipes are still on this device.</p>
        <div className="welcome-buttons">
          <button type="button" className="button primary" onClick={() => window.location.replace(window.location.pathname)}>Open the app again</button>
          <button type="button" className="button" onClick={() => void saveFile('cosmic-cocktails-backup.json', actions.exportData())}>Save a backup</button>
        </div>
      </main>
    );
  }
}
