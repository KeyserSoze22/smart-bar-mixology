// ============================================================================
// THE WAY TO THE SCREEN
// Every element of every screen is made by these functions, which React provides. This
// puts the translation in between, so the screens themselves know nothing about it. The
// compiler finds this file through "jsxImportSource" in tsconfig.json and vite.config.ts.
// ============================================================================
import type { ElementType, Key } from 'react';
import { Fragment, jsx as make, jsxs as makeMany } from 'react/jsx-runtime';
import { translated } from '../lib/language';

export { Fragment };
export type { JSX } from 'react/jsx-runtime';

export const jsx = (type: ElementType, props: object, key?: Key) => {
  const made = translated(type, props);
  // One child can become several, when a sentence around it changes its order.
  return Array.isArray((made as { children?: unknown }).children) && !Array.isArray((props as { children?: unknown }).children) ? makeMany(type, made, key) : make(type, made, key);
};
export const jsxs = (type: ElementType, props: object, key?: Key) => makeMany(type, translated(type, props), key);
