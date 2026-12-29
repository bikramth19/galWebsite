import {clearSessionCookie} from '../../lib/server/auth.js';
import {checkSameOrigin, methodNotAllowed} from '../../lib/server/http.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  if (!checkSameOrigin(req, res)) return;

  clearSessionCookie(res);
  return res.status(200).json({ok: true});
}
