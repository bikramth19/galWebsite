export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed);
  return res.status(405).json({error: 'Method not allowed.'});
}

export function checkSameOrigin(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;

  try {
    if (new URL(origin).host === req.headers.host) return true;
  } catch {
    // A malformed Origin is rejected below.
  }

  res.status(403).json({error: 'Request origin is not allowed.'});
  return false;
}

export function serverError(res, error, route) {
  console.error(`[${route}]`, error);
  return res.status(500).json({error: 'The request could not be completed. Please try again later.'});
}

export function readJsonBody(req) {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return req.body;
}
