// ============================================================================
// SHARE A PICTURE
// Shows the picture first, then sends it, with an optional plain-text choice.
// The picture is ready before the tap, because browsers only open the share menu
// straight after one.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { canSharePictures, sharePicture, shareText } from '../lib/device';
import { Sheet, toast } from './ui';

export function PictureSheet({ title, file, alt, draw, text, onClose }: { title: string; file: string; alt: string; draw: () => Promise<Blob | null>; text?: string; onClose: () => void }) {
  const [card, setCard] = useState<{ blob: Blob; address: string } | 'drawing' | 'failed'>('drawing');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true; // what it shows cannot change while the sheet is open
    draw()
      .then((blob) => setCard(blob ? { blob, address: URL.createObjectURL(blob) } : 'failed'))
      .catch(() => setCard('failed'));
  }, [draw]);

  const sendPicture = async () => {
    if (typeof card === 'string') return;
    const result = await sharePicture(title, file, card.blob);
    if (result === 'saved') toast('Picture saved');
    if (result === 'failed') toast('Could not share the picture');
    if (result !== 'cancelled') onClose();
  };
  const sendText = async () => {
    const result = await shareText(title, text ?? '');
    if (result === 'copied') toast('Recipe copied');
    if (result === 'failed') toast('Could not share from this browser');
    if (result !== 'cancelled') onClose();
  };

  return (
    <Sheet
      title="Share"
      onClose={onClose}
      footer={<>
        {text && <button type="button" className="button" onClick={() => void sendText()}>As text</button>}
        <button type="button" className="button primary" disabled={typeof card === 'string'} onClick={() => void sendPicture()}>{canSharePictures() ? 'Send picture' : 'Save picture'}</button>
      </>}
    >
      <div className="share-card" aria-busy={card === 'drawing'}>
        {card === 'failed' ? <p>This device could not draw the picture.{text && ' You can still send it as text.'}</p> : card !== 'drawing' && <img src={card.address} width="1080" height="1350" alt={alt} />}
      </div>
    </Sheet>
  );
}
