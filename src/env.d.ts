/// <reference types="vite/client" />
/** Filled in from package.json at build time. */
declare const __APP_VERSION__: string;
/** Folder of the text reader's files, with its version: "reader/7.0.0-1/". */
declare const __READER_PATH__: string;
/** Folder of the files that open a PDF, inside the reader's folder. */
declare const __PDF_PATH__: string;
declare const __LABELS_PATH__: string;
/** False in builds for the app stores, which update the app themselves, and in Zero, which has no
 * phone app. Tested directly, so those builds leave the code out. See docs/APP_STORES.md. */
declare const __SELF_UPDATE__: boolean;
/** True only in the alcohol-free edition; see src/lib/edition.ts. */
declare const __ZERO_EDITION__: boolean;
