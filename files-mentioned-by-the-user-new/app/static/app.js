const api = "/api/v1";
const state = {
  mode: "login",
  token: localStorage.getItem("blog_token") || "",
  user: JSON.parse(localStorage.getItem("blog_user") || "null"),
  postsById: {},
};

const el = (id) => document.getElementById(id);

function toast(message) {
  const box = el("toast");
  box.textContent = message;
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 2800);
}

function headers() {
  return {
    "Content-Type": "application/json",
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${api}${path}`, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail;
    throw new Error(detail || "Request failed");
  }
  return data;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem("blog_token", token);
  localStorage.setItem("blog_user", JSON.stringify(user));
  renderSession();
}

function clearSession() {
  state.token = "";
  state.user = null;
  localStorage.removeItem("blog_token");
  localStorage.removeItem("blog_user");
  renderSession();
}

function renderSession() {
  el("sessionLabel").textContent = state.user ? `${state.user.username} - ${state.user.role}` : "Signed out";
}

function setMode(mode) {
  state.mode = mode;
  el("loginTab").classList.toggle("active", mode === "login");
  el("registerTab").classList.toggle("active", mode === "register");
  el("role").style.display = mode === "register" ? "block" : "none";
  el("authButton").textContent = mode === "login" ? "Login" : "Register";
}

function canEditPost(post) {
  return state.user && (state.user.role === "admin" || state.user.id === post.owner_id);
}

function commentMarkup(comment) {
  const children = comment.children.map(commentMarkup).join("");
  const canEdit = state.user && (state.user.role === "admin" || state.user.id === comment.author_id);
  return `
    <article class="comment" data-comment-id="${comment.id}">
      <div>${escapeHtml(comment.content)}</div>
      <div class="meta">Comment #${comment.id} by user ${comment.author_id}</div>
      <div class="comment-actions">
        <button type="button" data-action="reply" data-comment="${comment.id}">Reply</button>
        ${canEdit ? `<button type="button" data-action="edit-comment" data-comment="${comment.id}">Edit</button>` : ""}
        ${canEdit ? `<button class="danger" type="button" data-action="delete-comment" data-comment="${comment.id}">Delete</button>` : ""}
      </div>
      ${children}
    </article>
  `;
}

function postMarkup(post, comments) {
  const authorName = post.author_username || (state.user && state.user.id === post.owner_id ? state.user.username : `user-${post.owner_id}`);
  const controls = canEditPost(post)
    ? `<button type="button" data-action="edit-post" data-post="${post.id}">Edit</button>
       <button class="danger" type="button" data-action="delete-post" data-post="${post.id}">Delete</button>`
    : "";
  return `
    <article class="post" data-post-id="${post.id}">
      <header>
        <div>
          <h2>${escapeHtml(post.title)}</h2>
          <div class="meta">Post #${post.id} - Author ${escapeHtml(authorName)}</div>
        </div>
        <div class="actions">${controls}</div>
      </header>
      <p>${escapeHtml(post.content)}</p>
      <form class="comment-box" data-action="comment-form" data-post="${post.id}">
        <textarea placeholder="Add a comment" rows="2" required></textarea>
        <button type="submit">Comment</button>
      </form>
      <div class="comments">${comments.map(commentMarkup).join("") || "<div class='meta'>No comments yet</div>"}</div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadPosts() {
  if (!state.token) {
    el("posts").innerHTML = "<div class='panel'>Login to view posts.</div>";
    return;
  }
  const search = encodeURIComponent(el("search").value.trim());
  const posts = await request(`/posts?limit=20${search ? `&search=${search}` : ""}`);
  state.postsById = Object.fromEntries(posts.map((post) => [String(post.id), post]));
  const commentsByPost = {};
  for (const post of posts) {
    commentsByPost[post.id] = await request(`/posts/${post.id}/comments?limit=20`);
  }
  el("posts").innerHTML = posts.map((post) => postMarkup(post, commentsByPost[post.id])).join("") || "<div class='panel'>No posts found.</div>";
}

async function handleAuth(event) {
  event.preventDefault();
  const payload = {
    username: el("username").value,
    password: el("password").value,
  };
  try {
    if (state.mode === "register") {
      payload.role = el("role").value;
      await request("/auth/register", { method: "POST", body: JSON.stringify(payload) });
      toast("Registration complete");
      setMode("login");
    } else {
      const data = await request("/auth/login", { method: "POST", body: JSON.stringify(payload) });
      saveSession(data.access_token, data.user);
      await loadPosts();
      toast("Logged in");
    }
  } catch (error) {
    toast(error.message);
  }
}

async function savePost(event) {
  event.preventDefault();
  const postId = el("postId").value;
  const payload = { title: el("postTitle").value, content: el("postContent").value };
  try {
    await request(postId ? `/posts/${postId}` : "/posts", {
      method: postId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    clearPostEditor();
    await loadPosts();
    toast("Post saved");
  } catch (error) {
    toast(error.message);
  }
}

function clearPostEditor() {
  el("postId").value = "";
  el("postTitle").value = "";
  el("postContent").value = "";
}

async function handlePostClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const action = button.dataset.action;
  const postId = button.dataset.post;
  const commentId = button.dataset.comment;
  try {
    if (action === "edit-post") {
      const post = state.postsById[String(postId)] || await request(`/posts/${postId}`);
      el("postId").value = post.id;
      el("postTitle").value = post.title;
      el("postContent").value = post.content;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (action === "delete-post") {
      await request(`/posts/${postId}`, { method: "DELETE" });
      await loadPosts();
      toast("Post deleted");
    }
    if (action === "reply") {
      const content = prompt("Reply");
      if (content) {
        const parent = button.closest("[data-post-id]");
        await request(`/posts/${parent.dataset.postId}/comments`, {
          method: "POST",
          body: JSON.stringify({ content, parent_id: Number(commentId) }),
        });
        await loadPosts();
      }
    }
    if (action === "edit-comment") {
      const content = prompt("Edit comment");
      if (content) {
        await request(`/comments/${commentId}`, { method: "PUT", body: JSON.stringify({ content }) });
        await loadPosts();
      }
    }
    if (action === "delete-comment") {
      await request(`/comments/${commentId}`, { method: "DELETE" });
      await loadPosts();
      toast("Comment deleted");
    }
  } catch (error) {
    toast(error.message);
  }
}

async function handleCommentSubmit(event) {
  const form = event.target.closest("[data-action='comment-form']");
  if (!form) return;
  event.preventDefault();
  const textarea = form.querySelector("textarea");
  try {
    await request(`/posts/${form.dataset.post}/comments`, {
      method: "POST",
      body: JSON.stringify({ content: textarea.value }),
    });
    textarea.value = "";
    await loadPosts();
    toast("Comment added");
  } catch (error) {
    toast(error.message);
  }
}

el("authForm").addEventListener("submit", handleAuth);
el("postForm").addEventListener("submit", savePost);
el("loginTab").addEventListener("click", () => setMode("login"));
el("registerTab").addEventListener("click", () => setMode("register"));
el("logoutButton").addEventListener("click", () => {
  clearSession();
  loadPosts();
});
el("refreshPosts").addEventListener("click", loadPosts);
el("clearPost").addEventListener("click", clearPostEditor);
el("posts").addEventListener("click", handlePostClick);
el("posts").addEventListener("submit", handleCommentSubmit);

setMode("login");
renderSession();
loadPosts().catch((error) => toast(error.message));
