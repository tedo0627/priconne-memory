export function iconUrl(id: string, rarity: number, local: string | null) {
  if (local) return import.meta.env.BASE_URL + local;
  const variant = rarity >= 6 ? 60 : rarity >= 3 ? 30 : 10;
  return `${import.meta.env.BASE_URL}icons/${Number(id) + variant}.webp`;
}
