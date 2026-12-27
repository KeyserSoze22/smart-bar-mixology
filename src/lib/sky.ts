// ============================================================================
// THE SKY BY THE CLOCK
// The dark theme's nebulas change color through the day. The names match the
// [data-sky] rules in app.css; "night" is the default look.
// ============================================================================
export type Sky = 'dawn' | 'day' | 'dusk' | 'night';

export const skyAt = (hour: number): Sky => (hour >= 5 && hour < 9 ? 'dawn' : hour >= 9 && hour < 17 ? 'day' : hour >= 17 && hour < 21 ? 'dusk' : 'night');
