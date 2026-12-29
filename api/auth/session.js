import {adminSettings, isAdminSession} from '../../lib/server/auth.js';
import {methodNotAllowed, serverError} from '../../lib/server/http.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');

  try {
    adminSettings();
    return res.status(200).json({authenticated: await isAdminSession(req)});
  } catch (error) {
    return serverError(res, error, 'api/auth/session');
  }
}
