// ============================================================================
// SETTINGS: units, appearance, backup and information about the app
// ============================================================================
import { useRef } from 'react';
import { BASE_LABELS } from '../data/labels';
import { RECIPES } from '../data/recipes';
import { Choice, ConfirmButton, Icon, Page, Switch, toast } from '../components/ui';
import { install, installMethod, isNative, saveFile, WEB_URL } from '../lib/device';
import { REGIONS, type Region } from '../lib/strength';
import { actions, useSaved } from '../state/store';

const MAX_BACKUP_BYTES = 2_000_000;

export function SettingsPage() {
  const { settings } = useSaved();
  const how = installMethod();
  const file = useRef<HTMLInputElement>(null);

  const restore = async (picked: File | undefined) => {
    if (!picked) return;
    const ok = picked.size <= MAX_BACKUP_BYTES && actions.importData(await picked.text());
    toast(ok ? 'Backup restored' : 'That file is not a Smart Bar backup');
    if (file.current) file.current.value = ''; // allow choosing the same file again
  };

  return (
    <Page title="Settings" back>
      <div className="settings">
        <section>
          <h2>Measuring</h2>
          <div className="setting"><span>Units</span><Choice label="Units" value={settings.units} options={[['oz', 'oz'], ['ml', 'ml'], ['cl', 'cl']]} onChange={(units) => actions.set({ units })} /></div>
          <label className="setting"><span>Count standard drinks for</span>
            <select value={settings.region} onChange={(e) => actions.set({ region: e.target.value as Region })}>{Object.entries(REGIONS).map(([id, r]) => <option key={id} value={id}>{r.label}</option>)}</select>
          </label>
        </section>

        <section>
          <h2>Display</h2>
          <div className="setting"><span>Theme</span><Choice label="Theme" value={settings.theme} options={[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']]} onChange={(theme) => actions.set({ theme })} /></div>
          <Switch label="Keep the screen on" hint="While a recipe is open" checked={settings.keepAwake} onChange={(keepAwake) => actions.set({ keepAwake })} />
          <Switch label="Vibration" hint="On taps and when a timer ends" checked={settings.haptics} onChange={(haptics) => actions.set({ haptics })} />
          <Switch label="Timer sound" hint="A short tone when time is up" checked={settings.sound} onChange={(sound) => actions.set({ sound })} />
          <Switch label="Zero-proof only" hint="Hide every drink that contains alcohol" checked={settings.show === 'zero'} onChange={(on) => actions.set({ show: on ? 'zero' : null })} />
        </section>

        {(how === 'button' || how === 'ios') && (
          <section>
            <h2>Put it on your home screen</h2>
            {how === 'button' ? <><p>It opens full screen, like any other app, and works offline.</p><div><button type="button" className="button primary" onClick={install}><Icon name="plus" />Install</button></div></> : <p>In Safari, tap Share, then Add to Home Screen. It opens full screen and works offline.</p>}
          </section>
        )}

        <section>
          <h2>Your data</h2>
          <p>Your bar, lists, notes and recipes are stored only on this device. There is no account and nothing is sent anywhere.</p>
          <div className="inline">
            <button type="button" className="button" onClick={async () => { if (!(await saveFile('smart-bar-backup.json', actions.exportData()))) toast('Could not save the backup'); }}>Save a backup</button>
            <button type="button" className="button" onClick={() => file.current?.click()}>Restore a backup</button>
            <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Choose a backup file" onChange={(e) => void restore(e.target.files?.[0])} />
            <ConfirmButton label="Erase everything" confirm="Tap again to erase" onConfirm={actions.eraseAll} />
          </div>
        </section>

        <section>
          <h2>About</h2>
          <p>Version {__APP_VERSION__}. {RECIPES.length} recipes, {RECIPES.filter((r) => r.base === 'none').length} of them {BASE_LABELS.none.toLowerCase()}. Ingredients are described by style, never by brand, and no company sponsors this app.</p>
          <p>
            <a href={isNative ? `${WEB_URL}privacy.html` : './privacy.html'}>Privacy policy</a>{' · '}
            <a href="https://github.com/KeyserSoze22/smart-bar-mixology" rel="noopener">Source code and support</a>{' · '}
            <a href="#/learn/sensible">Drink sensibly</a>
          </p>
        </section>
      </div>
    </Page>
  );
}
