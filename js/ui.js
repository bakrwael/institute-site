/*
  ui.js — أدوات واجهة صغيرة يستخدمها الجميع.
  لماذا: مكان واحد للحماية من حقن HTML، والإشعارات، وحالات (تحميل / خطأ / فراغ)، والنافذة المنبثقة،
  ومعالجة النماذج. فلا تكرر كل صفحة الكود نفسه.
*/
(function (App) {
  // أي نص يدخله المستخدم يمر من هنا قبل عرضه في الصفحة (حماية من XSS)
  function escapeHTML(value) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, ch => map[ch]);
  }
  const esc = escapeHTML;

  // إشعار قصير يختفي وحده؛ type: 'success' أو 'error'
  function toast(message, type = 'success') {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-wrap';
      wrap.setAttribute('role', 'status');
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = type === 'error' ? 'toast error' : 'toast';
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ---------- حالات التحميل والخطأ والفراغ ---------- */
  const spinner = (text = 'جارٍ التحميل...') =>
    `<div class="state" role="status"><span class="spinner" aria-hidden="true"></span>${esc(text)}</div>`;
  const errorBox = message =>
    `<div class="state state-error" role="alert"><p>${esc(message)}</p><button class="btn btn-sm btn-outline" type="button" data-retry>إعادة المحاولة</button></div>`;
  const emptyBox = text => `<div class="empty">${esc(text)}</div>`;

  // ينفّذ طلب API داخل عنصر ويعرض الحالات الثلاث. request دالة تُرجع Promise (لتُعاد عند "إعادة المحاولة").
  // render(data) تُرجع HTML. opts: { empty: نص حالة الفراغ }. الرمز token يتجاهل الردود المتأخرة بعد تغيير الفلتر أو الصفحة.
  function load(el, request, render, opts = {}) {
    const token = (el._token = (el._token || 0) + 1);
    const stale = () => token !== el._token || !el.isConnected;
    el.innerHTML = spinner();
    return request().then(res => {
      if (stale()) return;
      const data = res.data;
      if (Array.isArray(data) && !data.length) { el.innerHTML = emptyBox(opts.empty || 'لا توجد بيانات لعرضها.'); return; }
      el.innerHTML = render(data);
    }).catch(err => {
      if (stale()) return;
      if (!(err && err.status)) console.error(err);
      el.innerHTML = errorBox((err && err.message) || 'تعذّر تحميل البيانات.');
      el.querySelector('[data-retry]').addEventListener('click', () => load(el, request, render, opts));
    });
  }

  /* ---------- النافذة المنبثقة (<dialog> الأصلي: يدير التركيز وزر Esc وحده) ---------- */
  function modal(title, html) {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.setAttribute('aria-labelledby', 'modalTitle');
    dlg.innerHTML = `
      <div class="modal-head">
        <h2 id="modalTitle">${esc(title)}</h2>
        <button class="modal-x" type="button" data-close aria-label="إغلاق">&times;</button>
      </div>
      <div class="modal-body">${html}</div>`;
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.appendChild(dlg);
    dlg.showModal();
    return dlg;
  }

  // نافذة تأكيد تُرجع Promise<boolean> (تُستخدم قبل الحذف وإعادة الضبط)
  function confirmBox(message, okLabel = 'تأكيد') {
    return new Promise(resolve => {
      const dlg = modal('تأكيد الإجراء', `
        <p>${esc(message)}</p>
        <div class="form-actions">
          <button class="btn btn-danger" type="button" data-ok>${esc(okLabel)}</button>
          <button class="btn btn-outline" type="button" data-close>إلغاء</button>
        </div>`);
      let result = false;
      dlg.querySelector('[data-ok]').addEventListener('click', () => { result = true; dlg.close(); });
      dlg.addEventListener('close', () => resolve(result));
    });
  }

  // يربط نموذجًا بدالة handler(values): يمنع التكرار أثناء الإرسال ويعرض رسالة الخطأ العربية داخل النموذج
  function bindForm(form, handler) {
    const errorEl = form.querySelector('.form-error');
    const btn = form.querySelector('[type="submit"]');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errorEl.hidden = true;
      btn.disabled = true;
      try {
        await handler(Object.fromEntries(new FormData(form)));
      } catch (err) {
        if (err instanceof Error) console.error(err);
        errorEl.textContent = (err && err.message) || 'حدث خطأ غير متوقع.';
        errorEl.hidden = false;
        toast(errorEl.textContent, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ---------- قوالب مشتركة ---------- */
  const pageHead = (title, sub) =>
    `<div class="page-head"><div class="container"><h1>${esc(title)}</h1>${sub ? `<p class="page-sub">${esc(sub)}</p>` : ''}</div></div>`;

  // جدول جاهز داخل غلاف يتمرر أفقيًا على الشاشات الصغيرة؛ rowsHTML صفوف <tr> جاهزة ومُهرّبة
  const table = (caption, heads, rowsHTML) => `
    <div class="table-wrap"><table class="table">
      <caption class="sr-only">${esc(caption)}</caption>
      <thead><tr>${heads.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rowsHTML}</tbody>
    </table></div>`;

  // items: [[value, label], ...]
  const optionsHTML = (items, selected) => items.map(([v, l]) =>
    `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`).join('');

  // أول حرفين من الاسم لصورة رمزية؛ الفاصل غير الواصل يمنع تشابك الحروف العربية
  const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('\u200C');

  const formatDate = iso => new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const formatDateTime = iso => new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  App.UI = {
    escapeHTML, toast, spinner, errorBox, emptyBox, load, modal, confirmBox, bindForm,
    pageHead, table, optionsHTML, initials, formatDate, formatDateTime, debounce
  };
})(window.App = window.App || {});
