export const NEXT: string;
export function nextVersion(folder: string, change?: (path: string, data: Buffer) => Buffer): Map<string, Buffer>;
