const api = "/api/v1";
let token = "";
let adminUser = null;
localStorage.removeItem("blog_admin_token");
localStorage.removeItem("blog_admin_user");

const el = (id) => document.getElementById(id);

function toast(message) {
  const box = el("toast");
  box.textContent = message;
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 2800);
}

async function request(path, options = {}) {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Request failed");
  return data;
}

function metric(label, value) {
  return `<article class="metric"><span>${label}</span><strong>${value}</strong></article>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderUsers(users) {
  el("userRows").innerHTML = users
    .map((user) => {
      const isCurrentAdmin = adminUser && adminUser.id === user.id;
      return `
        <tr data-user-id="${user.id}">
          <td>${user.id}</td>
          <td><input class="user-username" value="${escapeHtml(user.username)}" /></td>
          <td>
            <select class="user-role">
              <option value="admin" ${user.role === "admin" ? "selected" : ""}>admin</option>
              <option value="author" ${user.role === "author" ? "selected" : ""}>author</option>
              <option value="reader" ${user.role === "reader" ? "selected" : ""}>reader</option>
            </select>
          </td>
          <td><input class="user-password" type="password" placeholder="Leave empty" /></td>
          <td class="row-actions">
            <button type="button" data-action="save-user">Save</button>
            <button class="danger" type="button" data-action="delete-user" ${isCurrentAdmin ? "disabled" : ""}>Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function refresh() {
  if (!token) {
    toast("Login with admin password first");
    return;
  }
  const [health, metrics, logs, users] = await Promise.all([
    request("/monitoring/health"),
    request("/monitoring/metrics"),
    request("/monitoring/logs"),
    request("/admin/users?limit=100"),
  ]);
  el("healthCards").innerHTML = [
    metric("Health", health.status),
    metric("Requests", metrics.total_requests),
    metric("Error rate", `${Math.round(metrics.error_rate * 100)}%`),
    metric("Cache", `${metrics.cache.backend} - ${metrics.cache.hits} hits`),
  ].join("");
  renderUsers(users);
  el("routeRows").innerHTML = metrics.routes
    .map((route) => `<tr><td>${route.route}</td><td>${route.request_count}</td><td>${route.average_response_ms}</td></tr>`)
    .join("");
  el("errorLog").textContent = JSON.stringify(metrics.recent_errors, null, 2);
  el("recentLog").textContent = JSON.stringify(logs.logs, null, 2);
}

el("dashboardLogin").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        username: el("dashboardUsername").value,
        password: el("dashboardPassword").value,
      }),
    });
    token = data.access_token;
    adminUser = data.user;
    el("dashboardPassword").value = "";
    await refresh();
    toast("Dashboard connected");
  } catch (error) {
    toast(error.message);
  }
});

el("userRows").addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const row = button.closest("tr");
  const userId = row.dataset.userId;
  const action = button.dataset.action;

  try {
    if (action === "save-user") {
      const payload = {
        username: row.querySelector(".user-username").value,
        role: row.querySelector(".user-role").value,
      };
      const password = row.querySelector(".user-password").value;
      if (password) payload.password = password;

      await request(`/admin/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      await refresh();
      toast("User updated");
    }

    if (action === "delete-user") {
      if (!confirm("Delete this user?")) return;
      await request(`/admin/users/${userId}`, { method: "DELETE" });
      await refresh();
      toast("User deleted");
    }
  } catch (error) {
    toast(error.message);
  }
});
