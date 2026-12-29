const limits = {
  name: 80,
  email: 120,
  company: 100,
  service: 100,
  budget: 60,
  project: 900
};

function field(data, key, required = false) {
  const value = data[key] ?? '';
  if (typeof value !== 'string') throw new Error(`Please enter a valid ${key}.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error(`Please enter a ${key}.`);
  if (trimmed.length > limits[key]) throw new Error(`${key} is too long.`);
  return trimmed;
}

export function validateEnquiry(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Please check the form and try again.');
  }

  const enquiry = {
    name: field(data, 'name', true),
    email: field(data, 'email', true),
    company: field(data, 'company'),
    service: field(data, 'service', true),
    budget: field(data, 'budget'),
    project: field(data, 'project', true)
  };

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) {
    throw new Error('Please enter a valid email address.');
  }

  return enquiry;
}
