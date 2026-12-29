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
const posts = [
  {
    "cat": "Design",
    "title": "Design systems that grow with your product",
    "desc": "A practical look at building a consistent, accessible interface from reusable components.",
    "symbol": "◫",
    "body": "A thoughtful design system brings typography, color, spacing, interaction patterns and UI components together. Start with the most-used workflows, document accessible states and maintain shared component guidelines with engineering."
  },
  {
    "cat": "Engineering",
    "title": "Building mobile products for a connected web",
    "desc": "How shared product thinking supports consistent experiences across mobile and web.",
    "symbol": "▯",
    "body": "Plan identity, navigation, data synchronization, privacy preferences and responsive journeys together. Native mobile experiences and web support should share a product model while adapting to each device."
  },
  {
    "cat": "Education",
    "title": "A better digital foundation for learning",
    "desc": "Designing school, college and learning management systems around everyday workflows.",
    "symbol": "▤",
    "body": "Start by understanding the needs of students, faculty and administrators. Align course, attendance, assessment and reporting workflows, then prioritize data quality, permissions and accessibility."
  },
  {
    "cat": "Security",
    "title": "Making security part of the product lifecycle",
    "desc": "Why early security decisions matter for sustainable software delivery.",
    "symbol": "◈",
    "body": "Threat modeling, secure defaults, access control and ongoing testing are important design considerations. Build security reviews into delivery milestones and avoid treating security as a final checklist."
  },
  {
    "cat": "Strategy",
    "title": "From a concept to a technology roadmap",
    "desc": "How to translate business outcomes into a sequenced development plan.",
    "symbol": "✳",
    "body": "Define the outcome, identify dependencies and constrain the initial scope. Use milestones with acceptance criteria, validate risk early and build a roadmap that can evolve with feedback."
  },
  {
    "cat": "Gaming",
    "title": "Design considerations for social gaming platforms",
    "desc": "Planning transparent, responsible player experiences and licensing integrations.",
    "symbol": "◇",
    "body": "Plan clear eligibility, privacy safeguards, responsible play controls and transparent terms. Provider and license integrations require separate technical and legal validation before launch."
  }
];
const tile=i=>'<span aria-hidden="true" class="tile" style="--x:'+i%3*50+'%;--y:'+Math.floor(i/3)*50+'%"></span>';
const ids=[0,1,2,4,5,3];
function articles(cat){return posts.map((p,i)=>cat==='All'||p.cat===cat?'<article class="article"><div class="article-image">'+tile(ids[i])+'</div><div class="article-body"><span class="meta">'+p.cat+'</span><h3>'+p.title+'</h3><p>'+p.desc+'</p><button class="textlink" onclick="openPost('+i+')">Read preview</button></div></article>':'').join('')}
function filterPosts(b,cat){document.querySelectorAll('.filter').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',x===b)});$('posts').innerHTML=articles(cat)}
function openPost(i){let p=posts[i];$('reader').innerHTML='<button class="modal-close" onclick="this.parentNode.close()">Close</button>'+tile(ids[i])+'<p class="meta">'+p.cat+' • Editorial draft</p><h2>'+p.title+'</h2><p>'+p.body+'</p>';$('reader').showModal()}
