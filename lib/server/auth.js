import {errors, jwtVerify, SignJWT} from 'jose';

const cookieName = 'admin_session';
const sessionLifetime = 60 * 60 * 8;
const issuer = 'gal-uri-studio-admin';

export function adminSettings() {
  const {ADMIN_EMAIL, SESSION_SECRET} = process.env;
  if (!ADMIN_EMAIL || !SESSION_SECRET) throw new Error('ADMIN_EMAIL and SESSION_SECRET must be configured.');
  if (Buffer.byteLength(SESSION_SECRET) < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 bytes.');
  }
  return {email: ADMIN_EMAIL.trim().toLowerCase()};
}

function sessionKey() {
  return new TextEncoder().encode(process.env.SESSION_SECRET);
}

export async function createSession(email) {
  return new SignJWT({})
    .setProtectedHeader({alg: 'HS256'})
    .setIssuer(issuer)
    .setSubject(email)
    .setIssuedAt()
    .setExpirationTime(`${sessionLifetime}s`)
    .sign(sessionKey());
}

function getCookie(req) {
  const cookieHeader = req.headers.cookie || '';
  const tokenCookie = cookieHeader.split(';').map(part => part.trim())
    .find(part => part.startsWith(`${cookieName}=`));
  if (!tokenCookie) return '';
  try {
    return decodeURIComponent(tokenCookie.slice(cookieName.length + 1));
  } catch {
    return '';
  }
}

export async function isAdminSession(req) {
  const token = getCookie(req);
  if (!token) return false;

  const key = sessionKey();
  try {
    const {payload} = await jwtVerify(token, key, {issuer});
    return payload.sub === adminSettings().email;
  } catch (error) {
    if (error instanceof errors.JOSEError) return false;
    throw error;
  }
}

function secureCookie() {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function setSessionCookie(res, token) {
  const secure = secureCookie() ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${cookieName}=${encodeURIComponent(token)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${sessionLifetime}${secure}`);
}

export function clearSessionCookie(res) {
  const secure = secureCookie() ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${cookieName}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
}

export function requireAdmin(req, res) {
  return isAdminSession(req).then(authenticated => {
    if (!authenticated) res.status(401).json({error: 'Please sign in to view enquiries.'});
    return authenticated;
  });
}
