/*
  auth.js — الدخول والخروج وعرض حالة المستخدم في الـ Navbar.
  لماذا: يفصل منطق الجلسة عن الصفحات. التحقق الحقيقي من الدور يتم داخل api.js؛
  هذا الملف يقرأ الجلسة (sessionStorage) للعرض وللـ Route Guard فقط.
*/
(function (App) {
  const SESSION_KEY = 'chi_session';
  const esc = App.UI.escapeHTML;

  // المستخدم الحالي أو null (الجلسة لا تحمل كلمة المرور أبدًا)
  function currentUser() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); }
    catch (e) { return null; }
  }

  // يرسم منطقة المستخدم في الترويسة: الاسم + خروج، أو زر تسجيل الدخول
  function renderArea() {
    const user = currentUser();
    document.getElementById('authArea').innerHTML = user
      ? `<span class="user-chip">
           <span class="avatar" aria-hidden="true">${esc(App.UI.initials(user.name))}</span>
           <span class="user-name">${esc(user.name)}</span>
         </span>
         <button class="btn btn-sm btn-ghost" type="button" data-logout>خروج</button>`
      : '<a class="btn btn-sm btn-ghost" href="#/login">تسجيل الدخول</a>';
  }

  async function login(email, password, role) {
    const res = await App.API.post('/auth/login', { email, password, role });
    renderArea();
    return res.data.user;
  }

  // body: { name, email, password, departmentId } وينشئ حساب طالب ويدخله مباشرة
  async function register(body) {
    const res = await App.API.post('/auth/register', body);
    renderArea();
    return res.data.user;
  }

  async function logout() {
    try { await App.API.post('/auth/logout'); } catch (e) { /* تجاهل: الجلسة تُمسح محليًا على أي حال */ }
    renderArea();
    App.UI.toast('تم تسجيل الخروج.');
    App.Router.go('/');
  }

  function init() {
    renderArea();
    document.getElementById('authArea').addEventListener('click', e => {
      if (e.target.closest('[data-logout]')) logout();
    });
  }

  App.Auth = { currentUser, login, register, logout, init };
})(window.App = window.App || {});
