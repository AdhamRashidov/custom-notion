import type { PipeTransform } from '@nestjs/common';
import { idSchema } from '@nova/shared';
import type { z } from 'zod';

/** Kiruvchi ma'lumotni @nova/shared sxemasi bilan tekshiradi; ZodError'ni ErrorFilter ushlaydi. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    return this.schema.parse(value);
  }
}

export const IdPipe = new ZodPipe(idSchema);
