import {neon} from '@neondatabase/serverless';
import {adminSettings, requireAdmin} from '../../lib/server/auth.js';
import {checkSameOrigin, methodNotAllowed, readJsonBody, serverError} from '../../lib/server/http.js';

function slugConflict(res) {
  return res.status(409).json({error: 'That blog URL is already in use.'});
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'PUT'].includes(req.method)) return methodNotAllowed(res, 'GET, POST, PUT');
  if (req.method !== 'GET' && !checkSameOrigin(req, res)) return;

  try {
    adminSettings();
    if (!await requireAdmin(req, res)) return;
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');

    const sql = neon(process.env.DATABASE_URL);
    if (req.method === 'GET') {
      const posts = await sql`
        SELECT id, slug, title, category, excerpt, content, cover_image_url,
          status, created_at, updated_at, published_at
        FROM blog_posts
        ORDER BY updated_at DESC, id DESC
      `;
      return res.status(200).json({posts});
    }

    const body = readJsonBody(req);
    const {validateBlogPost} = await import('../../lib/server/blog.js');
    let post;
    try {
      post = validateBlogPost(body);
    } catch (error) {
      return res.status(400).json({error: error.message});
    }

    if (req.method === 'POST') {
      try {
        const rows = await sql`
          INSERT INTO blog_posts (slug, title, category, excerpt, content, cover_image_url, status, published_at)
          VALUES (
            ${post.slug}, ${post.title}, ${post.category}, ${post.excerpt},
            ${post.content}, ${post.cover_image_url}, ${post.status},
            CASE WHEN ${post.status} = 'published' THEN now() ELSE NULL END
          )
          RETURNING id, slug, title, category, excerpt, content, cover_image_url,
            status, created_at, updated_at, published_at
        `;
        return res.status(201).json({post: rows[0]});
      } catch (error) {
        if (error.code === '23505') return slugConflict(res);
        throw error;
      }
    }

    const id = typeof body.id === 'string' ? body.id : String(body.id ?? '');
    if (!/^\d{1,20}$/.test(id)) return res.status(400).json({error: 'Invalid blog post id.'});
    try {
      const rows = await sql`
        UPDATE blog_posts
        SET slug = ${post.slug},
          title = ${post.title},
          category = ${post.category},
          excerpt = ${post.excerpt},
          content = ${post.content},
          cover_image_url = ${post.cover_image_url},
          status = ${post.status},
          updated_at = now(),
          published_at = CASE
            WHEN ${post.status} = 'published' THEN COALESCE(published_at, now())
            ELSE NULL
          END
        WHERE id = ${id}
        RETURNING id, slug, title, category, excerpt, content, cover_image_url,
          status, created_at, updated_at, published_at
      `;
      if (rows.length === 0) return res.status(404).json({error: 'Blog post not found.'});
      return res.status(200).json({post: rows[0]});
    } catch (error) {
      if (error.code === '23505') return slugConflict(res);
      throw error;
    }
  } catch (error) {
    return serverError(res, error, 'api/admin/blogs');
  }
}
