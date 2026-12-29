import {neon} from '@neondatabase/serverless';
import {adminSettings, requireAdmin} from '../../lib/server/auth.js';
import {methodNotAllowed, serverError} from '../../lib/server/http.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');

  try {
    adminSettings();
    if (!await requireAdmin(req, res)) return;
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');

    const limit = 50;
    const offsetValue = Number.parseInt(req.query?.offset ?? '0', 10);
    const offset = Number.isSafeInteger(offsetValue) && offsetValue >= 0 ? offsetValue : 0;
    const sql = neon(process.env.DATABASE_URL);
    const [enquiries, counts] = await Promise.all([
      sql`
        SELECT id, name, email, company, service, budget, project, created_at
        FROM enquiries
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      sql`SELECT count(*)::int AS total FROM enquiries`
    ]);

    return res.status(200).json({
      enquiries,
      total: counts[0].total,
      offset,
      limit
    });
  } catch (error) {
    return serverError(res, error, 'api/admin/enquiries');
  }
}
