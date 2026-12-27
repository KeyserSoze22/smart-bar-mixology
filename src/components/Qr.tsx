// ============================================================================
// QR CODE
// Always dark on white with a clear edge, whatever the theme: many cameras cannot
// read a light code on a dark page.
// ============================================================================
import { useMemo } from 'react';
import { encode } from 'uqr';

/** Empty squares around the code. The standard asks for four. */
const EDGE = 4;

/** The dark squares as rows of true and false, with their clear edge. */
export const qrSquares = (text: string): boolean[][] => encode(text, { ecc: text.length > 300 ? 'L' : 'M', border: EDGE }).data;

/** One path for the whole code, with neighboring squares joined into bars. */
export function qrPath(squares: boolean[][]): string {
  let path = '';
  squares.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const start = x;
      while (row[x]) x++;
      if (x > start) path += `M${start} ${y}h${x - start}v1h-${x - start}z`;
    }
  });
  return path;
}

export function Qr({ text, label }: { text: string; label: string }) {
  const squares = useMemo(() => qrSquares(text), [text]);
  return (
    <svg className="qr" viewBox={`0 0 ${squares.length} ${squares.length}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path fill="#07071a" d={qrPath(squares)} />
    </svg>
  );
}
