/*
  db.js — طبقة قاعدة البيانات المدمجة (CRUD + حفظ في localStorage).
  لماذا: تحاكي قاعدة بيانات علائقية بلا سيرفر ولا تثبيت، والبيانات تبقى بعد تحديث الصفحة.
  قاعدة ذهبية: لا يستدعيها إلا api.js. الواجهة تتكلم مع API فقط.
  كل دالة ترجع نسخة (clone) حتى لا يعدّل أحد البيانات الأصلية مباشرة بالخطأ.
*/
(function (App) {
  const STORAGE_KEY = 'chi_db_v2'; // بادئة ثابتة ورقم إصدار؛ تغييره يمسح البيانات القديمة
  const TABLES = ['Users', 'Departments', 'Courses', 'Staff', 'News', 'Timetables', 'ContactMessages', 'FailedCourses', 'Registrations'];
  const clone = v => JSON.parse(JSON.stringify(v));
  let data = null;

  // يقرأ من localStorage، وإن كان فارغًا أو تالفًا يرجع للبيانات الأصلية
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && TABLES.every(t => Array.isArray(saved[t]))) return saved;
    } catch (e) { /* التخزين غير متاح أو JSON تالف: نستخدم البيانات الأصلية */ }
    return App.makeSeed();
  }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (e) { /* ممتلئ أو ممنوع: نكمل بالذاكرة فقط */ }
  }

  function table(name) {
    if (!data[name]) throw new Error('جدول غير موجود: ' + name);
    return data[name];
  }

  const DB = {
    all: name => clone(table(name)),

    find(name, id) {
      const row = table(name).find(r => r.id === Number(id));
      return row ? clone(row) : null;
    },

    where: (name, fn) => clone(table(name).filter(fn)),

    // يولّد المعرّف تلقائيًا (أكبر معرّف + 1)
    insert(name, row) {
      const rows = table(name);
      const id = rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
      const saved = { ...row, id };
      rows.push(saved);
      persist();
      return clone(saved);
    },

    // يرجع الصف بعد التعديل أو null إن لم يوجد؛ المعرّف لا يتغير
    update(name, id, changes) {
      const row = table(name).find(r => r.id === Number(id));
      if (!row) return null;
      Object.assign(row, changes, { id: row.id });
      persist();
      return clone(row);
    },

    remove(name, id) {
      const rows = table(name);
      const i = rows.findIndex(r => r.id === Number(id));
      if (i === -1) return false;
      rows.splice(i, 1);
      persist();
      return true;
    },

    // يعيد البيانات الوهمية الأصلية (زر "إعادة ضبط البيانات التجريبية")
    reset() {
      data = App.makeSeed();
      persist();
    }
  };

  data = load();
  persist(); // أول تشغيل: يثبّت التواريخ النسبية في التخزين
  App.DB = DB;
})(window.App = window.App || {});
