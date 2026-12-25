/* تبديل الوضع الليلي / النهاري */
(function () {
  var root = document.documentElement;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');

  function current() {
    return root.getAttribute('data-theme') || (mq.matches ? 'dark' : 'light');
  }

  function setMeta(mode) {
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      metas[i].removeAttribute('media');
      metas[i].setAttribute('content', mode === 'dark' ? '#05070d' : '#f4f9ff');
    }
  }

  document.getElementById('themeBtn').addEventListener('click', function () {
    var next = current() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    setMeta(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });
})();

/* التنقل بين أقسام الصفحة الرئيسية: ضغط، أسهم لوحة المفاتيح، أو سحب */
(function () {
  var bar = document.getElementById('tabs');
  if (!bar) return;
  var tabs = [].slice.call(bar.querySelectorAll('.tab'));
  var panels = tabs.map(function (t) { return document.getElementById('panel-' + t.dataset.tab); });
  var index = 0;

  function show(i, user) {
    index = i;
    bar.style.setProperty('--i', i);
    tabs.forEach(function (t, n) {
      t.setAttribute('aria-selected', n === i);
      t.tabIndex = n === i ? 0 : -1;
      panels[n].hidden = n !== i;
      panels[n].classList.toggle('in', user && n === i);
    });
    if (user) {
      try { history.replaceState(null, '', '#' + tabs[i].dataset.tab); } catch (e) {}
    }
  }

  bar.setAttribute('role', 'tablist');
  tabs.forEach(function (t, n) {
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-controls', panels[n].id);
    panels[n].setAttribute('role', 'tabpanel');
    t.addEventListener('click', function () { show(n, true); });
  });

  /* الاتجاه من اليمين: السهم الأيسر يعني القسم التالي */
  bar.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    var next = (index + step + tabs.length) % tabs.length;
    show(next, true);
    tabs[next].focus();
  });

  var x = null, y = null;
  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    /* حواف الشاشة محجوزة لإيماءة الرجوع في المتصفح */
    x = e.touches.length === 1 && t.clientX > 30 && t.clientX < window.innerWidth - 30 ? t.clientX : null;
    y = t.clientY;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (x === null) return;
    var dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
    x = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    var next = index + (dx > 0 ? 1 : -1);
    if (next >= 0 && next < tabs.length) show(next, true);
  }, { passive: true });

  var start = tabs.map(function (t) { return '#' + t.dataset.tab; }).indexOf(location.hash);
  show(start < 0 ? 0 : start, false);
})();
