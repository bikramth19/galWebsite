import sanitizeHtml from 'sanitize-html';

export const blogCategories = ['Design', 'Engineering', 'Education', 'Security', 'Strategy', 'Gaming'];

const allowedTags = [...new Set([
  ...sanitizeHtml.defaults.allowedTags,
  'figure',
  'figcaption',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr'
])];

const allowedAttributes = {
  a: ['href', 'name', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height', 'class'],
  figure: ['class'],
  table: ['class'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan'],
  ol: ['start', 'reversed'],
  li: ['value']
};

export function isPublicBlogImage(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

export function sanitizeBlogContent(content) {
  return sanitizeHtml(content, {
    allowedTags,
    allowedAttributes,
    allowedSchemes: ['https', 'mailto'],
    allowedSchemesByTag: {img: ['https']},
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', {rel: 'noopener noreferrer'}, true),
      img: (tagName, attributes) => isPublicBlogImage(attributes.src)
        ? {tagName, attribs: attributes}
        : {tagName: 'span', attribs: {}}
    }
  });
}

function textField(data, key, maxLength, required = false) {
  const value = data[key] ?? '';
  if (typeof value !== 'string') throw new Error(`Please enter a valid ${key}.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error(`Please enter a ${key}.`);
  if (trimmed.length > maxLength) throw new Error(`${key} is too long.`);
  return trimmed;
}

function slugFromTitle(title) {
  return title.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160)
    .replace(/-+$/g, '');
}

export function validateBlogPost(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Please check the blog post and try again.');
  }

  const title = textField(data, 'title', 200, true);
  const rawSlug = textField(data, 'slug', 160);
  const slug = rawSlug ? slugFromTitle(rawSlug) : slugFromTitle(title);
  if (!slug) throw new Error('Please enter a valid URL slug.');

  const category = textField(data, 'category', 60, true);
  if (!blogCategories.includes(category)) throw new Error('Please choose a valid category.');

  const excerpt = textField(data, 'excerpt', 400);
  const rawContent = textField(data, 'content', 150000);
  const content = sanitizeBlogContent(rawContent);
  const status = data.status ?? 'draft';
  if (status !== 'draft' && status !== 'published') {
    throw new Error('Please choose draft or published status.');
  }

  const coverImageUrl = textField(data, 'cover_image_url', 2048);
  if (coverImageUrl && !isPublicBlogImage(coverImageUrl)) {
    throw new Error('Cover images must be uploaded to the connected Vercel Blob store.');
  }
  if (status === 'published') {
    const plainText = sanitizeHtml(content, {allowedTags: [], allowedAttributes: {}}).trim();
    if (!excerpt || !plainText) {
      throw new Error('Published posts need an excerpt and article content.');
    }
  }

  return {
    slug,
    title,
    category,
    excerpt,
    content,
    cover_image_url: coverImageUrl || null,
    status
  };
}
