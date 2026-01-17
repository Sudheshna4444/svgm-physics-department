const DATA_URL = "data.json";
const ADMIN_PASSWORD = "change-me";
const STORAGE_KEY = "physicsDeptLocalData";

const sections = [
  "materials",
  "syllabus",
  "attendance",
  "circulars",
  "events",
  "achievements",
];

const state = {
  baseData: null,
  localData: loadLocalData(),
  unlocked: sessionStorage.getItem("adminUnlocked") === "true",
};

const loginModal = document.getElementById("loginModal");
const adminPanel = document.getElementById("adminPanel");
const statsEl = document.getElementById("stats");

function loadLocalData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (error) {
    return {};
  }
}

function saveLocalData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function mergeData(base, extra) {
  const merged = {};
  sections.forEach((section) => {
    const baseItems = Array.isArray(base?.[section]) ? base[section] : [];
    const extraItems = Array.isArray(extra?.[section]) ? extra[section] : [];
    merged[section] = [...extraItems, ...baseItems];
  });
  return merged;
}

function renderCards(data) {
  sections.forEach((section) => {
    const container = document.querySelector(`[data-section="${section}"]`);
    if (!container) return;
    container.innerHTML = "";

    const items = data[section] || [];
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = "No updates yet. Check back soon.";
      container.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "card";

      const title = document.createElement("h3");
      title.textContent = item.title;

      const description = document.createElement("p");
      description.textContent = item.description;

      const meta = document.createElement("div");
      meta.className = "card-meta";

      const date = document.createElement("strong");
      date.textContent = item.date || "";

      const tag = document.createElement("span");
      tag.textContent = item.tag || "Update";

      meta.appendChild(date);
      meta.appendChild(tag);

      card.appendChild(title);
      card.appendChild(description);
      card.appendChild(meta);

      if (item.link) {
        const link = document.createElement("a");
        link.href = item.link;
        link.textContent = "Download";
        link.setAttribute("download", item.fileName || "");
        link.setAttribute("target", "_blank");
        link.rel = "noopener";
        card.appendChild(link);
      }

      container.appendChild(card);
    });
  });
}

function renderStats(data) {
  statsEl.innerHTML = "";
  sections.forEach((section) => {
    const stat = document.createElement("div");
    stat.className = "stat";
    stat.innerHTML = `<span>${section.toUpperCase()}</span><strong>${
      data[section]?.length || 0
    }</strong>`;
    statsEl.appendChild(stat);
  });
}

function openLogin() {
  loginModal.classList.add("active");
  loginModal.setAttribute("aria-hidden", "false");
}

function closeLogin() {
  loginModal.classList.remove("active");
  loginModal.setAttribute("aria-hidden", "true");
}

function openAdmin() {
  if (!state.unlocked) {
    openLogin();
    return;
  }
  adminPanel.classList.add("active");
  adminPanel.setAttribute("aria-hidden", "false");
}

function closeAdmin() {
  adminPanel.classList.remove("active");
  adminPanel.setAttribute("aria-hidden", "true");
}

function handleLogin(event) {
  event.preventDefault();
  const password = event.target.password.value;
  if (password === ADMIN_PASSWORD) {
    state.unlocked = true;
    sessionStorage.setItem("adminUnlocked", "true");
    closeLogin();
    openAdmin();
    event.target.reset();
  } else {
    event.target.password.value = "";
    event.target.password.placeholder = "Incorrect password";
  }
}

function addEntry(event) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  const section = formData.get("section");
  const file = formData.get("file");

  const entry = {
    title: formData.get("title"),
    description: formData.get("description"),
    date: formData.get("date"),
    tag: formData.get("tag") || "Update",
    link: formData.get("link") || "",
    fileName: "",
  };

  const finalize = () => {
    if (!state.localData[section]) {
      state.localData[section] = [];
    }

    state.localData[section].unshift(entry);
    saveLocalData(state.localData);
    const merged = mergeData(state.baseData, state.localData);
    renderCards(merged);
    renderStats(merged);
    form.reset();
  };

  if (file && file.size) {
    const reader = new FileReader();
    reader.onload = () => {
      entry.link = reader.result;
      entry.fileName = file.name;
      finalize();
    };
    reader.readAsDataURL(file);
    return;
  }

  finalize();
}

function exportData() {
  const merged = mergeData(state.baseData, state.localData);
  const blob = new Blob([JSON.stringify(merged, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "data.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function resetLocal() {
  localStorage.removeItem(STORAGE_KEY);
  state.localData = {};
  const merged = mergeData(state.baseData, state.localData);
  renderCards(merged);
  renderStats(merged);
}

async function init() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    state.baseData = await response.json();
  } catch (error) {
    state.baseData = {};
  }

  const merged = mergeData(state.baseData, state.localData);
  renderCards(merged);
  renderStats(merged);

  document.getElementById("loginButton").addEventListener("click", openLogin);
  document.getElementById("openAdmin").addEventListener("click", openAdmin);
  document.getElementById("closeAdmin").addEventListener("click", closeAdmin);
  document.getElementById("closeLogin").addEventListener("click", closeLogin);
  document.getElementById("loginForm").addEventListener("submit", handleLogin);
  document.getElementById("entryForm").addEventListener("submit", addEntry);
  document.getElementById("exportData").addEventListener("click", exportData);
  document.getElementById("resetData").addEventListener("click", resetLocal);
}

init();
