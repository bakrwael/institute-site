/*
  router.js — Hash Router يدوي (#/news) + حارس المسارات (Route Guard).
  لماذا: يعمل على file:// بلا سيرفر. عند كل تنقل: يبني القائمة حسب دور المستخدم، يرسم الصفحة،
  يحدّث عنوان التبويب، يميّز الرابط النشط، ويمرّر لأعلى الصفحة.
  الحارس يقرأ App.Auth.currentUser()، والتحقق الحقيقي من الدور يتكرر داخل api.js.
*/
(function (App) {
  // جدول المسارات: المسار ← مفتاح دالة الرسم في App.Pages ← الدور المطلوب (إن وُجد)
  // hideFor: دور لا يرى الصفحة، ويُحوَّل بدلًا منها إلى instead
  const ROUTES = [
    { path: '/', page: 'home', title: 'الرئيسية', nav: true },
    { path: '/about', page: 'about', title: 'عن المعهد', nav: true },
    { path: '/departments', page: 'departments', title: 'الأقسام', nav: true },
    { path: '/news', page: 'news', title: 'الأخبار', nav: true },
    { path: '/staff', page: 'staff', title: 'الهيئة التدريسية', nav: true },
    { path: '/timetables', page: 'timetables', title: 'الجداول', nav: true, hideFor: 'student', instead: '/courses' },
    { path: '/courses', page: 'courses', title: 'تسجيل المواد', role: 'student' },
    { path: '/contact', page: 'contact', title: 'تواصل معنا', nav: true },
    { path: '/login', page: 'login', title: 'تسجيل الدخول' },
    { path: '/register', page: 'register', title: 'إنشاء حساب' },
    { path: '/dashboard', page: 'dashboard', title: 'لوحة التحكم', role: 'teacher' },
    { path: '/forbidden', page: 'forbidden', title: 'غير مسموح' }
  ];
  const NOT_FOUND = { path: '', page: 'notFound', title: 'الصفحة غير موجودة' };

  const currentPath = () => (location.hash.slice(1) || '/').split('?')[0];
  const currentUser = () => App.Auth && App.Auth.currentUser();

  // روابط القائمة من الجدول نفسه، وتظهر حسب دور المستخدم
  function buildNav() {
    const user = currentUser();
    const role = user ? user.role : '';
    document.body.dataset.role = role;
    document.getElementById('nav').innerHTML = ROUTES
      .filter(r => (r.nav && !(role && r.hideFor === role)) || (r.role && r.role === role))
      .map(r => `<a href="#${r.path}" data-path="${r.path}">${r.title}</a>`).join('');
  }

  function markActive(path) {
    document.querySelectorAll('#nav a').forEach(a => {
      if (a.dataset.path === path) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  // يُنفَّذ عند كل تغيير في الرابط: قائمة ← حارس ← رسم ← عنوان ← تمييز ← تمرير لأعلى
  function navigate() {
    buildNav();
    const path = currentPath();
    const route = ROUTES.find(r => r.path === path) || NOT_FOUND;
    const user = currentUser();

    if (route.role && (!user || user.role !== route.role)) {
      location.hash = '#/forbidden';
      return;
    }
    if (user && route.hideFor === user.role) {
      location.replace('#' + route.instead); // replace حتى لا يعلق زر الرجوع
      return;
    }
    const render = App.Pages[route.page] || App.Pages.notFound;
    render(document.getElementById('main'), route);
    document.title = route.title + ' | ' + SITE_CONFIG.name;
    markActive(path);
    window.scrollTo(0, 0);
  }

  // ينتقل لمسار، وإن كنا فيه أصلًا (مثل الخروج من الرئيسية) يعيد الرسم
  function go(path) {
    if (currentPath() === path) navigate();
    else location.hash = '#' + path;
  }

  function start() {
    window.addEventListener('hashchange', navigate);
    navigate();
  }

  App.Router = { start, go, currentPath };
})(window.App = window.App || {});
