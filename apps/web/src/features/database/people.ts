/** Filtrdagi "Me": har kim o'zini ko'radi. */
export const ME = 'me';

/** Jadvaldagi odamlarning ismi va ko'rayotgan odamning o'zi (kirmagan bo'lsa yo'q). */
export type People = { nameOf: (id: string) => string; me?: string };
export const NOBODY: People = { nameOf: () => 'Unknown person' };
