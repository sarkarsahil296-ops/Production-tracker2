// Production Tracker
// Inam rule: (production count - threshold) * rate, only above the threshold (see CONFIG).

// Settings: change the inam rule here.
const CONFIG = { threshold: 275, rate: 2, min: 100, max: 999 };
const EMP_KEY = "employeeList";
const $ = id => document.getElementById(id);
const norm = v => String(v || "").trim().toLowerCase();

const STORAGE_KEY = "productionRecords";
const PROFILE_NAME_KEY = "employeeName";
const PROFILE_MACHINE_KEY = "machineNo";

let records = loadRecords();
let editingId = null;

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function persistRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calculateInam(value) {
  const count = Number(value);
  if (!Number.isInteger(count) || count < CONFIG.min || count > CONFIG.max) return 0;
  return count > CONFIG.threshold ? (count - CONFIG.threshold) * CONFIG.rate : 0;
}

function saveProfile() {
  const name = document.getElementById("employeeName").value.trim();
  const machine = document.getElementById("machineNo").value.trim();

  localStorage.setItem(PROFILE_NAME_KEY, name);
  localStorage.setItem(PROFILE_MACHINE_KEY, machine);

  renderAvatar();
  clearTimeout(profileTimer);
  profileTimer = setTimeout(renderTable, 200);
}
let profileTimer;

function previewInam() {
  const value = document.getElementById("production").value;
  const count = Number(value);
  const valid = Number.isInteger(count) && count >= CONFIG.min && count <= CONFIG.max;
  const result = calculateInam(value);
  const box = document.getElementById("preview");

  document.getElementById("inam").value = value ? result : "";
  box.classList.toggle("warn", !!value && !valid);
  if (!value) box.textContent = "Inam calculation: Enter production count";
  else if (!valid) box.textContent = `Enter a number from ${CONFIG.min} to ${CONFIG.max}`;
  else if (count > CONFIG.threshold) box.textContent = `Inam: (${count} − ${CONFIG.threshold}) × ${CONFIG.rate} = ${result}`;
  else box.textContent = `${CONFIG.threshold + 1 - count} more to start earning inam`;
}

function checkExisting() {
  const date = document.getElementById("date").value;
  const note = document.getElementById("entryNote");
  const found = records.find(r => r.date === date && r.id !== editingId &&
    norm(r.name) === norm(document.getElementById("employeeName").value) &&
    norm(r.machine) === norm(document.getElementById("machineNo").value));
  if (!date || !found) { note.hidden = true; return; }
  note.replaceChildren(`A record already exists for this date (${found.production}). `,
    el("button", { type: "button", textContent: "Edit it", onclick: () => editEntry(found.id) }));
  note.hidden = false;
}

function saveEntry() {
  const date = document.getElementById("date").value;
  const production = Number(document.getElementById("production").value);
  const name = document.getElementById("employeeName").value.trim();
  const machine = document.getElementById("machineNo").value.trim();
  const month = document.getElementById("month").value;

  if (!name || !machine) {
    toast("Please enter employee name and machine number.");
    return;
  }

  if (!date || !month || date.slice(0, 7) !== month) {
    toast("Please select a date within the selected month.");
    return;
  }

  if (!Number.isInteger(production) || production < CONFIG.min || production > CONFIG.max) {
    toast("Enter a valid three-digit production count.");
    return;
  }

  const duplicate = records.find(record =>
    record.date === date &&
    norm(record.name) === norm(name) &&
    norm(record.machine) === norm(machine) &&
    record.id !== editingId
  );

  if (duplicate) {
    toast("A record already exists for this employee, machine and date. Please edit the existing record.");
    return;
  }

  const inam = calculateInam(production);

  if (editingId !== null) {
    const index = records.findIndex(record => record.id === editingId);
    if (index !== -1) {
      records[index] = { ...records[index], date, production, inam, name, machine };
    }
    editingId = null;
  } else {
    records.push({
      id: (globalThis.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
      date, production, inam, name, machine
    });
  }

  persistRecords();
  addEmployee(name, machine);
  resetEntryForm();
  advanceDate(date, month);
  renderTable();
  document.getElementById("production").focus();
}

function advanceDate(date, month) {
  const next = new Date(date + "T00:00:00");
  next.setDate(next.getDate() + 1);
  const value = localDateString(next);
  if (value.slice(0, 7) === month) document.getElementById("date").value = value;
}

function resetEntryForm() {
  document.getElementById("production").value = "";
  document.getElementById("inam").value = "";
  document.getElementById("preview").textContent = "Inam calculation: Enter production count";
  document.getElementById("saveButton").textContent = "+ ADD PRODUCTION";
  editingId = null;
}

function renderTable() {
  const month = document.getElementById("month").value;
  const name = document.getElementById("employeeName").value.trim();
  const machine = document.getElementById("machineNo").value.trim();

  const monthlyRecords = records
    .filter(record =>
      month && record.date.startsWith(month) &&
      norm(record.name) === norm(name) &&
      norm(record.machine) === norm(machine)
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const body = document.getElementById("tableBody");
  body.replaceChildren();

  let totalProduction = 0;
  let totalInam = 0;

  if (monthlyRecords.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.className = "empty";
    cell.textContent = "No production records available for this month.";
    row.appendChild(cell);
    body.appendChild(row);
  }

  monthlyRecords.forEach(record => {
    totalProduction += record.production;
    totalInam += record.inam;

    const row = document.createElement("tr");
    const dateCell = document.createElement("td");
    dateCell.textContent = record.date.split("-").reverse().join("/");
    row.appendChild(dateCell);

    const productionCell = document.createElement("td");
    productionCell.textContent = record.production;
    row.appendChild(productionCell);

    const inamCell = document.createElement("td");
    inamCell.textContent = record.inam;
    inamCell.className = "inam-value";
    row.appendChild(inamCell);

    const actionsCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "action-btn edit";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => editEntry(record.id));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "action-btn delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteEntry(record.id));

    actionsCell.append(editButton, deleteButton);
    row.appendChild(actionsCell);
    body.appendChild(row);
  });

  document.getElementById("totalProduction").textContent = totalProduction;
  document.getElementById("totalInam").textContent = totalInam;
  document.getElementById("totalDays").textContent = `${monthlyRecords.length} days`;
  document.getElementById("summaryProduction").textContent = totalProduction;
  document.getElementById("summaryInam").textContent = `₹${totalInam}`;
  document.getElementById("totalDaysLabel").textContent = `${monthlyRecords.length} working days`;
  checkExisting();
}

function editEntry(id) {
  const record = records.find(item => item.id === id);
  if (!record) return;

  document.getElementById("date").value = record.date;
  document.getElementById("production").value = record.production;
  previewInam();

  editingId = id;
  checkExisting();
  document.getElementById("saveButton").textContent = "UPDATE PRODUCTION";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteEntry(id) {
  const removed = records.find(record => record.id === id);
  if (!removed) return;
  records = records.filter(record => record.id !== id);
  persistRecords();
  if (editingId === id) resetEntryForm();
  renderTable();
  toast("Record deleted", "Undo", () => {
    records.push(removed);
    persistRecords();
    renderTable();
  });
}

function initialize() {
  const now = new Date();
  const monthValue = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  document.getElementById("month").value = monthValue;
  document.getElementById("date").value = localDateString();

  document.getElementById("employeeName").value = localStorage.getItem(PROFILE_NAME_KEY) || "";
  document.getElementById("machineNo").value = localStorage.getItem(PROFILE_MACHINE_KEY) || "";

  const name = document.getElementById("employeeName").value.trim();
  renderAvatar();

  document.getElementById("production").addEventListener("input", previewInam);
  document.getElementById("saveButton").addEventListener("click", saveEntry);
  document.getElementById("employeeName").addEventListener("input", saveProfile);
  document.getElementById("machineNo").addEventListener("input", saveProfile);
  document.getElementById("month").addEventListener("change", renderTable);

  renderTable();
}

// ---------- Toast, sheets, employees ----------
let toastTimer;
function toast(message, actionLabel, action) {
  const box = $("toast"), btn = box.querySelector("button");
  box.querySelector("span").textContent = message;
  btn.textContent = actionLabel || "";
  btn.onclick = () => { box.hidden = true; if (action) action(); };
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, actionLabel ? 6000 : 3500);
}

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  kids.forEach(kid => node.append(kid));
  return node;
}
function openSheet(title, ...nodes) {
  $("sheet").querySelector("h3").textContent = title;
  $("sheet").querySelector(".sheet-body").replaceChildren(...nodes);
  $("sheet").hidden = false;
}
function closeSheet() { $("sheet").hidden = true; }

function loadEmployees() {
  try {
    const list = JSON.parse(localStorage.getItem(EMP_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
function saveEmployees(list) { localStorage.setItem(EMP_KEY, JSON.stringify(list)); }
function addEmployee(name, machine) {
  if (!name || !machine) return false;
  const list = loadEmployees();
  if (list.some(e => norm(e.name) === norm(name) && norm(e.machine) === norm(machine))) return false;
  list.push({ name, machine });
  saveEmployees(list);
  return true;
}
function setProfile(name, machine) {
  $("employeeName").value = name;
  $("machineNo").value = machine;
  saveProfile();
  resetEntryForm();
}
function currentRecords() {
  const month = $("month").value, name = $("employeeName").value, machine = $("machineNo").value;
  return records.filter(r => month && r.date.startsWith(month) && norm(r.name) === norm(name) && norm(r.machine) === norm(machine));
}
function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = el("a", { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csvCell = v => `"${String(v).replace(/"/g, '""')}"`;

function closeMonth() { $("monthlyCard").classList.remove("open"); }

// ---------- Employee photo (stored per employee on this device) ----------
const photoKey = () => "photo:" + norm($("employeeName").value) + "|" + norm($("machineNo").value);
function getPhoto() { try { return localStorage.getItem(photoKey()); } catch { return null; } }
function renderAvatar() {
  const av = $("avatar"), name = $("employeeName").value.trim(), photo = name ? getPhoto() : null;
  av.classList.toggle("has-photo", !!photo);
  if (photo) av.replaceChildren(el("img", { src: photo, alt: name }));
  else av.textContent = name ? name.charAt(0).toUpperCase() : "E";
}
function choosePhoto() {
  if (!$("employeeName").value.trim() || !$("machineNo").value.trim()) return toast("Enter employee name and machine number first.");
  $("photoFile").click();
}
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const size = 240, side = Math.min(img.width, img.height), canvas = el("canvas", { width: size, height: size });
        canvas.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function allPhotos() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key.startsWith("photo:")) out[key] = localStorage.getItem(key);
    }
  } catch {}
  return out;
}

const actions = {
  viewMonth() {
    $("monthlyInfo").textContent = `${$("employeeName").value.trim() || "Employee"} · ${$("month").value}`;
    renderTable();
    $("monthlyCard").classList.add("open");
    $("monthlyCard").scrollTop = 0;
  },
  exportCsv() {
    const rows = currentRecords().sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length) return toast("No records to export for this month.");
    const lines = ["Date,Employee,Machine,Production,Inam", ...rows.map(r =>
      [r.date, r.name, r.machine, r.production, r.inam].map(csvCell).join(","))];
    download(`production-${$("month").value}.csv`, lines.join("\n"), "text/csv");
    toast("CSV exported");
  },
  backup() {
    const data = { app: "production-tracker", exported: new Date().toISOString(), records, employees: loadEmployees(), photos: allPhotos() };
    download(`production-backup-${localDateString()}.json`, JSON.stringify(data, null, 2), "application/json");
    toast("Backup saved");
  },
  restore() { $("restoreFile").click(); },
  clearMonth() {
    const rows = currentRecords();
    if (!rows.length) return toast("Nothing to clear for this month.");
    const confirmBtn = el("button", { className: "btn danger", type: "button", textContent: "Clear records" });
    confirmBtn.onclick = () => {
      const ids = new Set(rows.map(r => r.id));
      records = records.filter(r => !ids.has(r.id));
      persistRecords();
      renderTable();
      closeSheet();
      toast(`${rows.length} records cleared`, "Undo", () => { records.push(...rows); persistRecords(); renderTable(); });
    };
    openSheet("Clear this month", el("p", { textContent: `Delete ${rows.length} records for ${$("employeeName").value} in ${$("month").value}? You can undo right after.` }), confirmBtn);
  },
  switchEmp() {
    const list = loadEmployees();
    const addBtn = el("button", { className: "btn", type: "button", textContent: "+ Add new employee" });
    addBtn.onclick = () => actions.addEmp();
    if (!list.length) return openSheet("Switch employee", el("p", { textContent: "No saved employees yet. Add one, or save a record to remember the current employee." }), addBtn);
    const rows = list.map(emp => {
      const pick = el("button", { className: "pick", type: "button" }, emp.name, el("small", { textContent: "Machine " + emp.machine }));
      pick.onclick = () => { setProfile(emp.name, emp.machine); closeSheet(); toast("Switched to " + emp.name); };
      const x = el("button", { className: "x", type: "button", textContent: "✕", ariaLabel: "Remove " + emp.name });
      x.onclick = () => { saveEmployees(loadEmployees().filter(e => !(norm(e.name) === norm(emp.name) && norm(e.machine) === norm(emp.machine)))); actions.switchEmp(); };
      return el("div", { className: "emp-row" }, pick, x);
    });
    openSheet("Switch employee", el("p", { textContent: "Removing an employee from this list keeps their records." }), ...rows, addBtn);
  },
  addEmp() {
    const name = el("input", { placeholder: "Employee name" });
    const machine = el("input", { placeholder: "Machine number" });
    const add = el("button", { className: "btn", type: "button", textContent: "Add and switch" });
    add.onclick = () => {
      if (!name.value.trim() || !machine.value.trim()) return toast("Enter name and machine number.");
      addEmployee(name.value.trim(), machine.value.trim());
      setProfile(name.value.trim(), machine.value.trim());
      closeSheet();
      toast("Employee added");
    };
    openSheet("Add new employee", name, machine, add);
    name.focus();
  },
  backupRestore() {
    const back = el("button", { className: "btn", type: "button", textContent: "Backup all data" });
    back.onclick = () => { closeSheet(); actions.backup(); };
    const rest = el("button", { className: "btn", type: "button", textContent: "Restore from backup file" });
    rest.onclick = () => { closeSheet(); actions.restore(); };
    openSheet("Backup & restore", el("p", { textContent: "Backup saves all records and photos to a file. Restore adds records from a backup file without creating duplicates." }), back, rest);
  },
  photoMenu() {
    const add = el("button", { className: "btn", type: "button", textContent: "Choose photo" });
    add.onclick = () => { closeSheet(); choosePhoto(); };
    const rem = el("button", { className: "btn danger", type: "button", textContent: "Remove photo" });
    rem.onclick = () => { closeSheet(); actions.removePhoto(); };
    openSheet("Employee photo", add, rem);
  },
  photo() { choosePhoto(); },
  removePhoto() {
    try { localStorage.removeItem(photoKey()); } catch {}
    renderAvatar();
    toast("Photo removed");
  },
  resetProfile() { setProfile("", ""); toast("Employee cleared"); }
};

function initMenu() {
  const menu = $("menu"), btn = $("menuBtn");
  const setMenu = open => { menu.hidden = !open; btn.setAttribute("aria-expanded", open); };
  btn.addEventListener("click", e => { e.stopPropagation(); setMenu(menu.hidden); });
  document.addEventListener("click", e => { if (!menu.contains(e.target)) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { setMenu(false); closeSheet(); closeMonth(); } });
  menu.addEventListener("click", e => {
    const act = e.target.closest("[data-act]");
    if (act) { setMenu(false); actions[act.dataset.act](); }
  });
  const shiftDate = n => {
    const d = new Date(($("date").value || localDateString()) + "T00:00:00");
    d.setDate(d.getDate() + n);
    $("date").value = localDateString(d);
    $("date").dispatchEvent(new Event("change"));
  };
  $("datePrev").addEventListener("click", () => shiftDate(-1));
  $("dateNext").addEventListener("click", () => shiftDate(1));
  $("date").addEventListener("change", () => {
    if ($("date").value) $("month").value = $("date").value.slice(0, 7);
    renderTable();
  });
  $("production").addEventListener("focus", e => e.target.select());
  $("sheetClose").addEventListener("click", closeSheet);
  $("monthlyClose").addEventListener("click", closeMonth);
  $("monthlyClear").addEventListener("click", () => actions.clearMonth());
  $("monthExport").addEventListener("click", () => actions.exportCsv());
  $("monthBackup").addEventListener("click", () => actions.backupRestore());
  $("avatar").addEventListener("click", choosePhoto);
  $("avatar").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choosePhoto(); } });
  $("photoFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      localStorage.setItem(photoKey(), await resizePhoto(file));
      renderAvatar();
      toast("Photo saved");
    } catch { toast("Could not save that photo."); }
  });
  $("sheet").addEventListener("click", e => { if (e.target === $("sheet")) closeSheet(); });
  $("production").addEventListener("keydown", e => { if (e.key === "Enter") saveEntry(); });
  $("restoreFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.records)) throw new Error("bad file");
      const have = new Set(records.map(r => r.id));
      const fresh = data.records.filter(r => r && r.id && r.date && !have.has(r.id));
      records.push(...fresh);
      persistRecords();
      (data.employees || []).forEach(emp => addEmployee(emp.name, emp.machine));
      Object.entries(data.photos || {}).forEach(([key, value]) => {
        if (key.startsWith("photo:") && String(value).startsWith("data:image/")) { try { localStorage.setItem(key, value); } catch {} }
      });
      renderAvatar();
      renderTable();
      toast(`Restored ${fresh.length} new records`);
    } catch { toast("That file is not a valid backup."); }
  });
  loadEmployees().length || addEmployee($("employeeName").value.trim(), $("machineNo").value.trim());
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

initialize();
initMenu();
