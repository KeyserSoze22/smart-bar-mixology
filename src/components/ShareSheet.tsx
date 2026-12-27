// ============================================================================
// SHARE A RECIPE
// Shows the picture first, then sends it, or sends the recipe as plain text.
// The picture is ready before the tap, because browsers only open the share menu
// straight after one.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../data/types';
import { drawCard } from '../lib/card';
import { canSharePictures, sharePicture, shareText } from '../lib/device';
import type { Analysis } from '../lib/strength';
import type { UnitSystem } from '../lib/units';
import { Sheet, toast } from './ui';

export function ShareSheet({ recipe, analysis, units, servings, text, onClose }: { recipe: Recipe; analysis: Analysis; units: UnitSystem; servings: number; text: string; onClose: () => void }) {
  const [card, setCard] = useState<{ blob: Blob; address: string } | 'drawing' | 'failed'>('drawing');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true; // the recipe cannot change while the sheet is open
    const drawing = document.querySelector<SVGSVGElement>('.recipe .hero .art');
    const draw = async () => {
      const blob = drawing && (await drawCard(recipe, analysis, units, servings, drawing));
      setCard(blob ? { blob, address: URL.createObjectURL(blob) } : 'failed');
    };
    draw().catch(() => setCard('failed'));
  }, [recipe, analysis, units, servings]);

  const sendPicture = async () => {
    if (typeof card === 'string') return;
    const result = await sharePicture(recipe.name, `${recipe.id}.png`, card.blob);
    if (result === 'saved') toast('Picture saved');
    if (result === 'failed') toast('Could not share the picture');
    if (result !== 'cancelled') onClose();
  };
  const sendText = async () => {
    const result = await shareText(recipe.name, text);
    if (result === 'copied') toast('Recipe copied');
    if (result === 'failed') toast('Could not share from this browser');
    if (result !== 'cancelled') onClose();
  };

  return (
    <Sheet
      title="Share"
      onClose={onClose}
      footer={<>
        <button type="button" className="button" onClick={() => void sendText()}>As text</button>
        <button type="button" className="button primary" disabled={typeof card === 'string'} onClick={() => void sendPicture()}>{canSharePictures() ? 'Send picture' : 'Save picture'}</button>
      </>}
    >
      <div className="share-card" aria-busy={card === 'drawing'}>
        {card === 'failed' ? <p>This device could not draw the picture. You can still send the recipe as text.</p> : card !== 'drawing' && <img src={card.address} width="1080" height="1350" alt={`Picture of the ${recipe.name} recipe`} />}
      </div>
    </Sheet>
  );
}
