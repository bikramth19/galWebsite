import {readFile} from 'node:fs/promises';
import {neon} from '@neondatabase/serverless';
import {validateBlogPost} from '../lib/server/blog.js';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be set in .env.');
}

const starterPosts = JSON.parse(
  await readFile(new URL('../data/starter-blog-posts.json', import.meta.url), 'utf8')
);
const sql = neon(process.env.DATABASE_URL);
let inserted = 0;

for (const [index, starterPost] of starterPosts.entries()) {
  const post = validateBlogPost({...starterPost, slug: '', status: 'published'});
  const rows = await sql`
    INSERT INTO blog_posts (slug, title, category, excerpt, content, cover_image_url, status, published_at)
    VALUES (
      ${post.slug}, ${post.title}, ${post.category}, ${post.excerpt},
      ${post.content}, ${post.cover_image_url}, ${post.status},
      now() - (${index} * interval '1 second')
    )
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
  `;
  inserted += rows.length;
}

console.log(`${inserted} existing studio articles added to the editable blog library.`);
