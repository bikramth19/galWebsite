import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';

async function request(path, options = {}) {
  const {headers = {}, ...fetchOptions} = options;
  const response = await fetch(path, {
    ...fetchOptions,
    headers: {
      ...(fetchOptions.body ? {'Content-Type': 'application/json'} : {}),
      ...headers
    }
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

function bytesToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function uploadImage(file, signal) {
  if (file.size > 3 * 1024 * 1024) throw new Error('Choose an image smaller than 3 MB.');
  const base64 = bytesToBase64(await file.arrayBuffer());
  return request('/api/admin/blog-images', {
    method: 'POST',
    signal,
    body: JSON.stringify({contentType: file.type, base64})
  });
}

class VercelImageUploadAdapter {
  constructor(loader) {
    this.loader = loader;
    this.controller = new AbortController();
  }

  async upload() {
    const file = await this.loader.file;
    const result = await uploadImage(file, this.controller.signal);
    return {default: result.url};
  }

  abort() {
    this.controller.abort();
  }
}

function createEditorConfig(modules) {
  const {
    Alignment, BlockQuote, Bold, Essentials, Heading, Image, ImageCaption,
    ImageResize, ImageStyle, ImageToolbar, ImageUpload, Italic, Link, List,
    Paragraph, Table, TableToolbar, Underline
  } = modules;
  return {
    licenseKey: 'GPL',
    plugins: [
      Essentials, Paragraph, Heading, Bold, Italic, Underline, Link, List,
      BlockQuote, Alignment, Image, ImageCaption, ImageResize, ImageStyle,
      ImageToolbar, ImageUpload, Table, TableToolbar
    ],
    toolbar: [
      'undo', 'redo', '|', 'heading', '|', 'bold', 'italic', 'underline',
      'link', 'bulletedList', 'numberedList', 'blockQuote', 'uploadImage',
      'insertTable', 'alignment'
    ],
    image: {toolbar: ['imageTextAlternative', 'toggleImageCaption']},
    table: {contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells']}
  };
}

const blogCategories = ['Design', 'Engineering', 'Education', 'Security', 'Strategy', 'Gaming'];
const emptyPost = () => ({
  title: '',
  slug: '',
  category: 'Design',
  excerpt: '',
  content: '',
  cover_image_url: '',
  status: 'draft'
});

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'}).format(date);
}

function MetricCard({label, value, detail, icon, tone = 'blue'}) {
  return (
    <article className={`metric-card ${tone}`}>
      <div className="metric-card-top">
        <span className="metric-label">{label}</span>
        <span className="metric-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-detail">{detail}</span>
    </article>
  );
}

function BlogManager({searchQuery}) {
  const [posts, setPosts] = useState([]);
  const [draft, setDraft] = useState(emptyPost);
  const [drawerMode, setDrawerMode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editorModules, setEditorModules] = useState(null);
  const [editorLoadError, setEditorLoadError] = useState('');
  const [editorVersion, setEditorVersion] = useState(0);
  const formRef = useRef(null);
  const drawerRef = useRef(null);
  const savingRef = useRef(saving);
  const uploadingRef = useRef(uploading);
  savingRef.current = saving;
  uploadingRef.current = uploading;

  useEffect(() => {
    request('/api/admin/blogs')
      .then(result => setPosts(result.posts))
      .catch(loadError => setError(loadError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const editing = drawerMode === 'new' || drawerMode === 'edit';
    if (!editing || editorModules || editorLoadError) return undefined;

    let active = true;
    import('./blog-editor.js').then(modules => {
      if (active) setEditorModules(modules);
    }).catch(loadError => {
      if (active) setEditorLoadError(loadError.message);
    });
    return () => { active = false; };
  }, [drawerMode, editorModules, editorLoadError]);

  useEffect(() => {
    if (!drawerMode) return undefined;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector('button, input, select, textarea')?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !savingRef.current && !uploadingRef.current) {
        setDrawerMode(null);
        setError('');
        setMessage('');
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = [...drawerRef.current.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe'
      )];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [drawerMode]);

  function openPost(post, mode) {
    setDraft({
      ...emptyPost(),
      ...post,
      cover_image_url: post.cover_image_url || '',
      content: post.content || ''
    });
    setEditorVersion(version => version + 1);
    setError('');
    setMessage('');
    setDrawerMode(mode);
  }

  function startNewPost() {
    setDraft(emptyPost());
    setEditorVersion(version => version + 1);
    setError('');
    setMessage('');
    setDrawerMode('new');
  }

  function closeDrawer() {
    if (saving || uploading) return;
    setDrawerMode(null);
    setError('');
    setMessage('');
  }

  async function save(status) {
    if (!formRef.current?.reportValidity()) return;

    setSaving(true);
    setError('');
    setMessage('');
    try {
      const post = {...draft, status};
      const result = await request('/api/admin/blogs', {
        method: draft.id ? 'PUT' : 'POST',
        body: JSON.stringify(post)
      });
      setDraft(result.post);
      setPosts(current => [
        result.post,
        ...current.filter(item => item.id !== result.post.id)
      ].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)));
      setDrawerMode('edit');
      setMessage(status === 'published' ? 'Post published.' : 'Draft saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function uploadCover(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploading(true);
    setError('');
    setMessage('');
    try {
      const result = await uploadImage(file);
      setDraft(current => ({...current, cover_image_url: result.url}));
      setMessage('Cover image uploaded.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
    }
  }

  const RichTextEditor = editorModules?.CKEditor;
  const editorConfig = useMemo(
    () => editorModules ? createEditorConfig(editorModules) : null,
    [editorModules]
  );
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visiblePosts = posts.filter(post => [
    post.title, post.slug, post.category, post.excerpt, post.status
  ].some(value => String(value || '').toLowerCase().includes(normalizedSearch)));
  const publishedCount = posts.filter(post => post.status === 'published').length;
  const draftCount = posts.length - publishedCount;
  const categoryCount = new Set(posts.map(post => post.category)).size;

  return (
    <section className="blog-admin">
      <header className="blog-admin-heading">
        <div>
          <h2>Content library</h2>
          <p className="subheading">Manage article details, drafts, and published posts.</p>
        </div>
        <button className="primary create-post-button" type="button" onClick={startNewPost}>
          <span aria-hidden="true">＋</span> New post
        </button>
      </header>
      <div className="metric-grid blog-metrics">
        <MetricCard label="All articles" value={posts.length} detail="In your content library"
          icon="▤" tone="blue" />
        <MetricCard label="Published" value={publishedCount} detail="Visible on the public blog"
          icon="↗" tone="green" />
        <MetricCard label="Drafts" value={draftCount} detail="Saved, not yet published"
          icon="✎" tone="amber" />
        <MetricCard label="Categories" value={categoryCount} detail="Used across your articles"
          icon="◈" tone="red" />
      </div>
      <section className="content-panel blog-table-panel" aria-label="Blog posts">
        <header className="panel-heading">
          <div>
            <h2>All blog posts</h2>
            <p>{visiblePosts.length} {visiblePosts.length === 1 ? 'article' : 'articles'}</p>
          </div>
          <span className="panel-period">Recently updated</span>
        </header>
        {loading && <p className="loading">Loading blog posts…</p>}
        {!loading && error && posts.length === 0 && (
          <p className="empty-note">Blog posts could not be loaded. {error}</p>
        )}
        {!loading && !error && posts.length === 0 && (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">▤</span>
            <h3>Your content library is ready</h3>
            <p>Create a post or import the existing studio articles to manage them here.</p>
            <button className="primary" type="button" onClick={startNewPost}>Create your first post</button>
          </div>
        )}
        {!loading && posts.length > 0 && visiblePosts.length === 0 && (
          <p className="empty-note table-empty">No posts match “{searchQuery}”.</p>
        )}
        {!loading && visiblePosts.length > 0 && (
          <div className="blog-table-scroll">
            <table className="blog-table">
              <thead>
                <tr>
                  <th scope="col">Blog post</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last updated</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visiblePosts.map(post => (
                  <tr key={post.id}>
                    <td>
                      <div className="blog-article-cell">
                        {post.cover_image_url
                          ? <img className="blog-thumbnail" src={post.cover_image_url} alt="" />
                          : <span className="blog-thumbnail placeholder" aria-hidden="true">
                            {post.category.slice(0, 1)}
                          </span>}
                        <div className="blog-article-copy">
                          <strong>{post.title}</strong>
                          <span className="blog-slug">/{post.slug}</span>
                          <p>{post.excerpt || 'No excerpt added.'}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className="category-chip">{post.category}</span></td>
                    <td><span className={`post-status ${post.status}`}>{post.status}</span></td>
                    <td><time dateTime={post.updated_at}>{formatDate(post.updated_at)}</time></td>
                    <td>
                      <div className="row-actions">
                        <button className="table-action" type="button" onClick={() => openPost(post, 'view')}>
                          View
                        </button>
                        <button className="table-action edit-action" type="button"
                          onClick={() => openPost(post, 'edit')}>Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {drawerMode && (
        <div className="drawer-layer">
          <button className="drawer-backdrop" type="button" onClick={closeDrawer}
            aria-label="Close blog post drawer" disabled={saving || uploading} />
          <aside className="blog-drawer" role="dialog" aria-modal="true"
            aria-labelledby="blog-drawer-title" ref={drawerRef}>
            <header className="drawer-heading">
              <div>
                <p className="eyebrow">Blog content</p>
                <h2 id="blog-drawer-title">
                  {drawerMode === 'view' ? 'Article details' :
                    drawerMode === 'new' ? 'Create a post' : 'Edit post'}
                </h2>
                <p>{drawerMode === 'view' ? 'Review the complete article content.' :
                  'Update the article details and content.'}</p>
              </div>
              <button className="drawer-close" type="button" onClick={closeDrawer}
                aria-label="Close drawer" disabled={saving || uploading}>×</button>
            </header>
            {(error || message) && (
              <div className="drawer-feedback">
                {error && <p className="error page-error" role="alert">{error}</p>}
                {message && <p className="success-message" role="status">{message}</p>}
              </div>
            )}
            {drawerMode === 'view' ? (
              <div className="drawer-body post-detail-view">
                {draft.cover_image_url && (
                  <img className="detail-cover" src={draft.cover_image_url} alt="" />
                )}
                <div className="detail-title-row">
                  <div>
                    <span className={`post-status ${draft.status}`}>{draft.status}</span>
                    <h3>{draft.title}</h3>
                    <p className="detail-slug">/{draft.slug}</p>
                  </div>
                </div>
                <dl className="post-metadata">
                  <div><dt>Category</dt><dd>{draft.category}</dd></div>
                  <div><dt>Created</dt><dd>{formatDate(draft.created_at)}</dd></div>
                  <div><dt>Last updated</dt><dd>{formatDate(draft.updated_at)}</dd></div>
                  {draft.published_at && (
                    <div><dt>Published</dt><dd>{formatDate(draft.published_at)}</dd></div>
                  )}
                </dl>
                <section className="detail-section">
                  <h4>Excerpt</h4>
                  <p>{draft.excerpt || 'No excerpt added.'}</p>
                </section>
                <section className="detail-section">
                  <h4>Article content</h4>
                  {draft.content
                    ? <iframe className="post-preview-frame" title={`${draft.title} article preview`}
                      sandbox="" srcDoc={`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:16px/1.7 Inter,Arial,sans-serif;color:#334155;margin:20px}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #cbd5e1;padding:8px}blockquote{border-left:3px solid #2563eb;padding-left:14px;color:#64748b}</style></head><body>${draft.content}</body></html>`} />
                    : <p className="empty-note">No article content added.</p>}
                </section>
                <footer className="drawer-footer view-footer">
                  <button className="secondary" type="button" onClick={closeDrawer}>Close</button>
                  <button className="primary" type="button" onClick={() => {
                    setError('');
                    setMessage('');
                    setDrawerMode('edit');
                  }}>Edit post</button>
                </footer>
              </div>
            ) : (
              <form ref={formRef} className="drawer-body post-editor" onSubmit={event => {
                event.preventDefault();
                save(draft.status);
              }}>
                <label>Title
                  <input required maxLength="200" value={draft.title}
                    onChange={event => {
                      const title = event.target.value;
                      const slug = title.toLowerCase().normalize('NFKD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 160);
                      setDraft(current => ({...current, title, slug: current.id ? current.slug : slug}));
                    }} />
                </label>
                <label>URL slug
                  <input required maxLength="160" value={draft.slug}
                    onChange={event => setDraft(current => ({...current, slug: event.target.value}))} />
                </label>
                <label>Category
                  <select value={draft.category}
                    onChange={event => setDraft(current => ({...current, category: event.target.value}))}>
                    {blogCategories.map(category => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label>Excerpt
                  <textarea required maxLength="400" rows="3" value={draft.excerpt}
                    onChange={event => setDraft(current => ({...current, excerpt: event.target.value}))} />
                </label>
                <div className="cover-upload">
                  <span className="field-label">Cover image</span>
                  <label className="upload-button">
                    <input aria-label="Upload cover image" type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      disabled={uploading} onChange={uploadCover} />
                    {uploading ? 'Uploading…' : 'Upload image'}
                  </label>
                  {draft.cover_image_url && (
                    <img className="cover-preview" src={draft.cover_image_url} alt="Uploaded cover preview" />
                  )}
                </div>
                <div className="article-editor-label">
                  <span className="field-label">Article content</span>
                  <span className="editor-help">Use the image button in the editor toolbar to upload inline images.</span>
                </div>
                <div className="rich-editor">
                  {RichTextEditor ? (
                    <RichTextEditor
                      key={`${draft.id || 'new-post'}-${editorVersion}`}
                      editor={editorModules.ClassicEditor}
                      config={editorConfig}
                      data={draft.content || ''}
                      onReady={editor => {
                        editor.plugins.get('FileRepository').createUploadAdapter =
                          loader => new VercelImageUploadAdapter(loader);
                      }}
                      onChange={(event, editor) =>
                        setDraft(current => ({...current, content: editor.getData()}))}
                      onError={editorError => setError(editorError.message)}
                    />
                  ) : <p className="editor-help" role="status">
                    {editorLoadError || 'Loading rich-text editor…'}
                  </p>}
                </div>
                <footer className="drawer-footer">
                  <button className="secondary" type="button" onClick={closeDrawer}
                    disabled={saving || uploading}>Cancel</button>
                  <button className="secondary" type="button" disabled={saving || uploading}
                    onClick={() => save('draft')}>Save draft</button>
                  <button className="primary" type="button" disabled={saving || uploading}
                    onClick={() => save('published')}>
                    {saving ? 'Saving…' : draft.status === 'published' ? 'Save & publish' : 'Publish'}
                  </button>
                </footer>
              </form>
            )}
          </aside>
        </div>
      )}
    </section>
  );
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
      <div className="login-brand">
        <span className="brand-mark" aria-hidden="true">GU</span>
        <span>Gal &amp; Uri Studio<small>ADMIN CONSOLE</small></span>
      </div>
      <h1>Welcome back</h1>
      <p className="subheading">Sign in to manage enquiries and blog content.</p>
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
      <a className="back-link" href="/">← Back to website</a>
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
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');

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
      setSearchQuery('');
    } catch (error) {
      setDashboardError(error.message);
    }
  }

  const visibleEnquiries = enquiries.filter(enquiry => [
    enquiry.name, enquiry.email, enquiry.company, enquiry.service, enquiry.budget, enquiry.project
  ].some(value => String(value || '').toLowerCase().includes(searchQuery.trim().toLowerCase())));
  const latestEnquiry = enquiries[0]?.created_at;
  const pageTitle = activeTab === 'blog'
    ? 'Blog posts'
    : activeTab === 'submissions' ? 'Form submissions' : 'Dashboard';
  const pageDescription = activeTab === 'blog'
    ? 'Create, review, and update articles for your public blog.'
    : activeTab === 'submissions'
      ? 'Review and follow up on project enquiries submitted through your website.'
      : 'Monitor project enquiries and manage your studio content.';

  if (checking) {
    return <main className="login-page"><p className="loading">Checking sign-in…</p></main>;
  }

  if (!authenticated) {
    return <main className="login-page">
      {dashboardError && <p className="error page-error" role="alert">{dashboardError}</p>}
      <Login onLogin={login} error={loginError} busy={busy} />
    </main>;
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/" aria-label="Gal and Uri Studio home">
          <span className="brand-mark" aria-hidden="true">GU</span>
          <span className="brand-copy">Gal &amp; Uri<small>Studio Admin</small></span>
        </a>
        <nav className="sidebar-nav" aria-label="Admin navigation">
          <p className="sidebar-section-label">Workspace</p>
          <button className={activeTab === 'dashboard' ? 'active' : ''} type="button"
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            onClick={() => {
              setActiveTab('dashboard');
              setSearchQuery('');
            }}>
            <span className="sidebar-icon" aria-hidden="true">▦</span>Dashboard
          </button>
          <button className={activeTab === 'blog' ? 'active' : ''} type="button"
            aria-current={activeTab === 'blog' ? 'page' : undefined}
            onClick={() => {
              setActiveTab('blog');
              setSearchQuery('');
            }}>
            <span className="sidebar-icon" aria-hidden="true">▤</span>Blog posts
          </button>
          <button className={activeTab === 'submissions' ? 'active' : ''} type="button"
            aria-current={activeTab === 'submissions' ? 'page' : undefined}
            onClick={() => {
              setActiveTab('submissions');
              setSearchQuery('');
            }}>
            <span className="sidebar-icon" aria-hidden="true">▣</span>Form submissions
          </button>
        </nav>
        <div className="sidebar-footer">
          <span className="sidebar-footer-dot" aria-hidden="true" />
          <span>Studio workspace</span>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" aria-label={activeTab === 'blog'
              ? 'Search blog posts'
              : activeTab === 'submissions' ? 'Search form submissions' : 'Search recent submissions'}
              placeholder={activeTab === 'blog'
                ? 'Search blog posts…'
                : activeTab === 'submissions' ? 'Search form submissions…' : 'Search recent submissions…'}
              value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
            {searchQuery && <button type="button" aria-label="Clear search"
              onClick={() => setSearchQuery('')}>×</button>}
          </div>
          <div className="admin-profile">
            <span className="profile-avatar" aria-hidden="true">GU</span>
            <span className="profile-copy">Gal &amp; Uri Studio<small>Administrator</small></span>
            <button className="secondary sign-out-button" type="button" onClick={logout}>Sign out</button>
          </div>
        </header>
        <main className="dashboard-content">
          <header className="page-heading">
            <div>
              <p className="eyebrow">Overview</p>
              <h1>{pageTitle}</h1>
              <p className="subheading">{pageDescription}</p>
            </div>
          </header>
          {dashboardError && <p className="error page-error" role="alert">{dashboardError}</p>}
          {activeTab === 'blog' ? <BlogManager searchQuery={searchQuery} /> : activeTab === 'dashboard' ? <>
            <section className="metric-grid" aria-label="Enquiry overview">
              <MetricCard label="Total enquiries" value={total.toLocaleString()}
                detail="All form submissions" icon="✉" tone="blue" />
              <MetricCard label="Loaded in view" value={enquiries.length.toLocaleString()}
                detail="Most recent submissions" icon="▣" tone="green" />
              <MetricCard label="Remaining" value={Math.max(total - enquiries.length, 0).toLocaleString()}
                detail="Available to load" icon="↻" tone="amber" />
              <MetricCard label="Latest received" value={formatDate(latestEnquiry)}
                detail="Most recent enquiry date" icon="◷" tone="red" />
            </section>
            <section className="content-panel enquiry-panel" aria-label="Project enquiries">
              <header className="panel-heading">
                <div>
                  <h2>Recent submissions</h2>
                  <p>{searchQuery
                    ? `${visibleEnquiries.length} matching loaded ${visibleEnquiries.length === 1 ? 'submission' : 'submissions'}`
                    : `${Math.min(enquiries.length, 3)} recent of ${total} total`}</p>
                </div>
                <button className="panel-link-button" type="button" onClick={() => {
                  setActiveTab('submissions');
                  setSearchQuery('');
                }}>View all submissions <span aria-hidden="true">→</span></button>
              </header>
              {loading && enquiries.length === 0 && <p className="loading">Loading enquiries…</p>}
              {!loading && enquiries.length === 0 && !dashboardError && (
                <div className="empty-state">
                  <span className="empty-state-icon" aria-hidden="true">✉</span>
                  <h3>No project enquiries yet</h3>
                  <p>New form submissions will appear here.</p>
                </div>
              )}
              {enquiries.length > 0 && visibleEnquiries.length === 0 && (
                <p className="empty-note table-empty">No loaded enquiries match “{searchQuery}”.</p>
              )}
              <section className="enquiry-list" aria-label="Loaded enquiry details">
                {visibleEnquiries.slice(0, 3).map(enquiry =>
                  <EnquiryCard key={enquiry.id} enquiry={enquiry} />)}
              </section>
            </section>
          </> : (
            <section className="content-panel enquiry-panel" aria-label="Form submissions">
              <header className="panel-heading">
                <div>
                  <h2>All form submissions</h2>
                  <p>{searchQuery
                    ? `${visibleEnquiries.length} matching loaded ${visibleEnquiries.length === 1 ? 'submission' : 'submissions'}`
                    : `${enquiries.length} loaded of ${total}`}</p>
                </div>
                <span className="panel-period">Newest first</span>
              </header>
              {loading && enquiries.length === 0 && <p className="loading">Loading submissions…</p>}
              {!loading && enquiries.length === 0 && !dashboardError && (
                <div className="empty-state">
                  <span className="empty-state-icon" aria-hidden="true">✉</span>
                  <h3>No form submissions yet</h3>
                  <p>New website enquiries will appear here.</p>
                </div>
              )}
              {enquiries.length > 0 && visibleEnquiries.length === 0 && (
                <p className="empty-note table-empty">No loaded submissions match “{searchQuery}”.</p>
              )}
              <section className="enquiry-list" aria-label="Form submission details">
                {visibleEnquiries.map(enquiry => <EnquiryCard key={enquiry.id} enquiry={enquiry} />)}
              </section>
              {enquiries.length < total && (
                <button className="secondary load-more" type="button" onClick={loadMore} disabled={loading}>
                  {loading ? 'Loading…' : 'Load more submissions'}
                </button>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Dashboard />);
