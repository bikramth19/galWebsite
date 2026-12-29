import {neon} from '@neondatabase/serverless';
import {methodNotAllowed, serverError} from '../lib/server/http.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  if (req.method !== 'GET') return methodNotAllowed(res, 'GET');
  if (!process.env.DATABASE_URL) {
    return serverError(res, new Error('DATABASE_URL is not configured.'), 'api/blog');
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const posts = await sql`
      SELECT id, slug, title, category, excerpt, content, cover_image_url, published_at
      FROM blog_posts
      WHERE status = 'published'
      ORDER BY published_at DESC, id DESC
    `;
    return res.status(200).json({posts});
  } catch (error) {
    return serverError(res, error, 'api/blog');
  }
}
