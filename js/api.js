/*
  api.js — باك إند محاكى. دوال async تشبه REST: App.API.get('/news') ... App.API.post('/auth/login', body).
  لماذا: الواجهة لا تعرف شيئًا عن التخزين. لو أردنا سيرفرًا حقيقيًا نستبدل محتوى هذا الملف
  بـ fetch إلى سيرفر Express دون تغيير الواجهة.
  كل طلب: تأخير 200-400ms ← تحقق من الجلسة والدور ← تحقق من المدخلات ← {status, data} أو رفض {status, message}.
  الجلسة: المفتاح chi_session في sessionStorage (يكتبه هذا الملف عند الدخول، ويقرأه auth.js للعرض فقط).
*/
(function (App) {
  const DB = App.DB;
  const SESSION_KEY = 'chi_session';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const ROLE_LABEL = { student: 'طالب', teacher: 'معلم' };

  const ok = (data, status = 200) => ({ status, data });
  const fail = (status, message) => { throw { status, message }; };
  const today = () => new Date().toISOString().slice(0, 10);
  const publicUser = ({ password, ...rest }) => rest; // لا نُرجع كلمة المرور للواجهة أبدًا

  /* ---------- الجلسة والتحقق ---------- */
  function sessionUser() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      return s ? DB.find('Users', s.id) : null; // الدور يُقرأ من الجدول لا من الجلسة
    } catch (e) { return null; }
  }

  function startSession(user) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(publicUser(user))); } catch (e) { /* تجاهل */ }
  }

  // rules: { field: [الاسم العربي, أقل طول, أكبر طول] } ← يرجع القيم بعد trim أو يرفض 400
  function validate(body, rules) {
    const clean = {};
    for (const [field, [label, min, max]] of Object.entries(rules)) {
      const v = String(body[field] ?? '').trim();
      if (!v) fail(400, `حقل «${label}» مطلوب.`);
      if (v.length < min || v.length > max) fail(400, `حقل «${label}» يجب أن يكون بين ${min} و${max} حرفًا.`);
      clean[field] = v;
    }
    return clean;
  }

  function validEmail(v) {
    if (!EMAIL_RE.test(v)) fail(400, 'صيغة البريد الإلكتروني غير صحيحة.');
  }

  /* ---------- الأخبار ---------- */
  const withAuthor = n => ({ ...n, authorName: (DB.find('Users', n.authorId) || {}).name });

  function newsFields(body) {
    const d = validate(body, { title: ['العنوان', 5, 120], summary: ['الملخص', 10, 200], body: ['نص الخبر', 20, 3000] });
    if (!SITE_CONFIG.newsCategories.includes(body.category)) fail(400, 'اختر تصنيفًا صحيحًا للخبر.');
    return { ...d, category: body.category };
  }

  function listNews({ query }) {
    const q = (query.q || '').trim().toLowerCase();
    const rows = DB.where('News', n =>
      (!query.category || n.category === query.category) &&
      (!q || (n.title + ' ' + n.summary).toLowerCase().includes(q)));
    return ok(rows.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).map(withAuthor));
  }

  const getNews = ({ params: [id] }) => ok(withAuthor(DB.find('News', id) || fail(404, 'الخبر غير موجود.')));

  const createNews = ({ body, user }) =>
    ok(DB.insert('News', { ...newsFields(body), date: today(), authorId: user.id }), 201);

  function updateNews({ params: [id], body }) {
    if (!DB.find('News', id)) fail(404, 'الخبر غير موجود.');
    return ok(DB.update('News', id, newsFields(body)));
  }

  const deleteNews = ({ params: [id] }) => DB.remove('News', id) ? ok({ id }) : fail(404, 'الخبر غير موجود.');

  /* ---------- الأقسام والهيئة التدريسية ---------- */
  function listDepartments() {
    return ok(DB.all('Departments').map(d => ({
      ...d,
      courses: DB.where('Courses', c => c.departmentId === d.id)
        .map(c => ({ ...c, staffName: (DB.find('Staff', c.staffId) || {}).name }))
    })));
  }

  function listStaff({ query }) {
    const rows = DB.where('Staff', s => !query.departmentId || s.departmentId === Number(query.departmentId));
    return ok(rows.map(s => ({ ...s, departmentName: (DB.find('Departments', s.departmentId) || {}).name })));
  }

  /* ---------- الجداول والامتحانات ---------- */
  function enrichTimetable(t) {
    const c = DB.find('Courses', t.courseId) || {};
    return {
      ...t,
      courseCode: c.code, courseName: c.name, departmentId: c.departmentId,
      departmentName: (DB.find('Departments', c.departmentId) || {}).name,
      staffName: (DB.find('Staff', c.staffId) || {}).name
    };
  }

  // المحاضرات أولًا مرتبة بالأيام، ثم الامتحانات بالتاريخ
  const sortKey = t => (t.type === 'lecture' ? '0' + SITE_CONFIG.days.indexOf(t.day) : '1' + t.date) + t.startTime;

  // الجداول غير متاحة لحساب الطالب، فله صفحة تسجيل المواد
  function listTimetables({ query, user }) {
    if (user && user.role === 'student') fail(403, 'الجداول غير متاحة لحساب الطالب.');
    const rows = DB.all('Timetables').map(enrichTimetable).filter(t =>
      (!query.departmentId || t.departmentId === Number(query.departmentId)) &&
      (!query.level || t.level === Number(query.level)) &&
      (!query.type || t.type === query.type));
    return ok(rows.sort((a, b) => sortKey(a).localeCompare(sortKey(b))));
  }

  function updateTimetable({ params: [id], body }) {
    const row = DB.find('Timetables', id) || fail(404, 'العنصر غير موجود في الجدول.');
    const { startTime, endTime } = body;
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) fail(400, 'صيغة الوقت غير صحيحة، مثال: 09:00.');
    if (endTime <= startTime) fail(400, 'وقت النهاية يجب أن يكون بعد وقت البداية.');
    const { room } = validate(body, { room: ['القاعة', 1, 30] });
    const changes = { startTime, endTime, room };
    if (row.type === 'lecture') {
      if (!SITE_CONFIG.days.includes(body.day)) fail(400, 'اختر يومًا صحيحًا.');
      changes.day = body.day;
    } else {
      if (!DATE_RE.test(body.date)) fail(400, 'صيغة التاريخ غير صحيحة.');
      changes.date = body.date;
    }
    return ok(enrichTimetable(DB.update('Timetables', id, changes)));
  }

  /* ---------- تسجيل مواد الطالب ---------- */
  const myRegistrations = user => DB.where('Registrations', r => r.studentId === user.id);

  // علامة المادة لهذا الطالب: رسوب، أو أساسية لقسمه وسنته، أو سمر/إضافية. null = غير متاحة له
  function courseTag(course, user, failed) {
    if (failed.includes(course.id)) return 'fail';
    if (course.kind !== 'core') return course.kind;
    return course.departmentId === user.departmentId && course.level === user.level ? 'core' : null;
  }

  // كل ما تحتاجه صفحة التسجيل: المواد المتاحة وعلاماتها والساعات المستخدمة
  function studentCourses(user) {
    const failed = DB.where('FailedCourses', f => f.studentId === user.id).map(f => f.courseId);
    const registered = myRegistrations(user).map(r => r.courseId);
    const courses = DB.all('Courses')
      .map(c => ({
        ...c, tag: courseTag(c, user, failed), registered: registered.includes(c.id),
        staffName: (DB.find('Staff', c.staffId) || {}).name
      }))
      .filter(c => c.tag);
    return {
      departmentName: (DB.find('Departments', user.departmentId) || {}).name,
      level: user.level,
      maxHours: SITE_CONFIG.maxHours,
      usedHours: courses.reduce((sum, c) => sum + (c.registered ? c.credits : 0), 0),
      courses
    };
  }

  const listMyCourses = ({ user }) => ok(studentCourses(user));

  function addCourse({ body, user }) {
    const state = studentCourses(user);
    const course = state.courses.find(c => c.id === Number(body.courseId)) || fail(404, 'هذه المادة غير متاحة لك.');
    if (course.registered) fail(400, 'المادة مسجّلة بالفعل.');
    const left = state.maxHours - state.usedHours;
    if (course.credits > left) {
      fail(400, `لا يمكن التسجيل: ساعات المادة ${course.credits} والمتبقي لك ${left} من ${state.maxHours}.`);
    }
    DB.insert('Registrations', { studentId: user.id, courseId: course.id });
    return ok(studentCourses(user), 201);
  }

  function dropCourse({ params: [courseId], user }) {
    const row = myRegistrations(user).find(r => r.courseId === courseId) || fail(404, 'المادة غير مسجّلة عندك.');
    DB.remove('Registrations', row.id);
    return ok(studentCourses(user));
  }

  /* ---------- رسائل التواصل ---------- */
  function sendContact({ body }) {
    const d = validate(body, {
      name: ['الاسم', 2, 60], email: ['البريد الإلكتروني', 5, 100],
      subject: ['الموضوع', 3, 100], message: ['الرسالة', 10, 1000]
    });
    validEmail(d.email);
    return ok(DB.insert('ContactMessages', { ...d, createdAt: new Date().toISOString(), isRead: false }), 201);
  }

  const listMessages = () => ok(DB.all('ContactMessages').sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  const markRead = ({ params: [id] }) => ok(DB.update('ContactMessages', id, { isRead: true }) || fail(404, 'الرسالة غير موجودة.'));
  const deleteMessage = ({ params: [id] }) => DB.remove('ContactMessages', id) ? ok({ id }) : fail(404, 'الرسالة غير موجودة.');

  /* ---------- الدخول والحسابات ---------- */
  function login({ body }) {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !body.password) fail(400, 'أدخل البريد الإلكتروني وكلمة المرور.');
    validEmail(email);
    const user = DB.where('Users', u => u.email.toLowerCase() === email && u.password === body.password)[0];
    if (!user) fail(401, 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    if (user.role !== body.role) {
      fail(403, `هذا الحساب مسجّل كـ«${ROLE_LABEL[user.role]}»، اختر تبويب ${ROLE_LABEL[user.role]} للدخول.`);
    }
    startSession(user);
    return ok({ user: publicUser(user) });
  }

  // التسجيل ينشئ حساب طالب فقط، ويدخله مباشرة
  function register({ body }) {
    const d = validate(body, { name: ['الاسم', 3, 60], email: ['البريد الإلكتروني', 5, 100], password: ['كلمة المرور', 6, 50] });
    validEmail(d.email);
    const dept = DB.find('Departments', body.departmentId) || fail(400, 'اختر القسم.');
    const level = Number(body.level);
    if (!SITE_CONFIG.levels.includes(level)) fail(400, 'اختر السنة الدراسية.');
    if (DB.where('Users', u => u.email.toLowerCase() === d.email.toLowerCase()).length) fail(400, 'هذا البريد مسجّل مسبقًا.');
    const user = DB.insert('Users', { ...d, role: 'student', departmentId: dept.id, level });
    startSession(user);
    return ok({ user: publicUser(user) }, 201);
  }

  function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* تجاهل */ }
    return ok({});
  }

  const me = ({ user }) => ok({ user: publicUser(user) });
  const resetData = () => { DB.reset(); return ok({}); };

  /* ---------- جدول المسارات والتنفيذ ---------- */
  // [الطريقة, النمط, المعالج, الدور المطلوب]  الدور: بلا = مفتوح، 'any' = أي مسجّل، 'student' أو 'teacher' = هذا الدور فقط
  const ROUTES = [
    ['GET', /^\/news$/, listNews],
    ['GET', /^\/news\/(\d+)$/, getNews],
    ['POST', /^\/news$/, createNews, 'teacher'],
    ['PUT', /^\/news\/(\d+)$/, updateNews, 'teacher'],
    ['DELETE', /^\/news\/(\d+)$/, deleteNews, 'teacher'],
    ['GET', /^\/departments$/, listDepartments],
    ['GET', /^\/staff$/, listStaff],
    ['GET', /^\/timetables$/, listTimetables],
    ['PUT', /^\/timetables\/(\d+)$/, updateTimetable, 'teacher'],
    ['GET', /^\/my\/courses$/, listMyCourses, 'student'],
    ['POST', /^\/my\/courses$/, addCourse, 'student'],
    ['DELETE', /^\/my\/courses\/(\d+)$/, dropCourse, 'student'],
    ['POST', /^\/contact$/, sendContact],
    ['GET', /^\/contact$/, listMessages, 'teacher'],
    ['PUT', /^\/contact\/(\d+)$/, markRead, 'teacher'],
    ['DELETE', /^\/contact\/(\d+)$/, deleteMessage, 'teacher'],
    ['POST', /^\/auth\/login$/, login],
    ['POST', /^\/auth\/register$/, register],
    ['POST', /^\/auth\/logout$/, logout],
    ['GET', /^\/auth\/me$/, me, 'any'],
    ['POST', /^\/admin\/reset$/, resetData, 'teacher']
  ];

  function handle(method, url, body) {
    const [path, qs] = url.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    const user = sessionUser();
    for (const [m, pattern, fn, role] of ROUTES) {
      const match = m === method && path.match(pattern);
      if (!match) continue;
      if (role && !user) fail(401, 'يجب تسجيل الدخول أولًا.');
      if (role && role !== 'any' && user.role !== role) fail(403, 'ليس لديك صلاحية لتنفيذ هذا الإجراء.');
      return fn({ params: match.slice(1).map(Number), query, body: body || {}, user });
    }
    return fail(404, 'المسار المطلوب غير موجود.');
  }

  function request(method, url, body) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try { resolve(handle(method, url, body)); }
        catch (err) {
          if (err && err.status) return reject(err);
          console.error(err);
          reject({ status: 500, message: 'حدث خطأ غير متوقع.' });
        }
      }, 200 + Math.random() * 200);
    });
  }

  App.API = {
    get: url => request('GET', url),
    post: (url, body) => request('POST', url, body),
    put: (url, body) => request('PUT', url, body),
    delete: url => request('DELETE', url)
  };
})(window.App = window.App || {});
