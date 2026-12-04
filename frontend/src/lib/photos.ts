/** Unsplash CDN crops. No API key. */
const u = (id: string, w = 800) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`

export const photos = {
  avatar: u('photo-1534528741775-53994a69daeb', 200),
  meal: u('photo-1546069901-ba9599a7e63c', 800),
  fish: u('photo-1467003909585-2f8a72700288', 800),
  salad: u('photo-1512621776951-a57141f2eefd', 800),
  breakfast: u('photo-1495214783159-3503fd1b572d', 800),
  pasta: u('photo-1473093295043-cdd812d0e601', 800),
  oil: u('photo-1505576399279-565b52d4ac71', 900),
  water: u('photo-1548839140-29a749e1cf4d', 400),
  fitness: u('photo-1517836357463-d25dfeac3438', 800),
  health: u('photo-1576091160399-112ba8d25d1d', 800),
  hero: u('photo-1490645935967-10de6ba17061', 900),
  welcome: u('photo-1504674900247-0877df9cc836', 900),
  /** Local branded intro art (lavender HUD, matches app theme). */
  welcomeScan: '/welcome-scan.png',
  scanMood: u('photo-1567620905732-2d1ec7ab7445', 900),
  weekMood: u('photo-1498837167922-ddd27525d352', 900),
}

const mealPool = [photos.meal, photos.fish, photos.salad, photos.breakfast, photos.pasta]

export function mealPhoto(seed = 0) {
  const n = Math.abs(seed) % mealPool.length
  return mealPool[n]
}
