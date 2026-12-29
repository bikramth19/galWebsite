import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? {'Content-Type': 'application/json'} : {}),
      ...options.headers
    }
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

function EnquiryCard({enquiry}) {
  return (
    <article className="enquiry">
      <header className="enquiry-heading">
        <div>
          <h2>{enquiry.name}</h2>
          <a href={`mailto:${encodeURIComponent(enquiry.email)}`}>{enquiry.email}</a>
        </div>
        <time dateTime={enquiry.created_at}>
          {new Date(enquiry.created_at).toLocaleString()}
        </time>
      </header>
      <dl className="details">
        <div><dt>Service</dt><dd>{enquiry.service}</dd></div>
        {enquiry.company && <div><dt>Company</dt><dd>{enquiry.company}</dd></div>}
        {enquiry.budget && <div><dt>Budget</dt><dd>{enquiry.budget}</dd></div>}
      </dl>
      <h3>Project details</h3>
      <p className="project">{enquiry.project}</p>
    </article>
  );
}

function Login({onLogin, error, busy}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function submit(event) {
    event.preventDefault();
    onLogin(email, password);
  }

  return (
    <section className="login-card">
      <p className="eyebrow">Gal &amp; Uri Studio</p>
      <h1>Enquiry dashboard</h1>
      <p className="subheading">Sign in to review project enquiries.</p>
      <form onSubmit={submit}>
        <label>Email
          <input type="email" autoComplete="username" required value={email}
            onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <input type="password" autoComplete="current-password" required value={password}
            onChange={event => setPassword(event.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <a className="back-link" href="/">Back to website</a>
    </section>
  );
}

function Dashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [busy, setBusy] = useState(false);
  const [enquiries, setEnquiries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');

  useEffect(() => {
    request('/api/auth/session')
      .then(result => setAuthenticated(result.authenticated))
      .catch(error => setDashboardError(error.message))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    setLoading(true);
    setDashboardError('');
    request('/api/admin/enquiries')
      .then(result => {
        setEnquiries(result.enquiries);
        setTotal(result.total);
      })
      .catch(error => setDashboardError(error.message))
      .finally(() => setLoading(false));
  }, [authenticated]);

  async function login(email, password) {
    setBusy(true);
    setLoginError('');
    try {
      await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({email, password})
      });
      setAuthenticated(true);
    } catch (error) {
      setLoginError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    setLoading(true);
    setDashboardError('');
    try {
      const result = await request(`/api/admin/enquiries?offset=${enquiries.length}`);
      setEnquiries(current => [...current, ...result.enquiries]);
      setTotal(result.total);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    try {
      await request('/api/auth/logout', {method: 'POST'});
      setAuthenticated(false);
      setEnquiries([]);
      setTotal(0);
    } catch (error) {
      setDashboardError(error.message);
    }
  }

  if (checking) {
    return <main className="page"><p className="loading">Checking sign-in…</p></main>;
  }

  if (!authenticated) {
    return <main className="page">
      {dashboardError && <p className="error page-error" role="alert">{dashboardError}</p>}
      <Login onLogin={login} error={loginError} busy={busy} />
    </main>;
  }

  return (
    <main className="page dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Gal &amp; Uri Studio</p>
          <h1>Project enquiries</h1>
          <p className="subheading">{total} {total === 1 ? 'submission' : 'submissions'}</p>
        </div>
        <button className="secondary" type="button" onClick={logout}>Sign out</button>
      </header>
      {dashboardError && <p className="error page-error" role="alert">{dashboardError}</p>}
      {loading && enquiries.length === 0 && <p className="loading">Loading enquiries…</p>}
      {!loading && enquiries.length === 0 && !dashboardError &&
        <section className="empty">No project enquiries have been submitted yet.</section>}
      <section className="enquiry-list" aria-label="Submitted enquiries">
        {enquiries.map(enquiry => <EnquiryCard key={enquiry.id} enquiry={enquiry} />)}
      </section>
      {enquiries.length < total && (
        <button className="primary load-more" type="button" onClick={loadMore} disabled={loading}>
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<Dashboard />);
