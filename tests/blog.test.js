import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {decodeBlogImage} from '../lib/server/blog-image.js';
import {isPublicBlogImage, sanitizeBlogContent, validateBlogPost} from '../lib/server/blog.js';

test('normalizes blog slugs and sanitizes unsafe article HTML', () => {
  const post = validateBlogPost({
    title: '  A New Design Story ',
    slug: '',
    category: 'Design',
    excerpt: 'A short introduction.',
    content: '<p>Hello <strong>readers</strong>.</p><script>alert(1)</script><img src="https://evil.example/track.png">',
    cover_image_url: 'https://store.public.blob.vercel-storage.com/blog/cover.webp',
    status: 'published'
  });

  assert.equal(post.slug, 'a-new-design-story');
  assert.equal(post.status, 'published');
  assert.match(post.content, /<strong>readers<\/strong>/);
  assert.doesNotMatch(post.content, /<script|alert|evil\.example/);
});

test('requires complete article content before publishing', () => {
  assert.throws(() => validateBlogPost({
    title: 'A draft',
    category: 'Design',
    status: 'published'
  }), /excerpt and article content/);
});

test('accepts only HTTPS Vercel Blob images for blog covers', () => {
  assert.equal(isPublicBlogImage('https://store.public.blob.vercel-storage.com/cover.jpg'), true);
  assert.equal(isPublicBlogImage('https://example.com/cover.jpg'), false);
  assert.throws(() => validateBlogPost({
    title: 'A draft',
    category: 'Design',
    cover_image_url: 'https://example.com/cover.jpg'
  }), /Vercel Blob/);
});

test('validates uploaded image content against its declared type', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]).toString('base64');
  const decoded = decodeBlogImage({contentType: 'image/png', base64: png});

  assert.equal(decoded.contentType, 'image/png');
  assert.equal(decoded.extension, 'png');
  assert.throws(() => decodeBlogImage({
    contentType: 'image/png',
    base64: Buffer.from('not an image').toString('base64')
  }), /does not match/);
});

test('sanitizer removes scriptable links and external images', () => {
  const html = sanitizeBlogContent(
    '<a href="javascript:alert(1)">unsafe</a><img src="https://tracker.example/pixel">'
  );
  assert.doesNotMatch(html, /javascript:|tracker\.example|<img/);
});

test('existing studio articles are valid, published posts for the editable library', async () => {
  const seedPosts = JSON.parse(
    await readFile(new URL('../data/starter-blog-posts.json', import.meta.url), 'utf8')
  );
  const posts = seedPosts.map(post => validateBlogPost({...post, slug: '', status: 'published'}));

  assert.equal(posts.length, 6);
  assert.equal(new Set(posts.map(post => post.slug)).size, posts.length);
  assert.ok(posts.every(post => post.excerpt && post.content && post.status === 'published'));
});
