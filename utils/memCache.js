const store = new Map();
const inFlight = new Map();
const MAX_ENTRIES = 250;

const pruneIfNeeded = () => {
  const now = Date.now();
  for (const [k, entry] of store.entries()) {
    if (entry.expiresAt <= now) store.delete(k);
  }
  while (store.size > MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
};

const get = (key) => {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
};

const set = (key, value, ttlMs = 180000) => {
  if (store.size >= MAX_ENTRIES) pruneIfNeeded();
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
};

const getOrSet = async (key, ttlMs, loader) => {
  const cached = get(key);
  if (cached !== undefined) return cached;

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = Promise.resolve()
    .then(loader)
    .then((val) => {
      if (val !== undefined) set(key, val, ttlMs);
      inFlight.delete(key);
      return val;
    })
    .catch((err) => {
      inFlight.delete(key);
      throw err;
    });

  inFlight.set(key, promise);
  return promise;
};

const invalidatePrefix = (prefix) => {
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) store.delete(k);
  }
};

const clear = () => {
  store.clear();
};

module.exports = { get, set, getOrSet, invalidatePrefix, clear };
