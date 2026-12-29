import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import publicBlog from '../api/blog.js';
import submitEnquiry from '../api/enquiries.js';
import adminEnquiries from '../api/admin/enquiries.js';
import adminBlogs from '../api/admin/blogs.js';
import uploadBlogImage from '../api/admin/blog-images.js';
import login from '../api/auth/login.js';
import logout from '../api/auth/logout.js';
import session from '../api/auth/session.js';

const buildRoot = resolve('dist');
const maxBodySize = 5 * 1024 * 1024;
const handlers = new Map([
  ['/api/enquiries', submitEnquiry],
  ['/api/blog', publicBlog],
  ['/api/admin/blogs', adminBlogs],
  ['/api/admin/blog-images', uploadBlogImage],
  ['/api/admin/enquiries', adminEnquiries],
  ['/api/auth/login', login],
  ['/api/auth/logout', logout],
  ['/api/auth/session', session]
]);
const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.ttf', 'font/ttf'],
  ['.webp', 'image/webp']
]);

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBodySize) throw new Error('Request body is too large.');
    chunks.push(chunk);
  }
  if (size === 0) return undefined;

  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('application/json')) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

function attachResponseHelpers(res) {
  res.status = code => {
    res.statusCode = code;
    return res;
  };
  res.json = body => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
    return res;
  };
}

async function serveStatic(pathname, res) {
  if (pathname === '/admin') {
    res.writeHead(308, {Location: '/admin/'});
    res.end();
    return;
  }

  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname).replace(/^\/+/, '');
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }

  let filePath = resolve(buildRoot, relativePath || 'index.html');
  if (filePath !== buildRoot && !filePath.startsWith(`${buildRoot}${sep}`)) {
    res.writeHead(400).end('Bad request');
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isDirectory()) filePath = resolve(filePath, 'index.html');
    const content = await readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes.get(extname(filePath)) || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(content);
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Not found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const handler = handlers.get(url.pathname);
  if (!handler) {
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(404, {'Content-Type': 'application/json; charset=utf-8'});
      res.end(JSON.stringify({error: 'Not found.'}));
      return;
    }

    try {
      await serveStatic(url.pathname, res);
    } catch (error) {
      console.error('[dev-server] Static request failed:', error);
      res.writeHead(500).end('Internal server error');
    }
    return;
  }

  attachResponseHelpers(res);
  try {
    req.query = Object.fromEntries(url.searchParams.entries());
    req.body = await readBody(req);
    await handler(req, res);
  } catch (error) {
    console.error('[dev-server] API request failed:', error);
    if (!res.writableEnded) res.status(500).json({error: 'The request could not be completed.'});
  }
});

const port = Number.parseInt(process.env.PORT || '3000', 10);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port.');
}

server.listen(port, '127.0.0.1', () => {
  console.log(`Local site running at http://127.0.0.1:${port}/`);
  console.log(`Admin dashboard at http://127.0.0.1:${port}/admin/`);
});
