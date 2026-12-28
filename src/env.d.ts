/// <reference types="vite/client" />
/** Filled in from package.json at build time. */
declare const __APP_VERSION__: string;
/** Folder of the text reader's files, with its version: "reader/7.0.0/". */
declare const __READER_PATH__: string;
/** Folder of the files that open a PDF, inside the reader's folder. */
declare const __PDF_PATH__: string;
/** True only in the alcohol-free edition; see src/lib/edition.ts. */
declare const __ZERO_EDITION__: boolean;
