// ============================================================================
// PARTY MENU, THE GUESTS' SIDE
// Opened by scanning the host's code. Everything shown comes from the address, and
// decodeMenu() has already thrown out anything it does not recognize.
// ============================================================================
import { useMemo } from 'react';
import { DrinkArt } from '../components/DrinkArt';
import { Empty, Icon, Page, tintOf } from '../components/ui';
import { inSentence } from '../data/ingredients';
import { decodeMenu, type GuestDrink } from '../lib/party';
import { listWords } from '../lib/steps';
import { analyseRecipe, STRENGTH_LABELS, strengthBand } from '../lib/strength';
import { useSettings } from '../state/store';

const sentence = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

function Drink({ drink: { recipe, name, ingredients, others, alcohol, contains, look } }: { drink: GuestDrink }) {
  // The host's own drinks come without amounts, so their strength is not known.
  const strength = !alcohol ? STRENGTH_LABELS.zero : recipe ? `Strength: ${STRENGTH_LABELS[strengthBand(analyseRecipe(recipe).alcoholGrams)].toLowerCase()}` : 'Contains alcohol';
  const facts = [strength, contains.length > 0 && `Allergens: ${listWords(contains)}`].filter(Boolean).join('. ');
  const inside = (
    <>
      <DrinkArt {...look} />
      <span>
        <b>{name}</b>
        <span>{sentence([...ingredients.filter((id) => id !== 'water').map(inSentence), ...others].join(', '))}</span>
        {facts && <small>{facts}</small>}
      </span>
      {recipe && <Icon name="next" />}
    </>
  );
  return <li style={tintOf(look.colors[Math.floor(look.colors.length / 2)]!)}>{recipe ? <a href={`#/drink/${recipe.id}`}>{inside}</a> : <div>{inside}</div>}</li>;
}

export function MenuPage({ code }: { code: string }) {
  const zero = useSettings().show === 'zero';
  const { title, drinks } = useMemo(() => decodeMenu(code), [code]);
  const shown = zero ? drinks.filter((d) => !d.alcohol) : drinks;
  const hidden = drinks.length - shown.length;
  return (
    <Page title={title || 'Drinks menu'} back>
      {shown.length ? (
        <ul className="guest-menu">{shown.map((d, i) => <Drink key={i} drink={d} />)}</ul>
      ) : (
        <Empty title={hidden ? 'Nothing without alcohol' : 'This menu is empty'} action={<a className="button" href="#/">See all drinks</a>}>{hidden ? 'Every drink on this menu contains alcohol. Ask your host for something else.' : 'The code may be damaged. Ask your host to show it again.'}</Empty>
      )}
      {shown.length > 0 && hidden > 0 && <p>{hidden === 1 ? '1 drink with alcohol is' : `${hidden} drinks with alcohol are`} not shown.</p>}
      {shown.length > 0 && <p className="small">Only egg, milk, nuts, coconut, fish and gluten are listed, and bottles differ. If you have an allergy, ask your host.</p>}
    </Page>
  );
}
