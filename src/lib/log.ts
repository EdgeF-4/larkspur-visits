export function log(tag: string, ...details: unknown[]) {
  console.log(`[${tag}]`, ...details);
}
