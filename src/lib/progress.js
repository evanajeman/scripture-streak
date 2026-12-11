const KEY = "scripture-streak-progress-v1";
const todayKey = () => new Date().toLocaleDateString("en-CA");

export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? { days: [], places: {} }; }
  catch { return { days: [], places: {} }; }
}
export function savePlace(collectionId, book, chapter, verses = []) {
  const state = loadProgress();
  state.places[`${collectionId}|${book}`] = { chapter, verses, updatedAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(state));
  return state;
}
export function markRead() {
  const state = loadProgress();
  const today = todayKey();
  if (!state.days.includes(today)) state.days.push(today);
  state.days.sort();
  localStorage.setItem(KEY, JSON.stringify(state));
  return state;
}
export function getStreak(state) {
  const days = new Set(state.days || []);
  const cursor = new Date(); cursor.setHours(0,0,0,0);
  const fmt = d => d.toLocaleDateString("en-CA");
  if (!days.has(fmt(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(fmt(cursor))) { count++; cursor.setDate(cursor.getDate() - 1); }
  return count;
}

export function replaceLocalProgress(progress) {
  const safe = progress && Array.isArray(progress.days) && progress.places && typeof progress.places === "object"
    ? progress : { days: [], places: {} };
  localStorage.setItem(KEY, JSON.stringify(safe));
  return safe;
}

export function mergeProgress(localProgress, cloudProgress) {
  const local = localProgress && typeof localProgress === "object" ? localProgress : { days: [], places: {} };
  const cloud = cloudProgress && typeof cloudProgress === "object" ? cloudProgress : { days: [], places: {} };
  const days = [...new Set([...(local.days || []), ...(cloud.days || [])])].sort();
  const places = { ...(local.places || {}) };
  for (const [key, cloudPlace] of Object.entries(cloud.places || {})) {
    const localPlace = places[key];
    if (!localPlace || new Date(cloudPlace.updatedAt || 0) >= new Date(localPlace.updatedAt || 0)) places[key] = cloudPlace;
  }
  return { days, places };
}
