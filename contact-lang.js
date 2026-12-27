(function () {
  var root = document.documentElement, btn = document.getElementById('langToggle');
  var lang = 'ar';
  try { if (localStorage.getItem('lang') === 'en') lang = 'en'; } catch (e) {}
  function apply() {
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-en]').forEach(function (el) {
      if (el.__ar === undefined) el.__ar = el.innerHTML;
      if (lang === 'en') el.textContent = el.getAttribute('data-en'); else el.innerHTML = el.__ar;
    });
    btn.textContent = lang === 'en' ? 'ع' : 'EN';
    document.title = lang === 'en' ? 'Contact Ali Kamil Yaseen' : 'تواصل مع علي كامل ياسين';
  }
  btn.addEventListener('click', function () {
    lang = lang === 'en' ? 'ar' : 'en';
    try { localStorage.setItem('lang', lang); } catch (e) {}
    apply();
  });
  apply();
})();
