/*
  main.js — نقطة بدء التطبيق (آخر ملف يُحمَّل).
  لماذا: يملأ الهيكل الثابت من SITE_CONFIG (الاسم، التذييل)، يفعّل منطقة المستخدم وقائمة الموبايل، ثم يشغّل الراوتر.
*/
(function (App) {
  const esc = App.UI.escapeHTML;
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('navToggle');

  // اسم المعهد والشعار الحرفي والتذييل كلها من SITE_CONFIG
  function renderChrome() {
    const c = SITE_CONFIG;
    document.getElementById('brandName').textContent = c.brandText;
    document.getElementById('brandMark').textContent = c.shortName;
    document.getElementById('footer').innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div><h2>${esc(c.name)}</h2><p>${esc(c.tagline)}</p></div>
          <div><h2>روابط سريعة</h2>
            <ul><li><a href="#/news">الأخبار</a></li><li><a href="#/timetables">الجداول</a></li><li><a href="#/contact">تواصل معنا</a></li></ul>
          </div>
          <div><h2>بيانات التواصل</h2>
            <ul><li>${esc(c.address)}</li><li>${esc(c.phone)}</li><li>${esc(c.email)}</li></ul>
          </div>
        </div>
        <p class="copyright">© ${new Date().getFullYear()} ${esc(c.name)} — نموذج تقديمي (Prototype)، وجميع البيانات وهمية.</p>
      </div>`;
  }

  // فتح وإغلاق قائمة الموبايل (تُغلق تلقائيًا عند أي تنقل)
  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  window.addEventListener('hashchange', () => setMenu(false));

  renderChrome();
  App.Auth.init();
  App.Router.start();
})(window.App = window.App || {});
