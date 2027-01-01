// Keystore-backed storage. Rejects large values, as some devices do.
const device = globalThis.__device;
export const getItemAsync = async (k) => device.secure.get(k) ?? null;
export const setItemAsync = async (k, v) => {
  if (Buffer.byteLength(v) > 2048) throw new Error(`secure store value over 2048 bytes: ${k}`);
  device.secure.set(k, v);
};
export const deleteItemAsync = async (k) => void device.secure.delete(k);
