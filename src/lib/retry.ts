// Retry a network read a few times. The random part only spreads retries out
// so that many phones do not reconnect in the same instant.
export async function withRetry<T>(run: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await run();
    } catch (err) {
      last = err;
      const jitter = Math.floor(Math.random() * 200);
      await new Promise((done) => setTimeout(done, 300 * (i + 1) + jitter));
    }
  }
  throw last;
}
