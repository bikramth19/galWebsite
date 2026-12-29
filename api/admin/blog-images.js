import {put} from '@vercel/blob';
import {randomUUID} from 'node:crypto';
import {adminSettings, requireAdmin} from '../../lib/server/auth.js';
import {decodeBlogImage} from '../../lib/server/blog-image.js';
import {checkSameOrigin, methodNotAllowed, readJsonBody, serverError} from '../../lib/server/http.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  if (!checkSameOrigin(req, res)) return;

  try {
    adminSettings();
    if (!await requireAdmin(req, res)) return;
    if (!process.env.BLOB_READ_WRITE_TOKEN &&
        !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) {
      return res.status(503).json({error: 'Connect a Vercel Blob store before uploading images.'});
    }

    let image;
    try {
      image = decodeBlogImage(readJsonBody(req));
    } catch (error) {
      return res.status(400).json({error: error.message});
    }

    const blob = await put(
      `blog-images/${randomUUID()}.${image.extension}`,
      image.buffer,
      {access: 'public', contentType: image.contentType}
    );
    return res.status(201).json({url: blob.url});
  } catch (error) {
    return serverError(res, error, 'api/admin/blog-images');
  }
}
