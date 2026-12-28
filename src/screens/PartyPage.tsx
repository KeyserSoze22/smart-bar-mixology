// ============================================================================
// PARTY MENU, THE HOST'S SIDE
// The drinks planned in List become a code that guests scan with their camera.
// ============================================================================
import { PictureSheet } from '../components/ShareSheet';
import { Qr, qrSquares } from '../components/Qr';
import { Empty, Icon, Page, toast, useSheet } from '../components/ui';
import { drawMenu } from '../lib/card';
import { shareText, siteUrl } from '../lib/device';
import { ZERO_EDITION } from '../lib/edition';
import { allZero, encodeMenu, MAX_ADDRESS, MAX_TITLE } from '../lib/party';
import { actions, useRecipes, useSaved } from '../state/store';

export default function PartyPage() {
  const recipes = useRecipes();
  const { menu, party } = useSaved();
  const picture = useSheet();
  const drinks = menu.flatMap(({ id }) => recipes.find((r) => r.id === id) ?? []);

  if (!drinks.length) {
    return <Page title="Party menu" back><Empty title="Choose the drinks first" action={<a className="button primary" href="#/all">Browse drinks</a>}>Add drinks to your list, then come back for a code your guests can scan.</Empty></Page>;
  }

  const zero = allZero(drinks);
  const code = encodeMenu(party, drinks);
  const address = `${siteUrl(zero)}#/menu/${code}`;
  const title = party.trim() || 'Drinks menu';
  const send = async () => {
    const result = await shareText(title, `${title}\n\n${drinks.map((d) => d.name).join('\n')}\n\n${address}`);
    if (result === 'copied') toast('Menu copied');
    if (result === 'failed') toast('Could not share from this browser');
  };

  return (
    <Page title="Party menu" back>
      <div className="party">
        <label className="field"><span>Title</span><input value={party} maxLength={MAX_TITLE} placeholder="Friday at ours" autoComplete="off" enterKeyHint="done" onChange={(e) => actions.setParty(e.target.value)} /></label>
        {address.length > MAX_ADDRESS ? (
          <Empty title="Too many drinks for one code" action={<a className="button" href="#/list">Change the list</a>}>Phones struggle to read a code this full. Take a few drinks off your list.</Empty>
        ) : (
          <>
            <Qr text={address} label={`Code that opens the menu “${title}”`} />
            <p className="lead">Guests point their phone’s camera here. They need no app and no account.</p>
            <div className="inline">
              <button type="button" className="button primary" onClick={() => void send()}><Icon name="share" />Send the menu</button>
              <button type="button" className="button" onClick={picture.show}><Icon name="print" />As a picture</button>
              <a className="button" href={`#/menu/${code}`}>See it as a guest</a>
            </div>
          </>
        )}
        <section>
          <h2>{drinks.length === 1 ? '1 drink' : `${drinks.length} drinks`}</h2>
          <ul className="menu">{drinks.map((d) => <li key={d.id}><a href={`#/drink/${d.id}`}>{d.name}</a></li>)}</ul>
          <p className="small">The menu is inside the code, so it is not uploaded anywhere. Guests see names, ingredients and common allergens, never your notes or prices. If you change your list, share the new code.</p>
          {zero && !ZERO_EDITION && <p className="small">There is no alcohol on this menu, so guests are not asked their age.</p>}
        </section>
      </div>
      {picture.open && <PictureSheet title={title} file="party-menu.png" alt={`Picture of the menu “${title}” with its code`} draw={() => drawMenu(title, drinks, qrSquares(address))} onClose={picture.close} />}
    </Page>
  );
}
