/*
  pages2.js — الصفحات التفاعلية: الجداول، التواصل، تسجيل الدخول، إنشاء حساب.
  لماذا: فصلناها عن pages.js حتى لا يتجاوز أي ملف نحو 400 سطر. تُضاف إلى App.Pages نفسه.
  كل البيانات عبر App.API، وكل نموذج يمر عبر UI.bindForm (رسائل عربية + إشعارات).
*/
(function (App) {
  const UI = App.UI;
  const esc = UI.escapeHTML;
  const $ = id => document.getElementById(id);

  // حسابات العرض: زر "تعبئة حساب تجريبي"
  const DEMO = {
    student: { email: 'student1@chi.test', password: 'student123' },
    teacher: { email: 'teacher1@chi.test', password: 'teacher123' }
  };

  // [النص, لون الشارة] لعدّاد الامتحان
  function countdown(dateStr) {
    const today = new Date(new Date().toDateString());
    const d = Math.round((new Date(dateStr + 'T00:00:00') - today) / 864e5);
    if (d < 0) return ['انتهى', ''];
    if (d === 0) return ['اليوم', 'badge-danger'];
    if (d === 1) return ['غدًا', 'badge-notice'];
    if (d === 2) return ['بعد يومين', 'badge-notice'];
    return ['بعد ' + d + (d <= 10 ? ' أيام' : ' يومًا'), ''];
  }

  const span = t => `<bdi>${esc(t.startTime)} – ${esc(t.endTime)}</bdi>`;
  const course = t => `<strong>${esc(t.courseCode)}</strong> ${esc(t.courseName)}`;

  const lectureTable = rows => UI.table('جدول المحاضرات',
    ['اليوم', 'الوقت', 'المادة', 'القسم', 'القاعة', 'المدرّس', 'المستوى'],
    rows.map(t => `<tr><td>${esc(t.day)}</td><td>${span(t)}</td><td>${course(t)}</td><td>${esc(t.departmentName)}</td>
      <td>${esc(t.room)}</td><td>${esc(t.staffName || '—')}</td><td>${t.level}</td></tr>`).join(''));

  const examTable = rows => UI.table('جدول الامتحانات',
    ['التاريخ', 'الموعد', 'الوقت', 'المادة', 'القسم', 'القاعة', 'المستوى'],
    rows.map(t => {
      const [label, cls] = countdown(t.date);
      return `<tr><td>${esc(UI.formatDate(t.date))}</td><td><span class="badge ${cls}">${esc(label)}</span></td><td>${span(t)}</td>
        <td>${course(t)}</td><td>${esc(t.departmentName)}</td><td>${esc(t.room)}</td><td>${t.level}</td></tr>`;
    }).join(''));

  const Pages2 = {
    // الجداول (للزائر والمعلم): فلتر القسم والمستوى والنوع
    timetables(root) {
      const state = { dept: '', level: '', type: 'lecture' };
      const levels = [['', 'كل المستويات']].concat(SITE_CONFIG.levels.map(l => [l, 'المستوى ' + l]));

      root.innerHTML = `
        ${UI.pageHead('الجداول والامتحانات', 'اختر القسم والمستوى لعرض المحاضرات أو مواعيد الامتحانات.')}
        <div class="container section">
          <div class="toolbar">
            <div class="field"><label for="ttDept">القسم</label><select id="ttDept"><option value="">كل الأقسام</option></select></div>
            <div class="field"><label for="ttLevel">المستوى</label><select id="ttLevel">${UI.optionsHTML(levels, state.level)}</select></div>
            <div class="chips" id="ttType" role="group" aria-label="نوع الجدول">
              <button class="chip" type="button" data-type="lecture" aria-pressed="true">المحاضرات</button>
              <button class="chip" type="button" data-type="exam" aria-pressed="false">الامتحانات</button>
            </div>
          </div>
          <div id="ttList"></div>
        </div>`;

      const refresh = () => UI.load($('ttList'),
        () => App.API.get(`/timetables?type=${state.type}&departmentId=${state.dept}&level=${state.level}`),
        rows => (state.type === 'lecture' ? lectureTable(rows) : examTable(rows)),
        { empty: 'لا توجد عناصر مطابقة لهذا الاختيار. جرّب «كل الأقسام» أو «كل المستويات».' });

      // قائمة الأقسام تُعبّأ بعد وصولها (الجدول نفسه لا ينتظرها)
      App.API.get('/departments')
        .then(r => $('ttDept').insertAdjacentHTML('beforeend', UI.optionsHTML(r.data.map(d => [d.id, d.name]))))
        .catch(() => { /* الفلتر اختياري */ });

      $('ttDept').addEventListener('change', e => { state.dept = e.target.value; refresh(); });
      $('ttLevel').addEventListener('change', e => { state.level = e.target.value; refresh(); });
      $('ttType').addEventListener('click', e => {
        const btn = e.target.closest('[data-type]');
        if (!btn) return;
        state.type = btn.dataset.type;
        $('ttType').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        refresh();
      });
      refresh();
    },

    // التواصل: النموذج يحفظ الرسالة في ContactMessages عبر POST /contact
    contact(root) {
      const c = SITE_CONFIG;
      const user = App.Auth.currentUser();
      root.innerHTML = `
        ${UI.pageHead('تواصل معنا', 'اكتب لنا وسنرد عليك في أقرب وقت.')}
        <div class="container section split">
          <aside class="card">
            <h2>بيانات المعهد</h2>
            <ul class="info-list">
              <li><strong>العنوان</strong>${esc(c.address)}</li>
              <li><strong>الهاتف</strong><bdi>${esc(c.phone)}</bdi></li>
              <li><strong>البريد الإلكتروني</strong><bdi>${esc(c.email)}</bdi></li>
              <li><strong>مواعيد العمل</strong>من السبت إلى الخميس، من 9 صباحًا حتى 3 عصرًا</li>
            </ul>
          </aside>
          <form class="card" id="contactForm" novalidate>
            <div class="field"><label for="cName">الاسم</label><input id="cName" name="name" autocomplete="name" value="${esc(user ? user.name : '')}"></div>
            <div class="field"><label for="cEmail">البريد الإلكتروني</label><input id="cEmail" name="email" type="email" dir="ltr" autocomplete="email" value="${esc(user ? user.email : '')}"></div>
            <div class="field"><label for="cSubject">الموضوع</label><input id="cSubject" name="subject"></div>
            <div class="field"><label for="cMessage">الرسالة</label><textarea id="cMessage" name="message" rows="5"></textarea></div>
            <p class="form-error" role="alert" hidden></p>
            <button class="btn btn-primary" type="submit">إرسال الرسالة</button>
          </form>
        </div>`;

      const form = $('contactForm');
      UI.bindForm(form, async data => {
        await App.API.post('/contact', data);
        UI.toast('تم إرسال رسالتك بنجاح، سنرد عليك قريبًا.');
        form.reset();
      });
    },

    // الدخول: تبويبا طالب/معلم + تعبئة حساب تجريبي؛ عدم تطابق الدور تُرجعه API كرسالة واضحة
    login(root) {
      const user = App.Auth.currentUser();
      if (user) {
        root.innerHTML = `${UI.pageHead('تسجيل الدخول')}
          <div class="container section"><div class="empty">
            <p>أنت مسجّل الدخول باسم <strong>${esc(user.name)}</strong>.</p>
            <a class="btn btn-primary" href="#/">الرئيسية</a>
          </div></div>`;
        return;
      }
      let role = 'student';
      root.innerHTML = `
        ${UI.pageHead('تسجيل الدخول', 'ادخل كطالب لتسجيل موادك، أو كمعلم لإدارة الأخبار والجداول.')}
        <div class="container section">
          <div class="card auth-card">
            <div class="tabs" id="roleTabs" role="group" aria-label="نوع الحساب">
              <button class="tab" type="button" data-role="student" aria-pressed="true">طالب</button>
              <button class="tab" type="button" data-role="teacher" aria-pressed="false">معلم</button>
            </div>
            <form id="loginForm" novalidate>
              <div class="field"><label for="lEmail">البريد الإلكتروني</label><input id="lEmail" name="email" type="email" dir="ltr" autocomplete="username"></div>
              <div class="field"><label for="lPass">كلمة المرور</label><input id="lPass" name="password" type="password" dir="ltr" autocomplete="current-password"></div>
              <p class="form-error" role="alert" hidden></p>
              <div class="form-actions">
                <button class="btn btn-primary" type="submit">دخول</button>
                <button class="btn btn-outline" type="button" id="demoBtn">تعبئة حساب تجريبي</button>
              </div>
            </form>
            <p class="note" id="demoHint"></p>
            <p class="note">لا تملك حسابًا؟ <a href="#/register">أنشئ حساب طالب</a></p>
          </div>
        </div>`;

      const showHint = () => { $('demoHint').innerHTML = `حساب تجريبي: <bdi>${DEMO[role].email}</bdi> / <bdi>${DEMO[role].password}</bdi>`; };
      showHint();
      $('roleTabs').addEventListener('click', e => {
        const btn = e.target.closest('[data-role]');
        if (!btn) return;
        role = btn.dataset.role;
        $('roleTabs').querySelectorAll('.tab').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        showHint();
      });
      $('demoBtn').addEventListener('click', () => {
        $('lEmail').value = DEMO[role].email;
        $('lPass').value = DEMO[role].password;
      });
      UI.bindForm($('loginForm'), async d => {
        const u = await App.Auth.login(d.email, d.password, role);
        UI.toast('مرحبًا ' + u.name);
        App.Router.go(u.role === 'teacher' ? '/dashboard' : '/courses');
      });
    },

    // التسجيل ينشئ حساب طالب فقط ويدخله مباشرة
    register(root) {
      const levels = [['', 'اختر السنة']].concat(SITE_CONFIG.levels.map(l => [l, 'السنة ' + l]));
      root.innerHTML = `
        ${UI.pageHead('إنشاء حساب طالب')}
        <div class="container section">
          <form class="card auth-card" id="registerForm" novalidate>
            <div class="field"><label for="rName">الاسم</label><input id="rName" name="name" autocomplete="name"></div>
            <div class="field"><label for="rEmail">البريد الإلكتروني</label><input id="rEmail" name="email" type="email" dir="ltr" autocomplete="email"></div>
            <div class="field"><label for="rDept">القسم</label><select id="rDept" name="departmentId"><option value="">اختر القسم</option></select></div>
            <div class="field"><label for="rLevel">السنة الدراسية</label><select id="rLevel" name="level">${UI.optionsHTML(levels, '')}</select></div>
            <div class="field"><label for="rPass">كلمة المرور (6 أحرف على الأقل)</label><input id="rPass" name="password" type="password" dir="ltr" autocomplete="new-password"></div>
            <div class="field"><label for="rConfirm">تأكيد كلمة المرور</label><input id="rConfirm" name="confirm" type="password" dir="ltr" autocomplete="new-password"></div>
            <p class="form-error" role="alert" hidden></p>
            <button class="btn btn-primary" type="submit">إنشاء الحساب</button>
            <p class="note">لديك حساب؟ <a href="#/login">سجّل الدخول</a></p>
          </form>
        </div>`;

      App.API.get('/departments')
        .then(r => $('rDept').insertAdjacentHTML('beforeend', UI.optionsHTML(r.data.map(d => [d.id, d.name]))))
        .catch(() => UI.toast('تعذّر تحميل قائمة الأقسام.', 'error'));

      UI.bindForm($('registerForm'), async d => {
        if (d.password !== d.confirm) throw { message: 'كلمتا المرور غير متطابقتين.' };
        const u = await App.Auth.register({ name: d.name, email: d.email, password: d.password, departmentId: d.departmentId, level: d.level });
        UI.toast('تم إنشاء حسابك، مرحبًا ' + u.name);
        App.Router.go('/courses');
      });
    }
  };

  Object.assign(App.Pages, Pages2);
})(window.App = window.App || {});
