/*
  pages.js — رسم الصفحات العامة: الرئيسية، عن المعهد، الأقسام، الأخبار، الهيئة التدريسية + 404 وغير مسموح.
  لماذا: الراوتر لا يعرف شكل الصفحات، وهذا الملف لا يعرف الروابط. كل دالة تأخذ (root, route) وتكتب داخل <main>.
  كل البيانات تأتي من App.API فقط (لا يلمس App.DB). الجداول والتواصل والدخول في pages2.js.
*/
(function (App) {
  const UI = App.UI;
  const esc = UI.escapeHTML;
  const $ = id => document.getElementById(id);

  const AVATAR_COLORS = ['var(--c-primary)', 'var(--c-accent)', 'var(--c-notice)', 'var(--c-primary-dark)'];
  const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']; // ترتيب Date.getDay()

  // بطاقات الوصول السريع؛ لون الحافة يفرّق نوع المحتوى (جداول / أخبار / أكاديمي)
  const QUICK_LINKS = [
    { href: '#/timetables', bar: 'var(--c-accent)', title: 'الجداول والامتحانات', text: 'محاضراتك وامتحاناتك حسب القسم والمستوى.' },
    { href: '#/news', bar: 'var(--c-notice)', title: 'الأخبار والإعلانات', text: 'كل جديد المعهد والإعلانات الإدارية في مكان واحد.' },
    { href: '#/departments', bar: 'var(--c-primary)', title: 'الأقسام والبرامج', text: 'تعرّف على التخصصات والمواد الدراسية.' },
    { href: '#/staff', bar: 'var(--c-primary)', title: 'الهيئة التدريسية', text: 'تعرّف على مدرّسيك وطرق التواصل معهم.' }
  ];
  // تحل محل بطاقة الجداول عند دخول الطالب
  const COURSES_LINK = { href: '#/courses', bar: 'var(--c-accent)', title: 'تسجيل المواد', text: 'سجّل موادك أو احذفها وتابع ساعاتك.' };

  /* ---------- قوالب مشتركة ---------- */
  // الإعلانات الإدارية بلون كهرماني ليتميّز عن باقي الأخبار
  const badge = cat => `<span class="badge${cat === 'إعلانات إدارية' ? ' badge-notice' : ''}">${esc(cat)}</span>`;

  const newsCard = n => `
    <article class="card news-card">
      <div class="card-meta">${badge(n.category)}<time datetime="${esc(n.date)}">${esc(UI.formatDate(n.date))}</time></div>
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.summary)}</p>
      <button class="btn btn-sm btn-outline" type="button" data-news="${n.id}" aria-label="قراءة الخبر: ${esc(n.title)}">قراءة الخبر</button>
    </article>`;

  // يفتح تفاصيل الخبر في نافذة منبثقة (الراوتر بلا مسارات ديناميكية فنبقي الأمر بسيطًا)
  // يُربط دائمًا بعنصر داخل الصفحة نفسها لا بـ <main>، حتى لا تتراكم المستمعات مع كل تنقل
  function bindNewsButtons(scope) {
    scope.addEventListener('click', async e => {
      const btn = e.target.closest('[data-news]');
      if (!btn) return;
      try {
        const n = (await App.API.get('/news/' + btn.dataset.news)).data;
        UI.modal(n.title, `
          <div class="card-meta">${badge(n.category)}<time>${esc(UI.formatDate(n.date))}</time><span>${esc(n.authorName || '')}</span></div>
          <p class="news-body">${esc(n.body)}</p>`);
      } catch (err) { UI.toast(err.message || 'تعذّر فتح الخبر.', 'error'); }
    });
  }

  const staffCard = s => `
    <article class="card staff-card">
      <span class="avatar" style="--av:${AVATAR_COLORS[(s.departmentId - 1) % AVATAR_COLORS.length]}" aria-hidden="true">${esc(UI.initials(s.name))}</span>
      <div>
        <h3>${esc(s.name)}</h3>
        <p class="muted">${esc(s.title)} · ${esc(s.departmentName)}</p>
        <p>${esc(s.bio)}</p>
        <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>
      </div>
    </article>`;

  const deptCard = d => `
    <section class="card dept">
      <h2>${esc(d.name)}</h2>
      <p>${esc(d.description)}</p>
      <p class="muted"><strong>رؤية القسم:</strong> ${esc(d.vision)}</p>
      ${UI.table('مواد قسم ' + d.name, ['الرمز', 'المادة', 'المستوى', 'الساعات', 'المدرّس'],
        d.courses.sort((a, b) => a.level - b.level).map(c => `
          <tr><td>${esc(c.code)}</td><td>${esc(c.name)}</td><td>${c.level}</td><td>${c.credits}</td><td>${esc(c.staffName || '—')}</td></tr>`).join(''))}
    </section>`;

  /* ---------- لوحة الرئيسية الجانبية ---------- */
  // للطالب: مواده المسجّلة ومجموع ساعاتها
  function myCoursesPanel() {
    UI.load($('todayList'), () => App.API.get('/my/courses'), d => {
      const mine = d.courses.filter(c => c.registered);
      if (!mine.length) return UI.emptyBox('لم تسجّل أي مادة بعد.');
      return `<p class="muted">${d.usedHours} من ${d.maxHours} ساعة</p><ul>${mine.map(c => `
        <li><b>${esc(c.code)}</b><span>${esc(c.name)}</span><small>${c.credits} س</small></li>`).join('')}</ul>`;
    });
  }

  // لغير الطالب: محاضرات اليوم، وإن لم توجد (مثل الجمعة) نعرض أقرب يوم دراسي
  function todayPanel() {
    UI.load($('todayList'), () => App.API.get('/timetables?type=lecture'), rows => {
      const start = new Date().getDay();
      for (let i = 0; i < 7; i++) {
        const name = DAY_NAMES[(start + i) % 7];
        const list = rows.filter(r => r.day === name).sort((a, b) => a.startTime.localeCompare(b.startTime));
        if (!list.length) continue;
        $('todayTitle').textContent = (i === 0 ? 'جدول اليوم · ' : 'أقرب محاضرات · ') + name;
        return `<ul>${list.slice(0, 4).map(r => `
          <li><time>${esc(r.startTime)}</time><span>${esc(r.courseName)}</span><small>${esc(r.room)}</small></li>`).join('')}</ul>`;
      }
      return UI.emptyBox('لا توجد محاضرات مسجّلة.');
    }, { empty: 'لا توجد محاضرات مسجّلة.' });
  }

  const Pages = {
    // الرئيسية: Hero (لوحة جانبية من API) + وصول سريع + آخر الأخبار + أرقام + دعوة للتواصل
    home(root) {
      const c = SITE_CONFIG;
      const user = App.Auth.currentUser();
      const isStudent = !!user && user.role === 'student';
      const quickLinks = isStudent ? [COURSES_LINK, ...QUICK_LINKS.slice(1)] : QUICK_LINKS;
      root.innerHTML = `
        <section class="hero">
          <div class="container hero-inner">
            <div>
              <h1>${esc(c.name)}</h1>
              <p class="hero-text">${esc(c.tagline)}</p>
              <div class="hero-actions">
                <a class="btn btn-light" href="${isStudent ? '#/courses' : '#/timetables'}">${isStudent ? 'تسجيل المواد' : 'جدولي الدراسي'}</a>
                <a class="btn btn-ghost" href="#/news">آخر الأخبار</a>
              </div>
            </div>
            <aside class="today" aria-label="${isStudent ? 'موادي المسجلة' : 'جدول اليوم'}">
              <h2 id="todayTitle">${isStudent ? 'موادي المسجّلة' : 'جدول اليوم'}</h2>
              <div id="todayList"></div>
              <a href="${isStudent ? '#/courses">إدارة موادي' : '#/timetables">عرض الجدول كاملًا'}</a>
            </aside>
          </div>
        </section>

        <section class="container section">
          <h2 class="section-title">وصول سريع</h2>
          <div class="links">${quickLinks.map(l => `
            <a class="link-row" href="${l.href}" style="--bar:${l.bar}">
              <h3>${esc(l.title)}</h3><p>${esc(l.text)}</p>
            </a>`).join('')}
          </div>
        </section>

        <section class="container section">
          <div class="section-bar"><h2 class="section-title">آخر الأخبار</h2><a href="#/news">كل الأخبار</a></div>
          <div id="homeNews"></div>
        </section>

        <section class="stats-band">
          <ul class="container stats">${c.stats.map(s => `
            <li><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></li>`).join('')}
          </ul>
        </section>

        <section class="container section">
          <div class="cta-box">
            <p>عندك سؤال عن التسجيل أو الجداول؟ اكتب لنا وسنرد عليك.</p>
            <a class="btn btn-primary" href="#/contact">تواصل معنا</a>
          </div>
        </section>`;

      if (isStudent) myCoursesPanel();
      else todayPanel();

      const newsBox = $('homeNews');
      bindNewsButtons(newsBox);
      UI.load(newsBox, () => App.API.get('/news'),
        rows => `<div class="cards">${rows.slice(0, 3).map(newsCard).join('')}</div>`, { empty: 'لا توجد أخبار بعد.' });
    },

    about(root) {
      const c = SITE_CONFIG;
      const values = [
        ['رسالتنا', 'إعداد خريجين يجمعون بين المعرفة النظرية والمهارة العملية، ويستطيعون الانضمام لسوق العمل من أول يوم.'],
        ['رؤيتنا', 'أن نكون الخيار الأول للطالب الباحث عن تعليم هندسي وتقني وإداري حديث وقريب من احتياج الصناعة.'],
        ['قيمنا', 'الجودة والنزاهة والعمل الجماعي والتعلّم المستمر، ونطبقها داخل القاعات والمعامل وفي أنشطة الطلاب.']
      ];
      root.innerHTML = `
        ${UI.pageHead('عن المعهد', c.tagline)}
        <section class="container section">
          <div class="cards">${values.map(([t, p]) => `<article class="card"><h2>${esc(t)}</h2><p>${esc(p)}</p></article>`).join('')}</div>
        </section>
        <section class="stats-band">
          <ul class="container stats">${c.stats.map(s => `<li><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></li>`).join('')}</ul>
        </section>
        <section class="container section">
          <div class="cta-box">
            <p><strong>مقر المعهد:</strong> ${esc(c.address)}. للاستفسار اتصل على ${esc(c.phone)} أو راسلنا.</p>
            <a class="btn btn-primary" href="#/contact">تواصل معنا</a>
          </div>
        </section>`;
    },

    departments(root) {
      root.innerHTML = `${UI.pageHead('الأقسام والبرامج', 'أقسام أكاديمية ومواد موزعة على ثلاثة مستويات.')}<div class="container section stack" id="deptList"></div>`;
      UI.load($('deptList'), () => App.API.get('/departments'), list => list.map(deptCard).join(''), { empty: 'لا توجد أقسام.' });
    },

    // الأخبار: بحث نصي + تصنيف، والنتيجة تُحمَّل من API عند كل تغيير
    news(root) {
      let category = '';
      let q = '';
      const cats = [''].concat(SITE_CONFIG.newsCategories);
      root.innerHTML = `
        ${UI.pageHead('الأخبار والإعلانات', 'تابع جديد المعهد والإعلانات الإدارية.')}
        <div class="container section">
          <div class="toolbar">
            <div class="field"><label for="newsQ">بحث</label><input id="newsQ" type="search" placeholder="ابحث في العناوين والملخصات"></div>
            <div class="chips" id="newsChips" role="group" aria-label="تصنيف الأخبار">${cats.map(c =>
              `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${esc(c || 'الكل')}</button>`).join('')}</div>
          </div>
          <div id="newsList"></div>
        </div>`;

      const list = $('newsList');
      const refresh = () => UI.load(list,
        () => App.API.get('/news?q=' + encodeURIComponent(q) + '&category=' + encodeURIComponent(category)),
        rows => `<p class="result-count">${rows.length} نتيجة</p><div class="cards">${rows.map(newsCard).join('')}</div>`,
        { empty: 'لا توجد أخبار مطابقة لبحثك. جرّب كلمة أخرى أو اختر «الكل».' });

      $('newsQ').addEventListener('input', UI.debounce(e => { q = e.target.value; refresh(); }, 300));
      $('newsChips').addEventListener('click', e => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        category = btn.dataset.cat;
        $('newsChips').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        refresh();
      });
      bindNewsButtons(list);
      refresh();
    },

    // الهيئة التدريسية: فلتر القسم (قائمة الأقسام نفسها من API)
    staff(root) {
      root.innerHTML = `
        ${UI.pageHead('الهيئة التدريسية', 'تعرّف على مدرّسيك وتواصل معهم.')}
        <div class="container section">
          <div class="toolbar">
            <div class="field"><label for="staffDept">القسم</label>
              <select id="staffDept"><option value="">كل الأقسام</option></select></div>
          </div>
          <div id="staffList"></div>
        </div>`;
      const sel = $('staffDept');
      const refresh = () => UI.load($('staffList'), () => App.API.get('/staff?departmentId=' + sel.value),
        rows => `<div class="cards">${rows.map(staffCard).join('')}</div>`, { empty: 'لا يوجد أعضاء هيئة تدريس في هذا القسم.' });

      App.API.get('/departments')
        .then(r => sel.insertAdjacentHTML('beforeend', UI.optionsHTML(r.data.map(d => [d.id, d.name]))))
        .catch(() => { /* الفلتر اختياري: القائمة تعمل بدونه */ });
      sel.addEventListener('change', refresh);
      refresh();
    },

    notFound(root) {
      root.innerHTML = `
        <div class="container section"><div class="empty">
          <h1>404</h1><p>الصفحة التي تبحث عنها غير موجودة.</p>
          <a class="btn btn-primary" href="#/">العودة للرئيسية</a>
        </div></div>`;
    },

    // يظهر عند فتح صفحة لا تخص دور المستخدم (مثل الطالب مع #/dashboard)
    forbidden(root) {
      root.innerHTML = `
        <div class="container section"><div class="empty">
          <h1>غير مسموح</h1><p>ليس لديك صلاحية لفتح هذه الصفحة.</p>
          <div class="actions actions-center">
            <a class="btn btn-primary" href="#/">العودة للرئيسية</a>
            <a class="btn btn-outline" href="#/login">تسجيل الدخول</a>
          </div>
        </div></div>`;
    }
  };

  App.Pages = Pages;
})(window.App = window.App || {});
