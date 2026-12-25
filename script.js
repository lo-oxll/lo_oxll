/**
 * Ali Kamil Yaseen — digital CV
 * Dependency-free: tabbed sections, theme, AR/EN toggle,
 * curated GitHub projects, mailto contact form, service worker.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- Theme ---------- */
  var themeBtn = $('#themeToggle');
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    store.set('theme', t);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#05070d' : '#f4f9ff');
  }
  setTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  themeBtn.addEventListener('click', function () {
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  /* ---------- Reveal ---------- */
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var observe;
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    observe = function (el) { io.observe(el); };
  } else {
    observe = function (el) { el.classList.add('is-in'); };
  }
  $$('.reveal').forEach(observe);

  /* ---------- Tabbed sections ---------- */
  var PANELS = ['about', 'education', 'experience', 'skills', 'projects'];
  var CONTACT_URL = 'https://lo-oxll.github.io/Ali-kamil/';
  var hero = $('#hero'), menu = $('#menu'), current = null;

  function pagerLabel(id) {
    var a = $('a[href="#' + id + '"]', menu);
    return a ? a.textContent : id;
  }
  function buildPager() {
    var rtl = root.dir === 'rtl';
    PANELS.forEach(function (id, i) {
      var sec = document.getElementById(id), old = $('.pager', sec);
      if (old) old.remove();
      var bar = document.createElement('div');
      bar.className = 'pager';
      function btn(target, isNext) {
        var a = document.createElement('a');
        a.className = 'btn';
        a.href = '#' + target;
        var ic = document.createElement('i');
        ic.className = 'fa-solid ' + (isNext === rtl ? 'fa-arrow-left' : 'fa-arrow-right');
        ic.setAttribute('aria-hidden', 'true');
        var t = document.createTextNode(pagerLabel(target));
        if (isNext) { a.appendChild(t); a.appendChild(document.createTextNode(' ')); a.appendChild(ic); }
        else { a.appendChild(ic); a.appendChild(document.createTextNode(' ')); a.appendChild(t); }
        return a;
      }
      if (i > 0) bar.appendChild(btn(PANELS[i - 1], false)); else bar.appendChild(Object.assign(document.createElement('span'), { className: 'pager__spacer' }));
      if (i < PANELS.length - 1) bar.appendChild(btn(PANELS[i + 1], true));
      sec.querySelector('.wrap').appendChild(bar);
    });
  }

  function show(id, scroll) {
    // The contact section lives on the links page; replace() keeps the back button working.
    if (id === 'contact') { location.replace(CONTACT_URL); return; }
    if (PANELS.indexOf(id) === -1) id = 'about';
    if (id === current) return;
    current = id;
    PANELS.forEach(function (p) {
      var sec = document.getElementById(p), on = p === id;
      sec.classList.toggle('is-hidden', !on);
      sec.classList.remove('panel-in');
      if (on) { void sec.offsetWidth; sec.classList.add('panel-in'); $$('.reveal', sec).forEach(observe); }
    });
    hero.classList.toggle('is-hidden', id !== 'about');
    $$('a', menu).forEach(function (a) {
      var on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('is-active', on);
      if (on) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ inline: 'center', block: 'nearest' }); }
      else a.removeAttribute('aria-current');
    });
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });

  /* ---------- Language (AR / EN) ---------- */
  var UI = {
    ar: { title: 'علي كامل ياسين | متخصص إدارة تقنيات المعلومات ومحاسب سيطرة مخزنية', theme: 'تبديل الوضع الليلي والنهاري', live: 'الموقع', code: 'الكود' },
    en: { title: 'Ali Kamil Yaseen | IT Management Specialist & Inventory Control Accountant', theme: 'Toggle dark / light mode', live: 'Live', code: 'Code' }
  };
  var lang = store.get('lang') === 'en' ? 'en' : 'ar';
  var langLabel = $('#langLabel');

  function applyLang(l) {
    lang = l;
    store.set('lang', l);
    root.lang = l;
    root.dir = l === 'en' ? 'ltr' : 'rtl';
    $$('[data-en]').forEach(function (el) {
      if (el.__ar === undefined) el.__ar = el.textContent;
      el.textContent = l === 'en' ? el.getAttribute('data-en') : el.__ar;
    });
    document.title = UI[l].title;
    langLabel.textContent = l === 'en' ? 'ع' : 'EN';
    $('#langToggle').setAttribute('aria-label', l === 'en' ? 'التبديل إلى العربية' : 'Switch to English');
    themeBtn.setAttribute('aria-label', UI[l].theme);
    $('#homeBtn').setAttribute('aria-label', l === 'en' ? 'Home' : 'الرئيسية');
    renderProjects();
    buildPager();
  }
  $('#langToggle').addEventListener('click', function () { applyLang(lang === 'en' ? 'ar' : 'en'); });

  /* ---------- Projects: curated (projects.json) + every other public repo, automatically ---------- */
  var PROJECTS = [];
  var projectsFailed = false;
  var grid = $('#projectsGrid');

  var OWNER = 'lo-oxll';
  var REPOS_TTL = 6 * 3600 * 1000;
  // Display order follows projects.json. Repos not listed there are hidden, except new ones.
  // Repos created after this date and not in projects.json are appended automatically at the end.
  var NEW_AFTER = '2026-12-11T00:00:00Z';

  var LANG_COLORS = { JavaScript: 'var(--l-js)', HTML: 'var(--l-html)', CSS: 'var(--l-css)', Python: 'var(--l-py)' };
  var FALLBACK_COLORS = ['var(--l-other)'];
  var LANG_TTL = 6 * 3600 * 1000;
  var langPromises = {};

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function linkBtn(href, icon, label) {
    var a = el('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    var i = el('i', icon); i.setAttribute('aria-hidden', 'true');
    a.appendChild(i); a.appendChild(document.createTextNode(' ' + label));
    return a;
  }
  function isHttps(u) { return typeof u === 'string' && /^https:\/\//i.test(u); }
  function nameKey(n) { return String(n).toLowerCase().replace(/_/g, '-'); }
  function repoKey(p) { return nameKey(String(p.repo || '').split('/').pop()); }

  // Language breakdown: languages.json (generated by the workflow) first, GitHub API as fallback, cached for 6h.
  var staticLangs = null;
  function loadStaticLangs() {
    if (!staticLangs) {
      staticLangs = fetch('languages.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .catch(function () { return {}; });
    }
    return staticLangs;
  }
  function getLangs(repo) {
    if (langPromises[repo]) return langPromises[repo];
    langPromises[repo] = loadStaticLangs().then(function (all) {
      if (all && all[repo] && Object.keys(all[repo]).length) return all[repo];
      var key = 'langs:' + repo, cached = null;
      try { cached = JSON.parse(store.get(key)); } catch (e) {}
      if (cached && Date.now() - cached.t < LANG_TTL) return cached.d;
      return fetch('https://api.github.com/repos/' + OWNER + '/' + repo + '/languages', { headers: { Accept: 'application/vnd.github+json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { store.set(key, JSON.stringify({ t: Date.now(), d: d })); return d; })
        .catch(function () { return cached ? cached.d : null; });
    });
    return langPromises[repo];
  }

  function renderLangs(box, data) {
    box.textContent = '';
    var names = data ? Object.keys(data).filter(function (k) { return data[k] > 0; }) : [];
    if (!names.length) { box.classList.add('is-empty'); return; }
    names.sort(function (a, b) { return data[b] - data[a]; });
    var total = names.reduce(function (s, k) { return s + data[k]; }, 0);
    var bar = el('div', 'langbar'), list = el('ul', 'langlist'), label = [];
    bar.setAttribute('role', 'img');
    names.forEach(function (k, i) {
      var pct = data[k] / total * 100;
      var color = LANG_COLORS[k] || FALLBACK_COLORS[i % FALLBACK_COLORS.length];
      var seg = el('span'); seg.style.width = pct + '%'; seg.style.background = color; bar.appendChild(seg);
      var li = el('li'), dot = el('span', 'dot'); dot.style.background = color;
      li.appendChild(dot);
      li.appendChild(document.createTextNode(k + ' '));
      li.appendChild(el('b', '', (pct < 0.1 ? '<0.1' : pct.toFixed(1)) + '%'));
      list.appendChild(li);
      label.push(k + ' ' + pct.toFixed(1) + '%');
    });
    bar.setAttribute('aria-label', label.join(', '));
    box.classList.remove('is-empty');
    box.appendChild(bar); box.appendChild(list);
  }

  var CATS = ['sys', 'store', 'tool', 'faith', 'iqd'];
  var RULES = [
    ['faith', /قران|دعاء|ادعيه|زياره|زيارات|خاشع|عتبه|اهل البيت|quran|dua|mlath/],
    ['iqd', /دينار|رمز العمله|kufi|iqd|dinar|currency/],
    ['store', /متجر|بوتيك|منيو|مطعم|ازياء|عطور|تسوق|shop|store|menu|boutique/],
    ['sys', /نظام|اداره|منصه|كاشير|مخازن|حجز|system|manage|platform|cashier|pos\b|inventory/],
    ['tool', /حاسبه|مختبر|محول|اداه|calc|tool|lab|convert/]
  ];
  function classify(repo, text) {
    var topic = (repo.topics || []).filter(function (t) { return CATS.indexOf(t) > -1; })[0];
    if (topic) return topic;
    var t = String(text).toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
    var hit = RULES.filter(function (r) { return r[1].test(t); })[0];
    return hit ? hit[0] : 'tool';
  }

  var cats = $('#cats'), currentCat = 'all';
  function applyFilter() {
    $$('button', cats).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cat === currentCat)); });
    $$('.proj', grid).forEach(function (c) { c.hidden = currentCat !== 'all' && c.dataset.cat !== currentCat; });
  }
  cats.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]');
    if (!b) return;
    currentCat = b.dataset.cat;
    applyFilter();
  });

  /* مشروع جديد: العنوان والشرح من صفحته نفسها (على نفس النطاق)، ثم يعاد تصنيفه */
  function describe(p, card, title, desc) {
    var url;
    try { url = new URL(p.live); } catch (e) { return; }
    if (url.origin !== location.origin) return;

    function apply(m) {
      if (m.title) title.textContent = m.title;
      if (!p.hasDesc && m.desc) desc.textContent = m.desc;
      card.dataset.cat = classify(p, [p.ar, p.hasDesc ? p.dAr : '', m.title, m.desc].join(' '));
      applyFilter();
    }
    var key = 'meta:' + p.ar, cached = null;
    try { cached = JSON.parse(store.get(key)); } catch (e) {}
    if (cached) apply(cached.m);
    if (cached && cached.s === p.pushed) return;

    fetch(url.href).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      function text(sel, attr) {
        var n = doc.querySelector(sel);
        var v = n ? (attr ? n.getAttribute(attr) : n.textContent) : '';
        v = String(v || '').replace(/\s+/g, ' ').trim();
        return v.length > 180 ? v.slice(0, 177) + '…' : v;
      }
      var m = {
        title: text('title') || text('h1'),
        desc: text('meta[name="description"]', 'content') || text('meta[property="og:description"]', 'content') || text('main p')
      };
      store.set(key, JSON.stringify({ s: p.pushed, m: m }));
      apply(m);
    }).catch(function () {});
  }

  function renderProjects() {
    if (projectsFailed) return;
    grid.textContent = '';
    PROJECTS.forEach(function (p) {
      var card = el('article', 'card proj reveal');
      card.dataset.cat = p.cat || classify(p, [p.ar, p.dAr].join(' '));
      var title = el('h3', '', p[lang]);
      card.appendChild(title);
      var langs = el('div', 'langs');
      card.appendChild(langs);
      var desc = el('p', 'muted', lang === 'en' ? p.dEn : p.dAr);
      card.appendChild(desc);
      var actions = el('div', 'proj__actions');
      if (p.live) {
        var live = linkBtn(p.live, 'fa-solid fa-arrow-up-right-from-square', UI[lang].live);
        live.className = 'btn btn--primary btn--sm';
        actions.appendChild(live);
      }
      if (p.repo) {
        var code = linkBtn(p.repo, 'fa-brands fa-github', UI[lang].code);
        code.className = 'btn btn--sm';
        actions.appendChild(code);
      }
      if (p.note) card.appendChild(el('p', 'muted', lang === 'en' ? p.noteEn || p.note : p.note));
      card.appendChild(actions);
      grid.appendChild(card);
      observe(card);
      if (p.auto) describe(p, card, title, desc);
      if (p.repo) getLangs(p.repo.split('/').pop()).then(function (d) { renderLangs(langs, d); });
      else renderLangs(langs, null);
    });
    applyFilter();
  }

  // All public repos of the owner (cached 6h, stale cache on failure). Filtering and ordering happen in loadProjects.
  function loadAutoRepos() {
    var key = 'repos4:' + OWNER, cached = null;
    try { cached = JSON.parse(store.get(key)); } catch (e) {}
    var stale = cached && Array.isArray(cached.d) ? cached.d : [];
    if (cached && Array.isArray(cached.d) && Date.now() - cached.t < REPOS_TTL) return Promise.resolve(stale);

    return fetch('https://api.github.com/users/' + OWNER + '/repos?type=owner&per_page=100&sort=pushed', {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        if (!Array.isArray(d)) throw new Error('bad format');
        var list = d
          .filter(function (x) { return !x.private && isHttps(x.html_url); })
          .map(function (x) {
            var live = isHttps(x.homepage) ? x.homepage
              : (x.has_pages ? 'https://' + OWNER + '.github.io/' + x.name + '/' : null);
            return {
              ar: x.name, en: x.name,
              dAr: x.description || 'مشروع على GitHub',
              dEn: x.description || 'GitHub project',
              repo: x.html_url, live: live,
              created: x.created_at || '',
              topics: x.topics || [],
              auto: true, hasDesc: !!x.description, pushed: x.pushed_at,
              skip: !!(x.fork || x.archived || /\.github\.io$/i.test(x.name))
            };
          });
        store.set(key, JSON.stringify({ t: Date.now(), d: list }));
        return list;
      })
      .catch(function () { return stale; });
  }

  function loadProjects() {
    var curated = fetch('projects.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (list) { return Array.isArray(list) ? list : []; })
      .catch(function () { return null; });

    return Promise.all([curated, loadAutoRepos()]).then(function (res) {
      var base = res[0] || [], auto = res[1] || [], shown = {}, out = [];

      base = base.filter(function (p) { return p && p.name; });

      base.forEach(function (p) { // curated text and order win
        var k = nameKey(p.name);
        if (!shown[k]) { out.push(p); shown[k] = true; }
      });

      auto.filter(function (p) { return !shown[repoKey(p)] && !p.skip && p.created > NEW_AFTER; })
        .sort(function (a, b) { return a.created < b.created ? -1 : 1; })
        .forEach(function (p) { out.push(p); });

      PROJECTS = out;
      if (!PROJECTS.length) {
        grid.textContent = '';
        grid.appendChild(el('p', 'muted', lang === 'en' ? 'Projects could not be loaded. Please try again later.' : 'تعذّر تحميل المشاريع. حاول مرة أخرى لاحقًا.'));
        projectsFailed = true;
        return;
      }
      renderProjects();
    });
  }

  /* ---------- Init ---------- */
  $('#printBtn').addEventListener('click', function () {
    // iOS home-screen apps ignore window.print(); open the CV PDF instead so it can be printed/shared.
    if (window.navigator.standalone === true) { window.open('cv-ali-kamil-yaseen.pdf', '_blank'); return; }
    try { window.print(); } catch (e) { window.open('cv-ali-kamil-yaseen.pdf', '_blank'); }
  });
  $('#year').textContent = new Date().getFullYear();
  if (lang === 'en') applyLang('en'); else buildPager();
  loadProjects();

  // Replaces the old inline onerror handler (blocked by CSP).
  $$('img').forEach(function (img) {
    function drop() { img.remove(); }
    if (img.complete && img.naturalWidth === 0) drop(); else img.addEventListener('error', drop, { once: true });
  });
  show(location.hash.slice(1), false);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
