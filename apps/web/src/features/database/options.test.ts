import { moveOption, type Property, type StatusGroup } from '@nova/shared';
import { expect, it } from 'vitest';
import { dropPlace, optionGroups, stepPlace } from './options';

const option = (id: string, group?: StatusGroup) => ({
  id,
  name: id,
  color: 'gray' as const,
  group,
});
/** Saqlangan tartibda guruhlar aralash */
const status: Property = {
  id: 's',
  name: 'Status',
  type: 'status',
  options: [option('d', 'complete'), option('a', 'todo'), option('e', 'complete'), option('b')],
};
const shape = (property: Property, id: string, to: ReturnType<typeof stepPlace>) =>
  optionGroups({ ...property, options: moveOption(property.options, id, to!) }).map((g) =>
    g.options.map((o) => o.id).join(''),
  );

it('sudralgan variant aynan tashlangan joyga tushadi, boshqa va bo`sh guruhga ham', () => {
  const drop = (id: string, target: string, after: boolean) =>
    shape(status, id, dropPlace(status, id, { id: target, after }));
  expect(drop('a', 'b', true)).toEqual(['ba', '', 'de']);
  expect(drop('b', 'a', false)).toEqual(['ba', '', 'de']);
  expect(drop('a', 'e', false)).toEqual(['b', '', 'dae']);
  expect(drop('a', 'd', false)).toEqual(['b', '', 'ade']);
  expect(drop('a', 'in_progress', true)).toEqual(['b', 'a', 'de']);
  expect(drop('e', 'todo', false)).toEqual(['eab', '', 'd']);
});

it('strelka bilan guruh chetidan qo`shnisiga o`tadi', () => {
  expect(shape(status, 'a', stepPlace(status, 'a', 1))).toEqual(['ba', '', 'de']);
  expect(shape(status, 'b', stepPlace(status, 'b', 1))).toEqual(['a', 'b', 'de']);
  expect(shape(status, 'e', stepPlace(status, 'e', -1))).toEqual(['ab', '', 'ed']);
  expect(shape(status, 'd', stepPlace(status, 'd', -1))).toEqual(['ab', 'd', 'e']);
  expect(stepPlace(status, 'a', -1)).toBeNull();
  expect(stepPlace(status, 'e', 1)).toBeNull();
  const select: Property = { ...status, type: 'select' };
  expect(shape(select, 'b', stepPlace(select, 'b', -1))).toEqual(['dabe']);
  expect(stepPlace(select, 'b', 1)).toBeNull();
});
