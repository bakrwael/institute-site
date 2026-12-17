/*
  courses.js — صفحة تسجيل المواد للطالب (#/courses).
  لماذا: ملف مستقل يضيف صفحته إلى App.Pages. القواعد (حد الساعات والمواد المتاحة) في api.js،
  وهذا الملف يعرض النتيجة ويرسل طلبات التسجيل والحذف فقط.
*/
(function (App) {
  const UI = App.UI;
  const esc = UI.escapeHTML;

  const TAG_CLASS = { fail: 'badge-danger', core: '', summer: 'badge-notice', extra: 'badge-extra' };
  const HEADS = ['الرمز', 'المادة', 'العلامة', 'الساعات', 'المدرّس', 'إجراء'];

  const badge = tag => `<span class="badge ${TAG_CLASS[tag]}">${esc(SITE_CONFIG.courseTags[tag])}</span>`;

  const row = (c, button) => `
    <tr><td>${esc(c.code)}</td><td>${esc(c.name)}</td><td>${badge(c.tag)}</td>
      <td>${c.credits}</td><td>${esc(c.staffName || '—')}</td><td class="nowrap">${button}</td></tr>`;

  const dropButton = c =>
    `<button class="btn btn-sm btn-danger" type="button" data-drop="${c.id}" data-name="${esc(c.name)}" aria-label="حذف: ${esc(c.name)}">حذف</button>`;

  // الزر يتعطل إذا كانت ساعات المادة أكبر من المتبقي (و api.js يرفضها أيضًا)
  const addButton = (c, left) => c.credits > left
    ? '<button class="btn btn-sm btn-outline" type="button" disabled>الساعات لا تكفي</button>'
    : `<button class="btn btn-sm btn-primary" type="button" data-add="${c.id}" aria-label="تسجيل: ${esc(c.name)}">تسجيل</button>`;

  function view(d) {
    const left = d.maxHours - d.usedHours;
    const mine = d.courses.filter(c => c.registered);
    const titles = { fail: 'مواد الرسوب', core: 'مقرر السنة ' + d.level, summer: 'مواد السمر كورس', extra: 'مواد إضافية' };

    // مجموعة لكل علامة؛ المجموعة التي لا تخص الطالب (مثل الرسوب) لا تظهر
    const groups = Object.keys(SITE_CONFIG.courseTags).map(tag => {
      const all = d.courses.filter(c => c.tag === tag);
      if (!all.length) return '';
      const open = all.filter(c => !c.registered);
      return `<h3 class="group-title">${esc(titles[tag])}</h3>` + (open.length
        ? UI.table(titles[tag], HEADS, open.map(c => row(c, addButton(c, left))).join(''))
        : UI.emptyBox('سجّلت كل مواد هذه المجموعة.'));
    }).join('');

    return `
      <div class="card hours-card">
        <p class="muted">${esc(d.departmentName)} · السنة الدراسية ${d.level}</p>
        <p class="hours-text"><strong>${d.usedHours}</strong> من ${d.maxHours} ساعة مسجّلة · المتبقي ${left}</p>
        <progress class="hours-bar" value="${d.usedHours}" max="${d.maxHours}" aria-label="الساعات المسجلة"></progress>
      </div>
      <section>
        <h2 class="section-title">موادي المسجّلة</h2>
        ${mine.length
          ? UI.table('موادي المسجلة', HEADS, mine.map(c => row(c, dropButton(c))).join(''))
          : UI.emptyBox('لم تسجّل أي مادة بعد. اختر من المواد المتاحة بالأسفل.')}
      </section>
      <section>
        <h2 class="section-title">المواد المتاحة للتسجيل</h2>
        ${groups}
      </section>`;
  }

  App.Pages.courses = function (root) {
    root.innerHTML = `
      ${UI.pageHead('تسجيل المواد', 'سجّل موادك أو احذفها، بحد أقصى ' + SITE_CONFIG.maxHours + ' ساعة.')}
      <div class="container section"><div class="stack" id="regBox"></div></div>`;
    const box = document.getElementById('regBox');

    // يرسل الطلب ثم يعيد رسم الصفحة بالحالة الجديدة دون قفز لأعلى
    async function send(btn, request, message) {
      btn.disabled = true;
      try {
        box.innerHTML = view((await request()).data);
        UI.toast(message);
      } catch (err) {
        btn.disabled = false;
        UI.toast((err && err.message) || 'حدث خطأ غير متوقع.', 'error');
      }
    }

    box.addEventListener('click', async e => {
      const add = e.target.closest('[data-add]');
      const drop = e.target.closest('[data-drop]');
      if (add) send(add, () => App.API.post('/my/courses', { courseId: add.dataset.add }), 'تم تسجيل المادة.');
      if (drop && await UI.confirmBox(`هل تريد حذف مادة «${drop.dataset.name}» من تسجيلك؟`, 'حذف')) {
        send(drop, () => App.API.delete('/my/courses/' + drop.dataset.drop), 'تم حذف المادة.');
      }
    });

    UI.load(box, () => App.API.get('/my/courses'), view);
  };
})(window.App = window.App || {});
