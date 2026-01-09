/* =========================================================
   script.js - Menu HTML + Login (Role) + Admin + Teacher App
   Përshtatur për HTML-në e fundit (me topNav + hero + sidebar)

   RUHEN NË localStorage:
   - users_db_v1  (përdorues)
   - session_v1   (kush është futur)
   - grades_data_v1 (klasa/nxënës/nota sipas mësuesit)
========================================================= */

const USERS_KEY = "users_db_v1";
const SESSION_KEY = "session_v1";
const GRADES_KEY = "grades_data_v1";

const $ = (id) => document.getElementById(id);

/* ---------------- Utils ---------------- */
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function todayDateSq() {
  return new Date().toLocaleDateString("sq-AL");
}

function greetingByHour() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Mirëmëngjes";
  if (h >= 12 && h < 18) return "Mirëdita";
  return "Mirëmbrëma";
}

/* ---------------- Defaults (admin + teacher test) ---------------- */
function ensureDefaults() {
  const users = loadJSON(USERS_KEY, []);

  if (!users.some(u => u.username === "admin")) {
    users.push({
      fullName: "Administrator Sistemi",
      username: "admin",
      password: "admin123",
      role: "admin"
    });
  }

  // teacher test i gatshëm
  if (!users.some(u => u.username === "klevis.jata")) {
    users.push({
      fullName: "Klevis Jata",
      username: "klevis.jata",
      password: "1234",
      role: "teacher"
    });
  }

  saveJSON(USERS_KEY, users);
}

/* ---------------- Username auto ---------------- */
function normalizeForUsername(fullName) {
  return String(fullName || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z\s]/g, "")
    .trim()
    .replace(/\s+/g, ".");
}

function generateUniqueUsername(fullName, users) {
  const base = normalizeForUsername(fullName);
  if (!base) return "";
  let candidate = base;
  let i = 1;
  while (users.some(u => u.username === candidate)) {
    i++;
    candidate = base + i;
  }
  return candidate;
}

/* ---------------- Auth ---------------- */
function getUsers() {
  return loadJSON(USERS_KEY, []);
}

function findUser(username, password) {
  const u = String(username || "").trim().toLowerCase();
  const p = String(password || "").trim();
  return getUsers().find(x => x.username.toLowerCase() === u && x.password === p) || null;
}

function getUserByUsername(username) {
  const u = String(username || "").trim().toLowerCase();
  return getUsers().find(x => x.username.toLowerCase() === u) || null;
}

function setSession(user) {
  saveJSON(SESSION_KEY, { username: user.username, role: user.role });
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
function getSession() {
  return loadJSON(SESSION_KEY, null);
}

/* ---------------- Routing / Visibility ---------------- */
function hideAll() {
  if ($("login")) $("login").style.display = "none";
  if ($("admin-panel")) $("admin-panel").style.display = "none";
  if ($("teacher-app")) $("teacher-app").style.display = "none";
}

function showLogin() {
  hideAll();
  // login është section në HTML; shfaqet normalisht
  const login = $("login");
  if (login) login.style.display = "block";
  // scroll te login (për UX)
  login?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showAdmin() {
  hideAll();
  $("admin-panel").style.display = "block";
  renderUsersTable();
}

function showTeacher(user) {
  hideAll();
  $("teacher-app").style.display = "block";
  renderTeacherGreeting(user);
  renderTeacherAll(user);
}

/* ---------------- Admin UI ---------------- */
function renderUsersTable() {
  const tbody = $("usersTableBody");
  if (!tbody) return;

  const users = getUsers();
  tbody.innerHTML = "";

  if (!users.length) {
    tbody.innerHTML = `<tr><td colspan="3" class="muted">Nuk ka përdorues ende.</td></tr>`;
    return;
  }

  users.forEach(u => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${u.fullName}</td>
      <td>${u.username}</td>
      <td>${u.role}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* ---------------- Grades DB (Teacher) ---------------- */
function loadGradesDB() {
  return loadJSON(GRADES_KEY, {});
}
function saveGradesDB(db) {
  saveJSON(GRADES_KEY, db);
}
function getTeacherData(user) {
  const db = loadGradesDB();
  const key = user.username;
  if (!db[key]) db[key] = { classes: [] };
  return { db, data: db[key] };
}
function saveTeacherData(user, db, data) {
  db[user.username] = data;
  saveGradesDB(db);
}

/* ---------------- Teacher UI ---------------- */
function renderTeacherGreeting(user) {
  const p = $("teacherGreeting");
  if (!p) return;
  // nuk e vendosim emrin në faqen e parë, por këtu pas login është ok
  p.innerHTML = `${greetingByHour()}, <strong>${user.fullName || "Mësues"}</strong>`;
}

function renderTeacherAll(user) {
  const { data } = getTeacherData(user);

  renderClassList(data);
  renderClassSelects(data);

  // students list
  renderStudentsList(data, $("classSelectStudent").value || "");

  // grades selects/table
  renderGradeStudentSelect(data, $("classSelectGrade").value || "");
  renderGradesTable(data, $("classSelectGrade").value || "", $("studentSelectGrade").value || "");

  // stats
  renderStats(data);
}

function renderClassList(data) {
  const ul = $("classList");
  if (!ul) return;

  ul.innerHTML = "";
  if (!data.classes.length) {
    ul.innerHTML = `<li class="muted">Nuk ka klasa ende.</li>`;
    return;
  }

  data.classes.forEach(c => {
    const li = document.createElement("li");
    li.textContent = `🏫 ${c.name} (${c.students.length} nxënës)`;
    ul.appendChild(li);
  });
}

function renderClassSelects(data) {
  const selStudent = $("classSelectStudent");
  const selGrade = $("classSelectGrade");
  if (!selStudent || !selGrade) return;

  const options = [`<option value="">-- Zgjidh klasën --</option>`]
    .concat(data.classes.map(c => `<option value="${c.name}">${c.name}</option>`))
    .join("");

  const prev1 = selStudent.value;
  const prev2 = selGrade.value;

  selStudent.innerHTML = options;
  selGrade.innerHTML = options;

  if (prev1 && data.classes.some(c => c.name === prev1)) selStudent.value = prev1;
  else if (data.classes.length) selStudent.value = data.classes[0].name;

  if (prev2 && data.classes.some(c => c.name === prev2)) selGrade.value = prev2;
  else if (data.classes.length) selGrade.value = data.classes[0].name;
}

function renderStudentsList(data, className) {
  const ul = $("studentList");
  if (!ul) return;

  ul.innerHTML = "";

  if (!className) {
    ul.innerHTML = `<li class="muted">Zgjidh një klasë.</li>`;
    return;
  }

  const cls = data.classes.find(c => c.name === className);
  if (!cls) {
    ul.innerHTML = `<li class="muted">Klasa nuk u gjet.</li>`;
    return;
  }

  if (!cls.students.length) {
    ul.innerHTML = `<li class="muted">Nuk ka nxënës ende në ${cls.name}.</li>`;
    return;
  }

  cls.students.forEach(s => {
    const li = document.createElement("li");
    li.textContent = `👨‍🎓 ${s.name} (nota: ${s.grades.length})`;
    ul.appendChild(li);
  });
}

function renderGradeStudentSelect(data, className) {
  const sel = $("studentSelectGrade");
  if (!sel) return;

  sel.innerHTML = `<option value="">-- Zgjidh nxënësin --</option>`;
  if (!className) return;

  const cls = data.classes.find(c => c.name === className);
  if (!cls) return;

  cls.students.forEach(s => {
    const opt = document.createElement("option");
    opt.value = s.name;
    opt.textContent = s.name;
    sel.appendChild(opt);
  });

  if (cls.students.length && !sel.value) {
    sel.value = cls.students[0].name;
  }
}

function renderGradesTable(data, className, studentName) {
  const body = $("gradesBody");
  if (!body) return;

  body.innerHTML = "";

  if (!className || !studentName) {
    body.innerHTML = `<tr><td colspan="2" class="muted">Zgjidh një nxënës për të parë notat.</td></tr>`;
    return;
  }

  const cls = data.classes.find(c => c.name === className);
  const st = cls?.students.find(s => s.name === studentName);

  if (!cls || !st) {
    body.innerHTML = `<tr><td colspan="2" class="muted">Nxënësi ose klasa nuk u gjet.</td></tr>`;
    return;
  }

  if (!st.grades.length) {
    body.innerHTML = `<tr><td colspan="2" class="muted">Nuk ka nota ende.</td></tr>`;
    return;
  }

  st.grades.forEach((g, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${i + 1}</td><td>${g}</td>`;
    body.appendChild(tr);
  });
}

function renderStats(data) {
  const ul = $("statsList");
  if (!ul) return;

  const allGrades = [];
  data.classes.forEach(c => c.students.forEach(s => allGrades.push(...s.grades)));

  if (!allGrades.length) {
    ul.innerHTML = `
      <li>Mesatarja: -</li>
      <li>Moda: -</li>
      <li>Numri i notave: 0</li>
    `;
    return;
  }

  const avg = allGrades.reduce((a, b) => a + b, 0) / allGrades.length;

  const freq = {};
  allGrades.forEach(g => { freq[g] = (freq[g] || 0) + 1; });

  let mode = allGrades[0];
  let best = 0;
  Object.keys(freq).forEach(k => {
    if (freq[k] > best) {
      best = freq[k];
      mode = Number(k);
    }
  });

  ul.innerHTML = `
    <li>Mesatarja: ${avg.toFixed(2)}</li>
    <li>Moda: ${mode}</li>
    <li>Numri i notave: ${allGrades.length}</li>
  `;
}

/* ---------------- Teacher Actions ---------------- */
function addClass(user) {
  const name = String($("className").value || "").trim().toUpperCase();
  if (!name) return alert("Shkruaj emrin e klasës (p.sh. 10A).");

  const { db, data } = getTeacherData(user);
  if (data.classes.some(c => c.name === name)) return alert("Kjo klasë ekziston.");

  data.classes.push({ name, students: [] });
  saveTeacherData(user, db, data);

  $("className").value = "";
  renderTeacherAll(user);
}

function addStudent(user) {
  const className = $("classSelectStudent").value || "";
  const studentName = String($("studentName").value || "").trim();

  if (!className) return alert("Zgjidh klasën.");
  if (studentName.split(" ").filter(Boolean).length < 2) {
    return alert("Shkruaj emër dhe mbiemër të nxënësit.");
  }

  const { db, data } = getTeacherData(user);
  const cls = data.classes.find(c => c.name === className);
  if (!cls) return alert("Klasa nuk u gjet.");

  if (cls.students.some(s => s.name.toLowerCase() === studentName.toLowerCase())) {
    return alert("Ky nxënës ekziston në këtë klasë.");
  }

  cls.students.push({ name: studentName, grades: [] });
  saveTeacherData(user, db, data);

  $("studentName").value = "";
  renderTeacherAll(user);
}

function addGrade(user) {
  const className = $("classSelectGrade").value || "";
  const studentName = $("studentSelectGrade").value || "";
  const grade = Number($("gradeValue").value);

  if (!className) return alert("Zgjidh klasën.");
  if (!studentName) return alert("Zgjidh nxënësin.");
  if (!Number.isFinite(grade) || grade < 4 || grade > 10) {
    return alert("Nota duhet të jetë nga 4 deri në 10.");
  }

  const { db, data } = getTeacherData(user);
  const cls = data.classes.find(c => c.name === className);
  const st = cls?.students.find(s => s.name === studentName);

  if (!cls || !st) return alert("Nxënësi ose klasa nuk u gjet.");

  st.grades.push(grade);
  saveTeacherData(user, db, data);

  $("gradeValue").value = "";
  renderTeacherAll(user);
}

/* ---------------- Init / Events ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  ensureDefaults();

  // vendos datën në hero nëse ekziston
  const dateEl = $("todayDate");
  if (dateEl) dateEl.textContent = `Data: ${todayDateSq()}`;

  // default: shfaq login (që është pjesë e faqes)
  // por nëse ka session, dërgo te paneli
  const sess = getSession();
  if (sess?.username) {
    const user = getUserByUsername(sess.username);
    if (user) {
      if (user.role === "admin") showAdmin();
      else showTeacher(user);
    } else {
      clearSession();
      showLogin();
    }
  } else {
    // në hyrje, lëre faqen siç është, por siguro që panelet të jenë të fshehura
    if ($("admin-panel")) $("admin-panel").style.display = "none";
    if ($("teacher-app")) $("teacher-app").style.display = "none";
  }

  // LOGIN submit
  $("loginForm")?.addEventListener("submit", (e) => {
    e.preventDefault();

    const pickedRole = document.querySelector("input[name='rolePick']:checked")?.value || "admin";
    const username = $("loginUsername")?.value || "";
    const password = $("loginPassword")?.value || "";

    const user = findUser(username, password);
    if (!user) return alert("Username ose password gabim.");

    // nëse user zgjedh rolin gabim, thjesht e paralajmërojmë (pa e prishur)
    if (pickedRole && user.role !== pickedRole) {
      // jo bllokim, vetëm info
      alert(`Kujdes: ke zgjedhur rolin "${pickedRole}", por llogaria është "${user.role}". Do hapet paneli i saktë.`);
    }

    setSession(user);

    // pastro inputet
    if ($("loginUsername")) $("loginUsername").value = "";
    if ($("loginPassword")) $("loginPassword").value = "";

    if (user.role === "admin") showAdmin();
    else showTeacher(user);
  });

  // LOGOUTS
  $("adminLogoutBtn")?.addEventListener("click", () => {
    clearSession();
    showLogin();
  });

  $("teacherLogoutBtn")?.addEventListener("click", () => {
    clearSession();
    showLogin();
  });

  // ADMIN: auto username preview
  $("newFullName")?.addEventListener("input", () => {
    const users = getUsers();
    const uname = generateUniqueUsername($("newFullName").value, users);
    if ($("newUsernameAuto")) $("newUsernameAuto").value = uname;
  });

  // ADMIN: create user
  $("adminCreateUserForm")?.addEventListener("submit", (e) => {
    e.preventDefault();

    const fullName = String($("newFullName")?.value || "").trim();
    const password = String($("newUserPassword")?.value || "").trim();
    const role = $("newUserRole")?.value || "teacher";

    if (fullName.split(" ").filter(Boolean).length < 2) {
      return alert("Shkruaj emër dhe mbiemër. Shembull: Klevis Jata");
    }
    if (password.length < 4) {
      return alert("Password minimumi 4 karaktere.");
    }

    const users = getUsers();
    const username = generateUniqueUsername(fullName, users);
    if (!username) return alert("Nuk mund të gjeneroj username nga ky emër.");

    users.push({ fullName, username, password, role });
    saveJSON(USERS_KEY, users);

    // clear form
    if ($("newFullName")) $("newFullName").value = "";
    if ($("newUsernameAuto")) $("newUsernameAuto").value = "";
    if ($("newUserPassword")) $("newUserPassword").value = "";
    if ($("newUserRole")) $("newUserRole").value = "teacher";

    renderUsersTable();
    alert(`Përdoruesi u krijua ✅\nUsername: ${username}`);
  });

  // TEACHER: actions
  $("btnAddClass")?.addEventListener("click", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return alert("Duhet të jesh i futur si mësues.");
    addClass(user);
  });

  $("btnAddStudent")?.addEventListener("click", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return alert("Duhet të jesh i futur si mësues.");
    addStudent(user);
  });

  $("btnAddGrade")?.addEventListener("click", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return alert("Duhet të jesh i futur si mësues.");
    addGrade(user);
  });

  // TEACHER: select changes
  $("classSelectStudent")?.addEventListener("change", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return;

    const { data } = getTeacherData(user);
    renderStudentsList(data, $("classSelectStudent").value || "");
    renderStats(data);
  });

  $("classSelectGrade")?.addEventListener("change", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return;

    const { data } = getTeacherData(user);
    renderGradeStudentSelect(data, $("classSelectGrade").value || "");
    renderGradesTable(data, $("classSelectGrade").value || "", $("studentSelectGrade").value || "");
    renderStats(data);
  });

  $("studentSelectGrade")?.addEventListener("change", () => {
    const sess = getSession();
    const user = sess ? getUserByUsername(sess.username) : null;
    if (!user || user.role !== "teacher") return;

    const { data } = getTeacherData(user);
    renderGradesTable(data, $("classSelectGrade").value || "", $("studentSelectGrade").value || "");
    renderStats(data);
  });
});
