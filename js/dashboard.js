/*
  dashboard.js — لوحة تحكم المعلم (أخبار، جداول، رسائل التواصل، إعادة الضبط).
  لماذا: أبسط شكل يُظهر كامل الدورة (واجهة ← API ← قاعدة البيانات). الراوتر يحميها بالـ Route Guard،
  و api.js يتحقق من دور المعلم في كل طلب أيضًا. كل بيانات اللوحة عبر App.API فقط.
*/
(function (App) {
  const UI = App.UI;
  const esc = UI.escapeHTML;
  const $ = id => document.getElementById(id);

  const TABS = [['news', 'الأخبار'], ['timetables', 'الجداول'], ['messages', 'رسائل التواصل']];
  let activeTab = 'news'; // يبقى التبويب المختار عند إعادة فتح اللوحة

  const fail = err => UI.toast((err && err.message) || 'حدث خطأ غير متوقع.', 'error');

  /* ---------- تبويب الأخبار: جدول + نموذج منبثق للإضافة والتعديل ---------- */
  function openNewsForm(item, done) {
    const n = item || { title: '', summary: '', body: '', category: SITE_CONFIG.newsCategories[0] };
    const dlg = UI.modal(item ? 'تعديل الخبر' : 'إضافة خبر', `
      <form novalidate>
        <div class="field"><label for="nTitle">العنوان</label><input id="nTitle" name="title" value="${esc(n.title)}"></div>
        <div class="field"><label for="nCat">التصنيف</label>
          <select id="nCat" name="category">${UI.optionsHTML(SITE_CONFIG.newsCategories.map(c => [c, c]), n.category)}</select></div>
        <div class="field"><label for="nSummary">الملخص</label><textarea id="nSummary" name="summary" rows="2">${esc(n.summary)}</textarea></div>
        <div class="field"><label for="nBody">نص الخبر</label><textarea id="nBody" name="body" rows="5">${esc(n.body)}</textarea></div>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">حفظ</button>
          <button class="btn btn-outline" type="button" data-close>إلغاء</button>
        </div>
      </form>`);
    UI.bindForm(dlg.querySelector('form'), async d => {
      if (item) await App.API.put('/news/' + item.id, d);
      else await App.API.post('/news', d);
      dlg.close();
      UI.toast(item ? 'تم حفظ التعديل.' : 'تمت إضافة الخبر، وسيظهر في صفحة الأخبار فورًا.');
      done();
    });
  }

  function newsPanel(el) {
    el.innerHTML = '<div class="toolbar"><button class="btn btn-primary" type="button" id="addNews">+ إضافة خبر</button></div><div id="newsRows"></div>';
    const box = el.querySelector('#newsRows');
    let items = [];
    const reload = () => UI.load(box, () => App.API.get('/news'), data => {
      items = data;
      return UI.table('الأخبار', ['العنوان', 'التصنيف', 'التاريخ', 'الكاتب', 'إجراءات'], data.map(n => `
        <tr>
          <td>${esc(n.title)}</td>
          <td><span class="badge${n.category === 'إعلانات إدارية' ? ' badge-notice' : ''}">${esc(n.category)}</span></td>
          <td class="nowrap">${esc(UI.formatDate(n.date))}</td>
          <td>${esc(n.authorName || '—')}</td>
          <td class="nowrap"><div class="actions">
            <button class="btn btn-sm btn-outline" type="button" data-edit="${n.id}" aria-label="تعديل: ${esc(n.title)}">تعديل</button>
            <button class="btn btn-sm btn-danger" type="button" data-del="${n.id}" aria-label="حذف: ${esc(n.title)}">حذف</button>
          </div></td>
        </tr>`).join(''));
    }, { empty: 'لا توجد أخبار بعد. اضغط «إضافة خبر» لنشر أول خبر.' });

    el.querySelector('#addNews').addEventListener('click', () => openNewsForm(null, reload));
    box.addEventListener('click', async e => {
      const edit = e.target.closest('[data-edit]');
      const del = e.target.closest('[data-del]');
      if (edit) openNewsForm(items.find(n => n.id === Number(edit.dataset.edit)), reload);
      if (del && await UI.confirmBox('هل تريد حذف هذا الخبر نهائيًا؟', 'حذف')) {
        try { await App.API.delete('/news/' + del.dataset.del); UI.toast('تم حذف الخبر.'); reload(); }
        catch (err) { fail(err); }
      }
    });
    reload();
  }

  /* ---------- تبويب الجداول: تعديل الموعد والقاعة ---------- */
  function openTimetableForm(t, done) {
    const lecture = t.type === 'lecture';
    const dlg = UI.modal('تعديل: ' + t.courseCode + (lecture ? ' (محاضرة)' : ' (امتحان)'), `
      <form novalidate>
        ${lecture
          ? `<div class="field"><label for="tDay">اليوم</label><select id="tDay" name="day">${UI.optionsHTML(SITE_CONFIG.days.map(d => [d, d]), t.day)}</select></div>`
          : `<div class="field"><label for="tDate">التاريخ</label><input id="tDate" name="date" type="date" value="${esc(t.date)}"></div>`}
        <div class="field-row">
          <div class="field"><label for="tStart">وقت البداية</label><input id="tStart" name="startTime" type="time" value="${esc(t.startTime)}"></div>
          <div class="field"><label for="tEnd">وقت النهاية</label><input id="tEnd" name="endTime" type="time" value="${esc(t.endTime)}"></div>
        </div>
        <div class="field"><label for="tRoom">القاعة</label><input id="tRoom" name="room" value="${esc(t.room)}"></div>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">حفظ</button>
          <button class="btn btn-outline" type="button" data-close>إلغاء</button>
        </div>
      </form>`);
    UI.bindForm(dlg.querySelector('form'), async d => {
      await App.API.put('/timetables/' + t.id, d);
      dlg.close();
      UI.toast('تم تحديث الجدول.');
      done();
    });
  }

  function timetablesPanel(el) {
    let items = [];
    const reload = () => UI.load(el, () => App.API.get('/timetables'), data => {
      items = data;
      return UI.table('الجداول', ['النوع', 'المادة', 'القسم', 'الموعد', 'الوقت', 'القاعة', 'المستوى', 'إجراء'], data.map(t => `
        <tr>
          <td><span class="badge${t.type === 'exam' ? ' badge-notice' : ''}">${t.type === 'exam' ? 'امتحان' : 'محاضرة'}</span></td>
          <td><strong>${esc(t.courseCode)}</strong> ${esc(t.courseName)}</td>
          <td>${esc(t.departmentName)}</td>
          <td class="nowrap">${esc(t.type === 'exam' ? UI.formatDate(t.date) : t.day)}</td>
          <td class="nowrap"><bdi>${esc(t.startTime)} – ${esc(t.endTime)}</bdi></td>
          <td>${esc(t.room)}</td>
          <td>${t.level}</td>
          <td><button class="btn btn-sm btn-outline" type="button" data-edit="${t.id}" aria-label="تعديل جدول ${esc(t.courseName)}">تعديل</button></td>
        </tr>`).join(''));
    }, { empty: 'لا توجد عناصر في الجداول.' });

    el.addEventListener('click', e => {
      const btn = e.target.closest('[data-edit]');
      if (btn) openTimetableForm(items.find(t => t.id === Number(btn.dataset.edit)), reload);
    });
    reload();
  }

  /* ---------- تبويب الرسائل: عرض + تعليم كمقروءة + حذف ---------- */
  function setUnread(rows) {
    const badge = $('unreadBadge');
    if (!badge) return;
    const n = rows.filter(m => !m.isRead).length;
    badge.textContent = n;
    badge.hidden = !n;
  }

  const fetchMessages = () => App.API.get('/contact').then(res => { setUnread(res.data); return res; });

  const messageCard = m => `
    <article class="card msg${m.isRead ? '' : ' msg-new'}">
      <div class="card-meta">
        <span class="badge${m.isRead ? '' : ' badge-notice'}">${m.isRead ? 'مقروءة' : 'جديدة'}</span>
        <time datetime="${esc(m.createdAt)}">${esc(UI.formatDateTime(m.createdAt))}</time>
      </div>
      <h3>${esc(m.subject)}</h3>
      <p class="muted">${esc(m.name)} · <a href="mailto:${esc(m.email)}">${esc(m.email)}</a></p>
      <p>${esc(m.message)}</p>
      <div class="actions">
        ${m.isRead ? '' : `<button class="btn btn-sm btn-primary" type="button" data-read="${m.id}">تعليم كمقروءة</button>`}
        <button class="btn btn-sm btn-danger" type="button" data-del="${m.id}">حذف</button>
      </div>
    </article>`;

  function messagesPanel(el) {
    const reload = () => UI.load(el, fetchMessages, rows => `<div class="stack">${rows.map(messageCard).join('')}</div>`,
      { empty: 'لا توجد رسائل تواصل حتى الآن.' });
    el.addEventListener('click', async e => {
      const read = e.target.closest('[data-read]');
      const del = e.target.closest('[data-del]');
      try {
        if (read) { await App.API.put('/contact/' + read.dataset.read); reload(); }
        if (del && await UI.confirmBox('هل تريد حذف هذه الرسالة؟', 'حذف')) {
          await App.API.delete('/contact/' + del.dataset.del);
          UI.toast('تم حذف الرسالة.');
          reload();
        }
      } catch (err) { fail(err); }
    });
    reload();
  }

  /* ---------- الصفحة نفسها ---------- */
  const PANELS = { news: newsPanel, timetables: timetablesPanel, messages: messagesPanel };

  // كل تبويب يُرسم داخل عنصر جديد، فتختفي مستمعاته مع العنصر ولا تتراكم
  function showPanel() {
    const box = document.createElement('div');
    $('dashPanel').replaceChildren(box);
    PANELS[activeTab](box);
  }

  function dashboard(root) {
    root.innerHTML = `
      <div class="page-head"><div class="container dash-head">
        <h1>لوحة التحكم</h1>
        <button class="btn btn-light btn-sm" type="button" id="resetBtn">إعادة ضبط البيانات التجريبية</button>
      </div></div>
      <div class="container section">
        <div class="tabs" id="dashTabs" role="group" aria-label="أقسام اللوحة">${TABS.map(([key, label]) =>
          `<button class="tab" type="button" data-tab="${key}" aria-pressed="${key === activeTab}">${label}${
            key === 'messages' ? ' <span class="badge badge-danger" id="unreadBadge" hidden></span>' : ''}</button>`).join('')}</div>
        <div id="dashPanel"></div>
      </div>`;

    $('dashTabs').addEventListener('click', e => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      activeTab = btn.dataset.tab;
      $('dashTabs').querySelectorAll('.tab').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      showPanel();
    });

    $('resetBtn').addEventListener('click', async () => {
      if (!await UI.confirmBox('ستُحذف كل التعديلات وتعود البيانات الوهمية الأصلية. هل تتابع؟', 'إعادة الضبط')) return;
      try {
        await App.API.post('/admin/reset');
        UI.toast('تمت إعادة ضبط البيانات التجريبية.');
        showPanel();
        fetchMessages().catch(() => {});
      } catch (err) { fail(err); }
    });

    showPanel();
    if (activeTab !== 'messages') fetchMessages().catch(() => {}); // لتظهر شارة الرسائل الجديدة من البداية
  }

  App.Pages.dashboard = dashboard;
})(window.App = window.App || {});
