// ============================================================================
// THE PHOTO WHILE IT IS READ, with a light that moves over it
// ============================================================================
import { useLayoutEffect, useRef } from 'react';

export function Preview({ picture, of }: { picture: HTMLCanvasElement; of: 'menu' | 'bottles' }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => frame.current?.replaceChildren(picture), [picture]);
  return <div className="scan" role="img" aria-label={of === 'menu' ? 'Your photo of the menu' : 'Your photo of the bottles'} ref={frame} />;
}
