import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '../domain/ports.js';

const KEY_LENGTH = 64;
const OPTIONS = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const DUMMY_SALT = randomBytes(16);

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, OPTIONS, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

@Injectable()
export class ScryptPasswordHasher extends PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await derive(password, salt);
    return `${salt.toString('base64')}:${key.toString('base64')}`;
  }

  async verify(password: string, hash: string | null): Promise<boolean> {
    const [salt, expected] = hash?.split(':') ?? [];
    if (!salt || !expected) {
      await derive(password, DUMMY_SALT);
      return false;
    }
    const key = await derive(password, Buffer.from(salt, 'base64'));
    return timingSafeEqual(key, Buffer.from(expected, 'base64'));
  }
}
