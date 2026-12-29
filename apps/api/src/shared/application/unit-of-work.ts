export abstract class UnitOfWork {
  /** Callback ichidagi barcha repository chaqiruvlari bitta tranzaksiyada bajariladi. */
  abstract run<T>(work: () => Promise<T>): Promise<T>;
  /** Tranzaksiya muvaffaqiyatli tugagach bajariladi, bekor bo'lsa umuman; tranzaksiyasiz darhol. */
  abstract afterCommit(work: () => void): void;
}
