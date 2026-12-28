// ============================================================================
// DRINK ILLUSTRATIONS
// Draws every drink from its own data: glass shape, liquid colours, ice, foam,
// rim and garnish. No photos, so nothing to license or download, and a drink
// you invent yourself gets a picture too.
//
// Drawing order: stem, liquid (clipped to the glass), ice, foam, garnish, then
// the glass outline and highlight. Coordinates are in a 120 x 140 box.
// ============================================================================
import { memo, useId, type ReactNode } from 'react';
import type { GarnishArt, GlassId, Ice } from '../data/types';
import { glow } from '../lib/color';

interface Shape {
  /** Inside of the bowl. */
  bowl: string;
  /** Where the liquid starts and ends, top to bottom. */
  top: number;
  bottom: number;
  /** Rim: left x, right x and y. */
  rim: [number, number, number];
  stem?: [from: number, to: number];
  handle?: string;
  /** Solid vessels hide the drink, so only the surface shows. */
  solid?: [light: string, dark: string];
}

const SHAPES: Record<GlassId, Shape> = {
  coupe: { bowl: 'M20 36C20 62 38 76 60 76S100 62 100 36Z', top: 43, bottom: 76, rim: [20, 100, 36], stem: [76, 128] },
  martini: { bowl: 'M14 32L60 82L106 32Z', top: 40, bottom: 82, rim: [14, 106, 32], stem: [82, 128] },
  rocks: { bowl: 'M24 62L30 124Q31 130 37 130H83Q89 130 90 124L96 62Z', top: 74, bottom: 130, rim: [24, 96, 62] },
  highball: { bowl: 'M33 26L37 125Q37 130 42 130H78Q83 130 83 125L87 26Z', top: 38, bottom: 130, rim: [33, 87, 26] },
  collins: { bowl: 'M37 14L40 125Q40 130 45 130H75Q80 130 80 125L83 14Z', top: 27, bottom: 130, rim: [37, 83, 14] },
  hurricane: { bowl: 'M34 16C32 42 46 52 42 76C39 98 48 114 60 114S81 98 78 76C74 52 88 42 86 16Z', top: 28, bottom: 114, rim: [34, 86, 16], stem: [114, 128] },
  wine: { bowl: 'M31 22C24 60 36 88 60 88S96 60 89 22Z', top: 42, bottom: 88, rim: [31, 89, 22], stem: [88, 128] },
  flute: { bowl: 'M47 12C43 56 48 92 60 92S77 56 73 12Z', top: 24, bottom: 92, rim: [47, 73, 12], stem: [92, 128] },
  mug: { bowl: 'M28 44L31 122Q32 130 40 130H76Q84 130 85 122L88 44Z', top: 56, bottom: 130, rim: [28, 88, 44], handle: 'M88 58C112 54 112 106 86 108' },
  copper: { bowl: 'M26 46C24 76 28 130 38 130H78C88 130 92 76 90 46Z', top: 46, bottom: 130, rim: [26, 90, 46], handle: 'M90 60C113 57 113 106 88 109', solid: ['#e0935e', '#a9592c'] },
  julep: { bowl: 'M30 46L38 124Q39 130 45 130H75Q81 130 82 124L90 46Z', top: 46, bottom: 130, rim: [30, 90, 46], solid: ['#e3e8ea', '#9aa6ab'] },
  margarita: { bowl: 'M12 34C12 54 32 58 40 64C44 78 50 84 60 84S76 78 80 64C88 58 108 54 108 34Z', top: 41, bottom: 84, rim: [12, 108, 34], stem: [84, 128] },
  tiki: { bowl: 'M34 26C30 58 30 100 37 124Q39 130 46 130H74Q81 130 83 124C90 100 90 58 86 26Z', top: 26, bottom: 130, rim: [34, 86, 26], solid: ['#3f9a93', '#1d5f5b'] },
  pint: { bowl: 'M30 18L38 125Q39 130 44 130H76Q81 130 82 125L90 18Z', top: 32, bottom: 130, rim: [30, 90, 18] },
};

// --- Ice --------------------------------------------------------------------
/** Fixed positions, as fractions of the liquid area, so art never flickers. */
const CUBES = [[0.24, 0.1, -12], [0.6, 0.05, 14], [0.38, 0.34, 22], [0.7, 0.36, -16], [0.26, 0.62, 8], [0.6, 0.68, -20]] as const;
const CHIPS = Array.from({ length: 34 }, (_, i) => [((i * 37) % 100) / 100, ((i * 61) % 100) / 100, (i * 47) % 90] as const);

function IceArt({ ice, shape }: { ice: Ice; shape: Shape }) {
  const [left, right] = shape.rim;
  const width = right - left;
  const height = shape.bottom - shape.top;
  const at = (fx: number, fy: number): [number, number] => [left + fx * width, shape.top + fy * height];
  if (ice === 'cubes') {
    const size = Math.min(19, width * 0.32);
    return CUBES.map(([fx, fy, turn], i) => {
      const [x, y] = at(fx, fy);
      return <rect key={i} x={x - size / 2} y={y - 3} width={size} height={size} rx="3.5" transform={`rotate(${turn} ${x} ${y})`} className="art-ice" />;
    });
  }
  if (ice === 'large') {
    const [x, y] = at(0.5, 0.42);
    return <rect x={x - 18} y={y - 21} width="36" height="36" rx="5" transform={`rotate(-7 ${x} ${y})`} className="art-ice" />;
  }
  if (ice === 'crushed') {
    return CHIPS.map(([fx, fy, turn], i) => {
      const [x, y] = at(fx, fy * 0.9 - 0.04);
      return <path key={i} d={`M${x - 4} ${y + 3}l3-7 5 3 1 5Z`} transform={`rotate(${turn} ${x} ${y})`} className="art-ice" />;
    });
  }
  return null;
}

// --- Garnishes --------------------------------------------------------------
const CITRUS: Partial<Record<GarnishArt, [rind: string, flesh: string]>> = {
  lime: ['#4d8f2d', '#cfe59a'],
  lemon: ['#e5b91d', '#fbeb9c'],
  orange: ['#e8761a', '#fcc27a'],
  grapefruit: ['#ea8b5a', '#f58c86'],
};

/** A citrus wheel sitting on the rim. */
const wheel = (x: number, y: number, [rind, flesh]: [string, string]): ReactNode => (
  <g>
    <circle cx={x} cy={y} r="13" fill={rind} />
    <circle cx={x} cy={y} r="11" fill="#fff8e6" />
    <circle cx={x} cy={y} r="9.6" fill={flesh} />
    {[0, 45, 90, 135].map((a) => (
      <line key={a} x1={x - 9.6} y1={y} x2={x + 9.6} y2={y} transform={`rotate(${a} ${x} ${y})`} stroke="#fff8e6" strokeWidth="1.3" />
    ))}
  </g>
);

const leaf = (x: number, y: number, turn: number, fill: string, key?: number): ReactNode => (
  <path key={key} d={`M${x} ${y}c-8-6-8-16 0-22c8 6 8 16 0 22Z`} transform={`rotate(${turn} ${x} ${y})`} fill={fill} />
);

function Garnish({ art, shape }: { art: GarnishArt; shape: Shape }) {
  const [left, right, rimY] = shape.rim;
  const mid = (left + right) / 2;
  const top = shape.solid ? rimY : shape.top;
  const citrus = CITRUS[art];
  if (citrus) return wheel(right - 5, rimY + 2, citrus);
  switch (art) {
    case 'peel':
      return <path d={`M${right - 15} ${top + 3}c10-3 4-13 13-14s6 12 15 7`} fill="none" stroke="#e9a21f" strokeWidth="5" strokeLinecap="round" />;
    case 'cherry':
      return (
        <g>
          <path d={`M${mid + 11} ${top}q3-14 13-19`} fill="none" stroke="#5b3a22" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx={mid + 10} cy={top + 4} r="6.5" fill="#a3122b" />
          <circle cx={mid + 8} cy={top + 2} r="1.7" fill="#fff" opacity=".6" />
        </g>
      );
    case 'mint':
    case 'basil': {
      const [a, b] = art === 'mint' ? ['#3f8f4a', '#5fb163'] : ['#3b7d2c', '#5a9d3c'];
      return <g>{[[-52, a], [48, a], [-22, b], [18, b]].map(([turn, fill], i) => leaf(mid + 8, top + 3, turn as number, fill as string, i))}</g>;
    }
    case 'olive':
      return (
        <g>
          <line x1={mid - 26} y1={top + 14} x2={right - 4} y2={rimY - 9} stroke="#8a7a5c" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx={mid - 6} cy={top + 5.5} rx="7.5" ry="6" fill="#8d9a3a" />
          <circle cx={mid - 11} cy={top + 7} r="2" fill="#c23b22" />
        </g>
      );
    case 'celery':
      return (
        <g>
          <path d={`M${mid + 2} ${top + 30}L${mid + 13} ${rimY - 22}l7 2L${mid + 11} ${top + 30}Z`} fill="#a9cf74" />
          {leaf(mid + 15, rimY - 18, -16, '#6ea43e', 1)}
          {leaf(mid + 17, rimY - 17, 32, '#86ba52', 2)}
        </g>
      );
    case 'pineapple':
      return (
        <g>
          {[-34, -8, 20].map((turn, i) => leaf(right - 7, rimY - 7, turn, i === 1 ? '#5b9b45' : '#447f36', i))}
          <path d={`M${right - 20} ${rimY - 8}Q${right - 6} ${rimY - 15} ${right + 8} ${rimY - 6}L${right - 7} ${rimY + 17}Z`} fill="#f5c945" stroke="#c98a1c" strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    case 'berry':
      return (
        <g>
          {[[-3, 2, '#6b1f4d'], [7, 1, '#8c2a57'], [2, -6, '#4c1840']].map(([dx, dy, fill], i) => (
            <circle key={i} cx={mid + 6 + (dx as number)} cy={top + (dy as number)} r="5.4" fill={fill as string} />
          ))}
          {leaf(mid + 15, top - 2, 52, '#4b8f47')}
        </g>
      );
    case 'strawberry':
      return (
        <g>
          <path d={`M${right - 15} ${rimY - 5}q11-8 20 1q2 13-11 21q-12-9-9-22Z`} fill="#d42a37" />
          {[-60, -20, 22].map((turn, i) => <path key={i} d={`M${right - 5} ${rimY - 6}l-3-8 6 0Z`} transform={`rotate(${turn} ${right - 5} ${rimY - 6})`} fill="#4b8f3b" />)}
          {[[-9, 2], [-2, 0], [-6, 8], [1, 7]].map(([dx, dy], i) => <circle key={i} cx={right + dx!} cy={rimY + dy!} r="1" fill="#ffd98a" />)}
        </g>
      );
    case 'cucumber':
      return (
        <g>
          <circle cx={right - 5} cy={rimY + 2} r="12" fill="#5b8f3c" />
          <circle cx={right - 5} cy={rimY + 2} r="10.2" fill="#dcedbb" />
          {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx={right - 5} cy={rimY - 3} rx="1.1" ry="2.2" fill="#b4d184" transform={`rotate(${a} ${right - 5} ${rimY + 2})`} />)}
        </g>
      );
    case 'dust':
      return <g fill="#7a4a24">{Array.from({ length: 15 }, (_, i) => <circle key={i} cx={mid - 21 + i * 3} cy={top + 0.5 + ((i * 5) % 4) * 1.1} r={0.8 + ((i * 2) % 3) * 0.35} />)}</g>;
    case 'beans':
      return (
        <g>
          {[-9, 0, 9].map((dx, i) => (
            <g key={i} transform={`rotate(${dx * 4} ${mid + dx} ${top + 3})`}>
              <ellipse cx={mid + dx} cy={top + 3} rx="4.4" ry="2.9" fill="#2c140a" />
              <line x1={mid + dx - 3} y1={top + 3} x2={mid + dx + 3} y2={top + 3} stroke="#8a5a3c" strokeWidth=".9" />
            </g>
          ))}
        </g>
      );
    case 'chili':
      return (
        <g>
          {[[-6, 3], [7, 5], [1, -4]].map(([dx, dy], i) => (
            <g key={i}>
              <circle cx={mid + dx!} cy={top + dy!} r="5" fill="#3f8a34" />
              <circle cx={mid + dx!} cy={top + dy!} r="3" fill="#d4e8a8" />
            </g>
          ))}
        </g>
      );
    case 'rosemary':
      return (
        <g stroke="#4d7d4c" strokeLinecap="round">
          <line x1={mid} y1={top + 14} x2={mid + 18} y2={rimY - 24} strokeWidth="2" />
          {Array.from({ length: 8 }, (_, i) => {
            const x = mid + 4 + i * 1.9;
            const y = top + 3 - i * ((top - rimY + 25) / 8);
            return <path key={i} d={`M${x} ${y}l-6-4M${x} ${y}l7-1`} strokeWidth="1.7" />;
          })}
        </g>
      );
    case 'cinnamon':
      return <line x1={mid - 4} y1={top + 22} x2={mid + 18} y2={rimY - 20} stroke="#8a4b22" strokeWidth="6.5" strokeLinecap="round" />;
    default:
      return null;
  }
}

// --- The complete drawing ---------------------------------------------------
export interface DrinkArtProps {
  glass: GlassId;
  colors: string[];
  ice?: Ice;
  art?: GarnishArt;
  foam?: boolean;
  rim?: 'salt' | 'chili' | 'sugar';
  /** Trims the empty space above short glasses, for when art stands alone. */
  crop?: boolean;
  /** Adds a ring and a moon. For one large drawing, not a whole list. */
  orbit?: boolean;
}

const RIM_COLOURS = { salt: '#ffffff', sugar: '#ffffff', chili: '#cf4a22' };

export const DrinkArt = memo(function DrinkArt({ glass, colors, ice = 'none', art = 'none', foam, rim, crop, orbit }: DrinkArtProps) {
  const id = useId();
  const shape = SHAPES[glass];
  const [left, right, rimY] = shape.rim;
  const surface = colors.at(-1)!;
  const y = crop ? Math.max(0, rimY - 27) : 0;
  // The planet takes the drink's color and sits behind the bowl, a little off center.
  const light = glow(colors[Math.floor(colors.length / 2)]!);
  const planet = { x: 64, y: (rimY + shape.bottom) / 2 - 3 };
  const tilt = `rotate(${parseInt(light.slice(3, 5), 16) % 2 ? -17 : 15} ${planet.x} ${planet.y})`;
  return (
    <svg viewBox={`0 ${y} 120 ${140 - y}`} className="art" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}c`}><path d={shape.bowl} /></clipPath>
        <linearGradient id={`${id}l`} x1="0" y1="1" x2="0" y2="0">
          {colors.map((colour, i) => <stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={colour} />)}
        </linearGradient>
        <radialGradient id={`${id}p`} cx=".32" cy=".26" r=".82">
          <stop offset="0" stopColor={light} stopOpacity=".95" />
          <stop offset=".5" stopColor={light} stopOpacity=".42" />
          <stop offset="1" stopColor={light} stopOpacity=".05" />
        </radialGradient>
        <radialGradient id={`${id}g`}><stop stopOpacity=".62" /><stop offset=".55" stopOpacity=".34" /><stop offset="1" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}w`}><stop stopColor={light} stopOpacity=".6" /><stop offset="1" stopColor={light} stopOpacity="0" /></radialGradient>
        {shape.solid && (
          <linearGradient id={`${id}s`} x1="0" x2="1">
            <stop offset="0" stopColor={shape.solid[1]} />
            <stop offset=".35" stopColor={shape.solid[0]} />
            <stop offset="1" stopColor={shape.solid[1]} />
          </linearGradient>
        )}
      </defs>

      {/* Light comes from the top left: a shadow under the glass, and the drink's color thrown to the right. */}
      <ellipse cx="74" cy="132" rx="44" ry="7" fill={`url(#${id}w)`} />
      <ellipse cx="62" cy="131" rx="34" ry="5" fill={`url(#${id}g)`} />

      <g className="art-sky">
        <circle className="art-planet" cx={planet.x} cy={planet.y} r="45" fill={`url(#${id}p)`} />
        {orbit && <path className="art-orbit" pathLength="100" d={`M${planet.x - 66} ${planet.y}a66 15 0 0 1 132 0`} transform={tilt} fill="none" stroke={light} strokeWidth="1.8" strokeLinecap="round" opacity=".7" />}
      </g>

      {shape.stem && (
        <g className="art-stem">
          <line x1="60" y1={shape.stem[0]} x2="60" y2={shape.stem[1]} strokeWidth="4" />
          <path d={`M38 ${shape.stem[1] + 3}Q60 ${shape.stem[1] - 5} 82 ${shape.stem[1] + 3}`} strokeWidth="3.4" />
        </g>
      )}
      {shape.handle && <path d={shape.handle} fill="none" stroke={shape.solid?.[1] ?? 'currentColor'} strokeWidth="5" className={shape.solid ? '' : 'art-line'} />}

      {shape.solid ? (
        <g>
          <path d={shape.bowl} fill={`url(#${id}s)`} />
          {glass === 'tiki' && [54, 78, 102].map((y) => <path key={y} d={`M31 ${y}Q60 ${y + 7} 89 ${y}`} fill="none" stroke="#0f403d" strokeWidth="2.4" opacity=".5" />)}
          <ellipse cx={(left + right) / 2} cy={rimY} rx={(right - left) / 2} ry="5.5" fill={surface} stroke={shape.solid[1]} strokeWidth="2" />
          {ice !== 'none' && [-14, 0, 13].map((dx, i) => <rect key={i} x={(left + right) / 2 + dx - 6} y={rimY - 7 - (i % 2) * 3} width="12" height="10" rx="2.5" className="art-ice" transform={`rotate(${dx} ${(left + right) / 2 + dx} ${rimY})`} />)}
        </g>
      ) : (
        <g clipPath={`url(#${id}c)`}>
          <path d={shape.bowl} className="art-glass" />
          <rect className="art-liquid" x="0" y={shape.top} width="120" height={shape.bottom - shape.top} fill={`url(#${id}l)`} />
          <g className="art-drop"><IceArt ice={ice} shape={shape} /></g>
          {ice === 'blended' && <path d={`M${left} ${shape.top + 3}q${(right - left) / 4}-15 ${(right - left) / 2}-9t${(right - left) / 2} 9v5H${left}Z`} fill={surface} />}
          {foam && <rect x="0" y={shape.top - 5} width="120" height="8" fill="#fffaf0" opacity=".92" />}
        </g>
      )}

      {rim && <line x1={left} y1={rimY} x2={rim === 'sugar' ? right : (left + right) / 2} y2={rimY} stroke={RIM_COLOURS[rim]} strokeWidth="5.5" strokeDasharray="1.5 1.7" className="art-rim" />}
      {!shape.solid && (
        <g className="art-line">
          <path d={shape.bowl} fill="none" strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      )}
      {!shape.solid && <path d={`M${left + 8} ${rimY + 10}L${left + 11} ${Math.min(shape.bottom - 14, rimY + 40)}`} stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".5" clipPath={`url(#${id}c)`} />}
      <g className="art-garnish"><Garnish art={art} shape={shape} /></g>
      {orbit && (
        <g className="art-sky" transform={tilt}>
          <path className="art-orbit" pathLength="100" d={`M${planet.x + 66} ${planet.y}a66 15 0 0 1 -132 0`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity=".85" />
          <circle className="art-moon" cx={planet.x - 40} cy={planet.y + 12} r="4.2" fill="#fff" />
        </g>
      )}
    </svg>
  );
});
