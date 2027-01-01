// Plain app storage: a file any backup of the app's data would include.
const device = globalThis.__device;
export default {
  getItem: async (k) => device.plain.get(k) ?? null,
  setItem: async (k, v) => void device.plain.set(k, v),
  removeItem: async (k) => void device.plain.delete(k),
};
