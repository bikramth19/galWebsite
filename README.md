# Gal & Uri Studio website

Copyright (C) 2026 Gal & Uri Studio. This project is licensed under
GPL-2.0-or-later; see [`LICENSE`](./LICENSE).

The contact form stores enquiries in Neon PostgreSQL. The `/admin/` React
dashboard uses a server-side login and is intended to be deployed with the
website on Vercel. GitHub Pages cannot run the required API functions.
The project is licensed under GPL-2.0-or-later to permit the self-hosted
CKEditor 5 GPL distribution.

The admin dashboard also manages blog drafts and published posts. Article
content is sanitized before storage, and uploaded images go to a public
Vercel Blob store.

## Set up Neon and Vercel

1. Create a Neon project and run [`schema.sql`](./schema.sql) in its SQL Editor.
2. Put `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the ignored local
   `.env` file. Run `npm run seed:admin` to create or update the admin account;
   the password is stored in Neon as a salted scrypt hash. Run `npm run seed:blogs`
   to import the existing studio articles into the editable blog library; it only
   inserts articles whose slugs are not already present.
3. Import this repository into Vercel. The included [`vercel.json`](./vercel.json)
   builds the existing static pages and the React dashboard together.
4. Add these environment variables in the Vercel project settings for each
   environment you will deploy:
   - `DATABASE_URL`: the Neon connection string (keep it server-side).
   - `ADMIN_EMAIL`: the email address used to sign in at `/admin/`.
   - `SESSION_SECRET`: a random secret of at least 32 bytes. Generate one
     with `openssl rand -base64 32`.
   - Connect a **public Vercel Blob store** to the project. Vercel supplies
     its Blob/OIDC environment variables to deployments. For local uploads,
     add `BLOB_READ_WRITE_TOKEN` to `.env`.
5. Deploy the site and open `https://your-domain.example/admin/`.

Do not commit real credentials or expose them as `VITE_` variables. The admin
login is restricted to the configured studio email. Its signed session cookie
is HTTP-only and expires after eight hours. `ADMIN_PASSWORD` is only needed
locally when seeding or changing the password; it is not required by the
deployed app.

## Local checks

Run `npm install`, `npm test`, and `npm run build`. For the complete local
site and API, put `DATABASE_URL`, `ADMIN_EMAIL`, and `SESSION_SECRET` in the
ignored `.env` file and run `npm run dev`. For local image uploads, also set
`BLOB_READ_WRITE_TOKEN`. Use a development Neon branch for local testing so
test enquiries and blog posts are not written to production.
