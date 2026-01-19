// app.js — Late Slip demo system (no backend). Stores data in browser localStorage.
const STORAGE_KEY = "lateSlipRecords_v1";

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function addRecord(record) {
  const records = loadRecords();
  records.unshift(record); // newest first
  saveRecords(records);
  return records;
}

function deleteRecord(id) {
  const records = loadRecords().filter(r => r.id !== id);
  saveRecords(records);
  return records;
}

function clearAll() {
  saveRecords([]);
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}

function fmtTime(hhmm) {
  return hhmm;
}

function sendEmailDemo({ parentEmail, studentName, dateIso, arrivalTime, reason }) {
  // Demo only: shows what would be emailed.
  const subject = `Late Slip: ${studentName} (${fmtDate(dateIso)})`;
  const body =
`Hello,

This is an automated late-slip notification.

Student: ${studentName}
Date: ${fmtDate(dateIso)}
Arrival time: ${arrivalTime}
Reason: ${reason}

If you have questions, please contact the school office.

— Secondary School Attendance Team`;

  return { subject, body, to: parentEmail };
}

// ---- Teacher/Admin page wiring ----
function initTeacherPage() {
  const form = document.querySelector("#lateSlipForm");
  const toast = document.querySelector("#toast");
  const previewBox = document.querySelector("#emailPreview");
  const previewTo = document.querySelector("#previewTo");
  const previewSubject = document.querySelector("#previewSubject");
  const previewBody = document.querySelector("#previewBody");

  const tableBody = document.querySelector("#recordsTableBody");
  const emptyState = document.querySelector("#emptyState");
  const searchInput = document.querySelector("#searchInput");

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function render(records) {
    tableBody.innerHTML = "";
    const filtered = filter(records, searchInput.value);

    emptyState.style.display = filtered.length ? "none" : "block";

    for (const r of filtered) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${fmtDate(r.dateIso)}</td>
        <td>${r.studentName}</td>
        <td>${r.arrivalTime}</td>
        <td>${r.reason}</td>
        <td>${r.parentEmail}</td>
        <td><button class="small danger" data-del="${r.id}">Delete</button></td>
      `;
      tableBody.appendChild(tr);
    }

    tableBody.querySelectorAll("button[data-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del");
        const next = deleteRecord(id);
        render(next);
        showToast("Record deleted.");
      });
    });
  }

  function filter(records, q) {
    const query = (q || "").trim().toLowerCase();
    if (!query) return records;
    return records.filter(r =>
      r.studentName.toLowerCase().includes(query) ||
      r.parentEmail.toLowerCase().includes(query) ||
      r.reason.toLowerCase().includes(query) ||
      fmtDate(r.dateIso).toLowerCase().includes(query)
    );
  }

  // Initial render
  render(loadRecords());

  searchInput.addEventListener("input", () => render(loadRecords()));

  document.querySelector("#clearAllBtn").addEventListener("click", () => {
    if (confirm("Clear all late slip records?")) {
      clearAll();
      render(loadRecords());
      showToast("All records cleared.");
    }
  });

  document.querySelector("#exportBtn").addEventListener("click", () => {
    const records = loadRecords();
    const csv = [
      ["Date", "Student", "ArrivalTime", "Reason", "ParentEmail"].join(","),
      ...records.map(r => [fmtDate(r.dateIso), r.studentName, r.arrivalTime, r.reason, r.parentEmail]
        .map(v => `"${String(v).replace(/"/g,'""')}"`).join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "late_slips.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const studentName = form.studentName.value.trim();
    const parentEmail = form.parentEmail.value.trim();
    const dateIso = form.date.value;
    const arrivalTime = form.arrivalTime.value;
    const reason = form.reason.value.trim();

    if (!studentName || !parentEmail || !dateIso || !arrivalTime || !reason) {
      showToast("Please fill in all fields.");
      return;
    }

    const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    const record = { id, studentName, parentEmail, dateIso, arrivalTime, reason, createdAt: new Date().toISOString() };

    const next = addRecord(record);
    render(next);

    // "Email" demo preview
    const email = sendEmailDemo(record);
    previewTo.textContent = email.to;
    previewSubject.textContent = email.subject;
    previewBody.textContent = email.body;
    previewBox.style.display = "block";

    showToast("Late slip saved. Email notification generated.");
    form.reset();
    form.date.valueAsDate = new Date();
  });

  // default date today
  form.date.valueAsDate = new Date();
}

// ---- Parent dashboard wiring ----
function initParentDashboard() {
  const parentForm = document.querySelector("#parentLookupForm");
  const parentEmailInput = document.querySelector("#parentEmailLookup");
  const tableBody = document.querySelector("#parentTableBody");
  const emptyState = document.querySelector("#parentEmptyState");
  const summary = document.querySelector("#parentSummary");

  function render(email) {
    const records = loadRecords().filter(r => r.parentEmail.toLowerCase() === email.toLowerCase());
    tableBody.innerHTML = "";
    emptyState.style.display = records.length ? "none" : "block";
    summary.textContent = records.length
      ? `Showing ${records.length} late slip(s) for ${email}`
      : `No late slips found for ${email}`;

    for (const r of records) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${fmtDate(r.dateIso)}</td>
        <td>${r.studentName}</td>
        <td>${fmtTime(r.arrivalTime)}</td>
        <td>${r.reason}</td>
      `;
      tableBody.appendChild(tr);
    }
  }

  parentForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = parentEmailInput.value.trim();
    if (!email) return;
    render(email);
  });

  // Optional: pre-fill from query string like dashboard.html?email=parent@example.com
  const params = new URLSearchParams(window.location.search);
  const qEmail = params.get("email");
  if (qEmail) {
    parentEmailInput.value = qEmail;
    render(qEmail);
  }
}

// Page detection
document.addEventListener("DOMContentLoaded", () => {
  if (document.querySelector("#lateSlipForm")) initTeacherPage();
  if (document.querySelector("#parentLookupForm")) initParentDashboard();
});
