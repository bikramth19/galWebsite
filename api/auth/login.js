import {neon} from '@neondatabase/serverless';
import {adminSettings, createSession, setSessionCookie} from '../../lib/server/auth.js';
import {checkSameOrigin, methodNotAllowed, readJsonBody, serverError} from '../../lib/server/http.js';
import {verifyAdminPassword} from '../../lib/server/password.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  if (!checkSameOrigin(req, res)) return;

  try {
    const settings = adminSettings();
    const body = readJsonBody(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (email.length > 254 || password.length > 1024) {
      return res.status(401).json({error: 'Invalid email or password.'});
    }
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');

    const sql = neon(process.env.DATABASE_URL);
    const accounts = await sql`
      SELECT password_hash
      FROM admin_users
      WHERE email = ${email}
      LIMIT 1
    `;
    const validPassword = await verifyAdminPassword(password, accounts[0]?.password_hash);

    if (email !== settings.email || !validPassword) {
      return res.status(401).json({error: 'Invalid email or password.'});
    }

    const token = await createSession(settings.email);
    setSessionCookie(res, token);
    return res.status(200).json({ok: true});
  } catch (error) {
    return serverError(res, error, 'api/auth/login');
  }
}
