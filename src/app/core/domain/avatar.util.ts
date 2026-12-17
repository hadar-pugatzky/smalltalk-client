import { AVATAR_COLORS } from '../consts/apps.consts';

const HASH_SEED = 7;
const HASH_MULTIPLIER = 31;
const HASH_MODULUS = 1_000_003;

/** A stable colour for an id: the server's hash, so apps and people keep the colours they had. */
export function avatarColor(id: string): string {
  const hash = [...id].reduce(
    (sum, character) => (sum * HASH_MULTIPLIER + character.charCodeAt(0)) % HASH_MODULUS,
    HASH_SEED,
  );
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

/** The first letter of a name (uppercase for Latin). */
export function avatarLetter(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? '';
}
