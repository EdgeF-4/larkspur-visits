// Plain app storage: an unencrypted database in the app's private folder.
const device = globalThis.__device;
export default {
  getItem: async (k) => device.plain.get(k) ?? null,
  setItem: async (k, v) => void device.plain.set(k, v),
  removeItem: async (k) => void device.plain.delete(k),
};
