// ============================================================================
// PAGE GUARD: a second lock behind the content security policy
//
// 1. Trusted Types: the policy in vite.config.ts makes the browser refuse text that is about
//    to become HTML or code. Only addresses of scripts are let through, and only inside
//    this app's own folder: other projects can share a github.io address.
// 2. Framing: another site could show this one in an invisible frame and steer someone's
//    taps. The host cannot send the header that forbids it, so the app does not start there.
//
// main.tsx imports this before anything else.
// ============================================================================
interface Factory {
  createPolicy: (name: string, rules: { createScriptURL: (address: string) => string }) => unknown;
}
const { trustedTypes } = window as { trustedTypes?: Factory };

const page = window.location.href.split('#')[0]!;
const folder = new URL('.', page).href;
/** Gives the address back if it is one of this app's own files. */
export function ownScript(address: string, within = folder): string {
  if (!new URL(address, within).href.startsWith(within)) throw new Error('Blocked: not one of our own scripts');
  return address;
}
trustedTypes?.createPolicy('default', { createScriptURL: (address) => ownScript(address) });

/** True when another page shows this one inside itself. */
export const framed: boolean = window.top !== window.self;
