import {neon} from '@neondatabase/serverless';
import {checkSameOrigin, methodNotAllowed, readJsonBody, serverError} from '../lib/server/http.js';
import {validateEnquiry} from '../lib/server/enquiry.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return methodNotAllowed(res, 'POST');
  if (!checkSameOrigin(req, res)) return;

  let enquiry;
  try {
    enquiry = validateEnquiry(readJsonBody(req));
  } catch (error) {
    return res.status(400).json({error: error.message});
  }

  if (!process.env.DATABASE_URL) {
    return serverError(res, new Error('DATABASE_URL is not configured.'), 'api/enquiries');
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`
      INSERT INTO enquiries (name, email, company, service, budget, project)
      VALUES (
        ${enquiry.name},
        ${enquiry.email},
        ${enquiry.company || null},
        ${enquiry.service},
        ${enquiry.budget || null},
        ${enquiry.project}
      )
    `;
    return res.status(201).json({ok: true});
  } catch (error) {
    return serverError(res, error, 'api/enquiries');
  }
}
