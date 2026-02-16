const tokenKey = "hardrock_token";
let currentUser = null;
let currentReservations = [];

const authCard = document.getElementById("auth-card");
const appSection = document.getElementById("app");
const authMessage = document.getElementById("auth-message");
const reservationMessage = document.getElementById("reservation-message");
const alertBanner = document.getElementById("alert-banner");
const welcome = document.getElementById("welcome");

const loginForm = document.getElementById("login-form");
const bootstrapForm = document.getElementById("bootstrap-form");
const reservationForm = document.getElementById("reservation-form");
const userForm = document.getElementById("user-form");

const usersCard = document.getElementById("users-card");
const reservationCard = document.getElementById("reservation-card");
const usersList = document.getElementById("users-list");
const cancelEditBtn = document.getElementById("cancel-edit");

const viewFilter = document.getElementById("view-filter");
const referenceDate = document.getElementById("reference-date");
referenceDate.valueAsDate = new Date();

function getToken() {
  return localStorage.getItem(tokenKey);
}

function setToken(token) {
  localStorage.setItem(tokenKey, token);
}

function clearToken() {
  localStorage.removeItem(tokenKey);
}

async function api(path, options = {}) {
  const headers = options.headers || {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Error inesperado" }));
    throw new Error(error.detail || "Error de API");
  }
  return response.status === 204 ? null : response.json();
}

function hasPermission(permission) {
  return currentUser?.permissions?.includes(permission);
}

function updateUIForPermissions() {
  usersCard.classList.toggle("hidden", !hasPermission("manage_users"));
  reservationCard.classList.toggle("hidden", !(hasPermission("create") || hasPermission("edit")));
}

function showAlertIfNeeded() {
  const hasLargeParty = currentReservations.some((reservation) => reservation.party_size > 15);
  alertBanner.classList.toggle("hidden", !hasLargeParty);
}

function renderReservations() {
  const body = document.getElementById("reservations-body");
  body.innerHTML = "";
  currentReservations.forEach((reservation) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${reservation.date}</td>
      <td>${reservation.time || "-"}</td>
      <td>${reservation.name}</td>
      <td>${reservation.party_size}</td>
      <td>${reservation.contact || "-"}</td>
      <td>${reservation.observations || "-"}</td>
      <td>${reservation.created_by}</td>
      <td>${hasPermission("edit") ? `<button data-id="${reservation.id}" class="edit-btn">Editar</button>` : "-"}</td>
    `;
    body.appendChild(tr);
  });

  document.querySelectorAll(".edit-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const reservation = currentReservations.find((row) => row.id === Number(button.dataset.id));
      reservationForm.id.value = reservation.id;
      reservationForm.name.value = reservation.name;
      reservationForm.date.value = reservation.date;
      reservationForm.party_size.value = reservation.party_size;
      reservationForm.time.value = reservation.time || "";
      reservationForm.contact.value = reservation.contact || "";
      reservationForm.observations.value = reservation.observations || "";
      cancelEditBtn.classList.remove("hidden");
      reservationMessage.textContent = `Editando reserva #${reservation.id}`;
    });
  });

  showAlertIfNeeded();
}

async function loadReservations() {
  try {
    const params = new URLSearchParams({
      view: viewFilter.value,
      reference_date: referenceDate.value,
    });
    currentReservations = await api(`/api/reservations?${params.toString()}`);
    renderReservations();
  } catch (error) {
    reservationMessage.textContent = error.message;
  }
}

async function loadUsers() {
  if (!hasPermission("manage_users")) return;
  usersList.innerHTML = "";
  const users = await api("/api/users");
  users.forEach((user) => {
    const li = document.createElement("li");
    li.textContent = `${user.username} → ${user.permissions.join(", ")}`;
    usersList.appendChild(li);
  });
}

async function refreshSession() {
  const token = getToken();
  if (!token) return;

  try {
    currentUser = await api("/api/me");
    welcome.textContent = `Usuario: ${currentUser.username} | Permisos: ${currentUser.permissions.join(", ")}`;
    authCard.classList.add("hidden");
    appSection.classList.remove("hidden");
    updateUIForPermissions();
    await loadReservations();
    await loadUsers();
  } catch {
    clearToken();
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authMessage.textContent = "";

  const formData = new FormData(loginForm);
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      body: new URLSearchParams(formData),
    });

    const json = await response.json();
    if (!response.ok) throw new Error(json.detail || "No se pudo iniciar sesión");

    setToken(json.access_token);
    loginForm.reset();
    await refreshSession();
  } catch (error) {
    authMessage.textContent = error.message;
  }
});

bootstrapForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(bootstrapForm);
  try {
    const response = await fetch("/api/bootstrap-admin", { method: "POST", body: formData });
    const json = await response.json();
    if (!response.ok) throw new Error(json.detail || "No se pudo crear admin");
    authMessage.textContent = `${json.message}. Ahora puedes iniciar sesión.`;
    bootstrapForm.reset();
  } catch (error) {
    authMessage.textContent = error.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  clearToken();
  currentUser = null;
  appSection.classList.add("hidden");
  authCard.classList.remove("hidden");
});

document.getElementById("refresh-reservations").addEventListener("click", loadReservations);

reservationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  reservationMessage.textContent = "";

  const payload = {
    name: reservationForm.name.value,
    date: reservationForm.date.value,
    party_size: Number(reservationForm.party_size.value),
    time: reservationForm.time.value || null,
    contact: reservationForm.contact.value || null,
    observations: reservationForm.observations.value || null,
  };

  try {
    const id = reservationForm.id.value;
    if (id) {
      await api(`/api/reservations/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      reservationMessage.textContent = "Reserva actualizada";
    } else {
      await api("/api/reservations", { method: "POST", body: JSON.stringify(payload) });
      reservationMessage.textContent = "Reserva creada";
    }
    reservationForm.reset();
    reservationForm.id.value = "";
    referenceDate.valueAsDate = new Date();
    cancelEditBtn.classList.add("hidden");
    await loadReservations();
  } catch (error) {
    reservationMessage.textContent = error.message;
  }
});

cancelEditBtn.addEventListener("click", () => {
  reservationForm.reset();
  reservationForm.id.value = "";
  cancelEditBtn.classList.add("hidden");
  reservationMessage.textContent = "";
});

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const permissions = Array.from(userForm.querySelectorAll('input[name="permissions"]:checked')).map((el) => el.value);
  const payload = {
    username: userForm.username.value,
    password: userForm.password.value,
    permissions,
  };

  try {
    await api("/api/users", { method: "POST", body: JSON.stringify(payload) });
    userForm.reset();
    userForm.querySelector('input[value="view"]').checked = true;
    await loadUsers();
  } catch (error) {
    alert(error.message);
  }
});

refreshSession();
