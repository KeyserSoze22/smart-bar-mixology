// The same as jsx-runtime.ts, for the development server, which also notes where an element was written.
import type { ElementType, Key } from 'react';
import { Fragment, jsxDEV as make } from 'react/jsx-dev-runtime';
import { translated } from '../lib/language';

export { Fragment };
export type { JSX } from 'react/jsx-runtime';

export const jsxDEV = (type: ElementType, props: object, key: Key | undefined, many: boolean, source?: never, self?: unknown) => make(type, translated(type, props), key, many, source, self);
