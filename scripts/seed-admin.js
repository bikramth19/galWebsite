import {neon} from '@neondatabase/serverless';
import {hashAdminPassword} from '../lib/server/password.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!process.env.DATABASE_URL || !email || !password) {
  throw new Error('DATABASE_URL, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in .env.');
}
if (password.length < 16) {
  throw new Error('ADMIN_PASSWORD must contain at least 16 characters.');
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
  throw new Error('ADMIN_EMAIL must be a valid email address.');
}

const passwordHash = await hashAdminPassword(password);
const sql = neon(process.env.DATABASE_URL);
await sql`
  INSERT INTO admin_users (email, password_hash)
  VALUES (${email}, ${passwordHash})
  ON CONFLICT (email) DO UPDATE
  SET password_hash = EXCLUDED.password_hash
`;
console.log('Admin account seeded. The password is stored as a salted scrypt hash.');
