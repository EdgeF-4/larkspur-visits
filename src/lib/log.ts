// Development builds log what happened and which record, never its contents.
// Release builds log nothing.
declare const __DEV__: boolean;

export function log(tag: string, event: string, ids: { visit?: string } = {}) {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return;
  console.log(`[${tag}] ${event}`, ids.visit ?? '');
}
