import {randomBytes, scrypt as scryptCallback, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';

const scrypt = promisify(scryptCallback);
const cost = 32768;
const blockSize = 8;
const parallelization = 1;
const saltLength = 16;
const keyLength = 64;
const options = {N: cost, r: blockSize, p: parallelization, maxmem: 128 * 1024 * 1024};

export async function hashAdminPassword(password) {
  const salt = randomBytes(saltLength);
  const key = await scrypt(password, salt, keyLength, options);
  return `scrypt$${cost}$${blockSize}$${parallelization}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyAdminPassword(password, encodedHash) {
  if (typeof password !== 'string' || typeof encodedHash !== 'string') return false;
  const [algorithm, n, r, p, saltValue, keyValue, extra] = encodedHash.split('$');
  if (algorithm !== 'scrypt' || n !== String(cost) || r !== String(blockSize) ||
      p !== String(parallelization) || !saltValue || !keyValue || extra !== undefined) {
    return false;
  }

  const salt = Buffer.from(saltValue, 'base64url');
  const expectedKey = Buffer.from(keyValue, 'base64url');
  if (salt.length !== saltLength || expectedKey.length !== keyLength) return false;

  const actualKey = await scrypt(password, salt, keyLength, options);
  return timingSafeEqual(actualKey, expectedKey);
}
