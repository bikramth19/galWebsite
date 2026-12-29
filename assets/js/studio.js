'use strict';
const $ = id => document.getElementById(id);
const menu = $('menu');
const nav = $('navLinks');
function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? '×' : '☰';
}
menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleMenu(false);
});
window.addEventListener('pageshow', () => toggleMenu(false));

// Motion and reading progress
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function pauseMotion() {
  const paused = document.documentElement.classList.toggle('paused');
  $('pause').textContent = paused ? 'Resume motion' : 'Pause motion';
}
$('pause').hidden = reduced.matches;
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const item of entries) {
      if (!item.isIntersecting) continue;
      item.target.classList.add('reveal');
      observer.unobserve(item.target);
    }
  });
  document.querySelectorAll('.step,.card,.article,.feature').forEach(item => observer.observe(item));
}
window.addEventListener('scroll', () => {
  const height = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  $('progress').style.transform = 'scaleX(' + scrollY / height + ')';
}, {passive: true});
const wolf = document.querySelector('.wolf');
if (wolf) document.addEventListener('pointermove', event => {
  if (reduced.matches || event.pointerType !== 'mouse' || document.documentElement.classList.contains('paused')) return;
  wolf.style.setProperty('--rx', (event.clientX / innerWidth - 0.5) * 18 + 'deg');
  wolf.style.setProperty('--ry', (0.5 - event.clientY / innerHeight) * 12 + 'deg');
});

// Contact form submits project enquiries to the studio API.
const form = $('brief');
if (form) {
  const options = ['design', 'mobile', 'web', 'igaming', 'security', 'strategy'];
  const selected = options.indexOf(new URLSearchParams(location.search).get('service'));
  if (selected >= 0) $('serviceSelect').selectedIndex = selected + 1;
  const brief = () => Array.from(new FormData(form), ([k,v]) => k + ' — ' + v).join('\n');
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = $('compose');
    const feedback = $('feedback');
    submit.disabled = true;
    submit.textContent = 'Submitting…';
    feedback.textContent = '';
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Your enquiry could not be submitted.');
      form.reset();
      feedback.textContent = 'Thank you. Your enquiry has been sent to our studio.';
      $('manual').hidden = true;
    } catch (error) {
      feedback.textContent = error instanceof TypeError
        ? 'We could not reach the server. Please try again or email contact@galuristudio.com.'
        : error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send enquiry';
    }
  };
  $('compose').disabled = false;
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(brief());
      $('feedback').textContent = 'Brief copied.';
    } catch {
      const manual = $('manual');
      manual.hidden = false;
      manual.value = brief();
      manual.select();
      $('feedback').textContent = 'Copy the selected text below.';
    }
  };
}

// Blog filters and article previews
let posts = [];
const tile=i=>'<span aria-hidden="true" class="tile" style="--x:'+i%3*50+'%;--y:'+Math.floor(i/3)*50+'%"></span>';
const ids=[0,1,2,4,5,3];
const escapeHtml=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const blogImage=(post,index)=>post.cover_image_url
  ?'<img src="'+escapeHtml(post.cover_image_url)+'" alt="" loading="lazy">'
  :tile(ids[index%ids.length]);
function articles(cat){return posts.map((p,i)=>cat==='All'||p.cat===cat?'<article class="article"><div class="article-image">'+blogImage(p,i)+'</div><div class="article-body"><span class="meta">'+escapeHtml(p.cat)+'</span><h3>'+escapeHtml(p.title)+'</h3><p>'+escapeHtml(p.desc)+'</p><button class="textlink" onclick="openPost('+i+')">Read article</button></div></article>':'').join('')}
let currentBlogCategory='All';
function filterPosts(button,cat){currentBlogCategory=cat;document.querySelectorAll('.filter').forEach(x=>{x.classList.toggle('active',x===button);x.setAttribute('aria-pressed',String(x===button))});$('posts').innerHTML=articles(cat)}
function openPost(i){const p=posts[i];const content=p.content||'<p>'+escapeHtml(p.body)+'</p>';$('reader').innerHTML='<button class="modal-close" onclick="this.parentNode.close()">Close</button>'+blogImage(p,i)+'<p class="meta">'+escapeHtml(p.cat)+'</p><h2>'+escapeHtml(p.title)+'</h2>'+content;$('reader').showModal()}
async function loadPublishedPosts(){
  if(!$('posts'))return;
  const feedback=$('blogFeedback');
  try{
    const response=await fetch('/api/blog');
    if(!response.ok)throw new Error('Blog posts could not be loaded.');
    const result=await response.json();
    posts=result.posts.map(post=>({cat:post.category,title:post.title,desc:post.excerpt,content:post.content,cover_image_url:post.cover_image_url}));
    const filters=document.querySelector('.filters');
    for(const category of new Set(result.posts.map(post=>post.category))){
      if(Array.from(filters.querySelectorAll('.filter')).some(button=>button.textContent===category))continue;
      const button=document.createElement('button');
      button.className='filter';
      button.type='button';
      button.setAttribute('aria-pressed','false');
      button.textContent=category;
      button.onclick=()=>filterPosts(button,category);
      filters.append(button);
    }
    $('posts').innerHTML=articles(currentBlogCategory);
  }catch{
    feedback.textContent='New articles are temporarily unavailable. Please try again later.';
  }
}
loadPublishedPosts();
