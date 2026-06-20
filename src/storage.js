// Browser localStorage-backed persistence, exposed as `window.storage`.
//
// The app reads/writes through an async interface:
//   await window.storage.get(key)  -> null | { value: string }
//   await window.storage.set(key, value)
//
// Keeping this as the single source of persistence means swapping in a
// remote backend later only requires changing this file.

const storage = {
  async get(key) {
    try {
      const value = localStorage.getItem(key);
      return value == null ? null : { value };
    } catch (e) {
      console.error("storage get failed", e);
      return null;
    }
  },
  async set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.error("storage set failed", e);
    }
  },
  async remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.error("storage remove failed", e);
    }
  },
};

if (typeof window !== "undefined") {
  window.storage = storage;
}

export default storage;
