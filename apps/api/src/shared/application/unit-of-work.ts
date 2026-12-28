/** Callback ichidagi barcha repository chaqiruvlari bitta tranzaksiyada bajariladi. */
export abstract class UnitOfWork {
  abstract run<T>(work: () => Promise<T>): Promise<T>;
}
