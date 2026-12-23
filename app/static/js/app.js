const $ = (id) => document.getElementById(id);

function generateConversationId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let conversationId =
  sessionStorage.getItem("atlas_conversation_id") || generateConversationId();
sessionStorage.setItem("atlas_conversation_id", conversationId);

let selectedFile = null;
let documentRows = [];

const icon = (name) => {
  const paths = {
    document:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.innerHTML = paths[name] || "";
  return svg;
};

function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.style.display = "block";
  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => {
    element.style.display = "none";
  }, 4000);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers["Content-Type"] = "application/json";
  const response = await fetch(path, { ...options, headers });
  let data = {};
  try {
    data = await response.json();
  } catch (_) {
    data = {};
  }
  if (!response.ok) throw new Error(data.detail || "Request failed");
  return data;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function switchView(name) {
  ["chat", "docs", "approval", "admin"].forEach((viewName) => {
    $(viewName + "View").classList.toggle("hidden", viewName !== name);
    $(viewName + "Tab").classList.toggle("active", viewName === name);
  });
  $("heading").textContent = {
    chat: "Ask your organization’s knowledge",
    docs: "Document management",
    approval: "Approval requests",
    admin: "Operational overview",
  }[name];
  $("sidebar").classList.remove("open");
  $("sidebarBackdrop").classList.remove("open");
  if (name === "docs") loadDocuments();
  if (name === "approval") loadApprovals();
  if (name === "admin") loadMetrics();
}

["chat", "docs", "approval", "admin"].forEach((name) => {
  $(name + "Tab").addEventListener("click", () => switchView(name));
});

$("menuButton").addEventListener("click", () => {
  $("sidebar").classList.add("open");
  $("sidebarBackdrop").classList.add("open");
});
$("sidebarBackdrop").addEventListener("click", () => {
  $("sidebar").classList.remove("open");
  $("sidebarBackdrop").classList.remove("open");
});

function startNewChat() {
  conversationId = generateConversationId();
  sessionStorage.setItem("atlas_conversation_id", conversationId);
  $("messages").replaceChildren();
  $("contextSources").className = "context-empty";
  $("contextSources").replaceChildren();
  const illustration = document.createElement("div");
  illustration.className = "context-illustration";
  illustration.innerHTML =
    '<svg viewBox="0 0 64 64"><rect x="13" y="8" width="38" height="48" rx="5"/><path d="M23 20h18M23 28h18M23 36h12"/><circle cx="48" cy="48" r="10"/><path d="m45 48 2 2 4-5"/></svg>';
  const title = document.createElement("strong");
  title.textContent = "Sources will appear here";
  const copy = document.createElement("p");
  copy.textContent =
    "Document citations are displayed when an answer is generated.";
  $("contextSources").append(illustration, title, copy);

  const welcome = document.createElement("div");
  welcome.className = "welcome";
  welcome.innerHTML =
    '<div class="welcome-icon"><svg viewBox="0 0 32 32"><path d="M16 3 6 7v8c0 6.8 4.3 12.3 10 14.7C21.7 27.3 26 21.8 26 15V7l-10-4Z"/><path d="m11 16 3.2 3.2L21 12"/></svg></div><p class="eyebrow">Trusted workspace knowledge</p><h2>How can I help you today?</h2><p>Ask questions across your approved documents. Every answer is grounded in authorized source evidence.</p>';
  const suggestions = document.createElement("div");
  suggestions.className = "suggestions";
  [
    ["Summarize", "Company policies", "Summarize our company policies"],
    ["Find policy", "Remote work", "What is the remote work policy?"],
    [
      "Review process",
      "Expense approvals",
      "What are the expense approval requirements?",
    ],
    [
      "Check controls",
      "Security requirements",
      "Explain the information security requirements",
    ],
  ].forEach(([label, titleText, question]) => {
    const button = document.createElement("button");
    button.type = "button";
    const span = document.createElement("span");
    span.textContent = label;
    const strong = document.createElement("strong");
    strong.textContent = titleText;
    button.append(span, strong);
    button.addEventListener("click", () => {
      $("question").value = question;
      $("question").focus();
      updateCharacterCount();
    });
    suggestions.append(button);
  });
  welcome.append(suggestions);
  $("messages").append(welcome);
  $("question").focus();
  toast("Started a new conversation");
}

$("newChat").addEventListener("click", startNewChat);
$("clearChat").addEventListener("click", startNewChat);

const savedTheme = localStorage.getItem("doc_assure_theme");
if (savedTheme === "dark") document.body.classList.add("dark");
$("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem(
    "doc_assure_theme",
    document.body.classList.contains("dark") ? "dark" : "light",
  );
});

function updateCharacterCount() {
  $("characterCount").textContent =
    $("question").value.length + " / 2000";
}
$("question").addEventListener("input", () => {
  updateCharacterCount();
  $("question").style.height = "auto";
  $("question").style.height =
    Math.min($("question").scrollHeight, 120) + "px";
});
$("question").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("chatForm").requestSubmit();
  }
});

document.querySelectorAll("[data-q]").forEach((button) => {
  button.addEventListener("click", () => {
    $("question").value = button.dataset.q;
    $("question").focus();
    updateCharacterCount();
  });
});

function addMessage(content, kind, sources = []) {
  $("welcomeState")?.remove();
  const message = document.createElement("article");
  message.className = "message " + kind;
  message.textContent = content;

  if (sources.length) {
    const sourceWrap = document.createElement("div");
    sourceWrap.className = "sources";
    sources.forEach((source) => {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent =
        "[" +
        source.index +
        "] " +
        (source.title || "Document") +
        " — page " +
        (source.page || 1);
      const excerpt = document.createElement("p");
      excerpt.textContent = source.excerpt || "No passage excerpt available.";
      details.append(summary, excerpt);
      sourceWrap.append(details);
    });
    message.append(sourceWrap);

    const feedback = document.createElement("div");
    feedback.className = "feedback-actions";
    [
      ["Helpful", 1, "Thumb up"],
      ["Not helpful", -1, "Thumb down"],
    ].forEach(([label, rating, ariaLabel]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", ariaLabel);
      button.textContent = label;
      button.addEventListener("click", async () => {
        try {
          await api("/api/feedback", {
            method: "POST",
            body: JSON.stringify({ rating }),
          });
          toast("Feedback saved");
          feedback.replaceChildren(
            Object.assign(document.createElement("span"), {
              textContent: "Feedback recorded",
            }),
          );
        } catch (error) {
          toast(error.message);
        }
      });
      feedback.append(button);
    });
    message.append(feedback);
  }

  $("messages").append(message);
  $("messages").scrollTo({
    top: $("messages").scrollHeight,
    behavior: "smooth",
  });
  return message;
}

function renderContextSources(sources) {
  if (!sources || !sources.length) return;
  const root = $("contextSources");
  root.className = "";
  root.replaceChildren();
  sources.forEach((source) => {
    const card = document.createElement("article");
    card.className = "source-card";
    const header = document.createElement("div");
    header.className = "source-card-header";
    const index = document.createElement("span");
    index.className = "source-index";
    index.textContent = "[" + source.index + "]";
    const heading = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = source.title || "Document";
    const page = document.createElement("small");
    page.textContent = "Page " + (source.page || 1);
    heading.append(title, page);
    header.append(index, heading);
    const excerpt = document.createElement("p");
    excerpt.textContent = source.excerpt || "";
    card.append(header, excerpt);
    root.append(card);
  });
}

$("chatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = $("question").value.trim();
  if (!question) return;

  $("welcomeState")?.remove();
  addMessage(question, "user");
  $("question").value = "";
  updateCharacterCount();
  $("question").style.height = "auto";

  const loading = addMessage(
    "Searching approved documents",
    "assistant loading",
  );
  $("sendButton").disabled = true;

  try {
    const response = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ question, conversation_id: conversationId }),
    });
    loading.remove();
    addMessage(response.answer, "assistant", response.sources || []);
    conversationId =
      response.conversation_id || conversationId;
    sessionStorage.setItem("atlas_conversation_id", conversationId);
    renderContextSources(response.sources || []);

    if (response.status === "pending_approval") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "approval-link";
      button.textContent = "Review approval request →";
      button.addEventListener("click", () => switchView("approval"));
      $("messages").lastElementChild.append(button);
      toast("Human approval is required");
    }
  } catch (error) {
    loading.className = "message assistant";
    loading.textContent = error.message;
  } finally {
    $("sendButton").disabled = false;
    $("question").focus();
  }
});

$("documentSearch").addEventListener("input", renderDocuments);
$("documentFilter").addEventListener("change", renderDocuments);
$("refreshDocs").addEventListener("click", loadDocuments);

function renderDocuments() {
  const search = $("documentSearch").value.trim().toLowerCase();
  const filter = $("documentFilter").value;
  const filtered = documentRows.filter((document) => {
    const matchesSearch =
      !search || String(document.title || "").toLowerCase().includes(search);
    const matchesFilter =
      filter === "all" || String(document.status).toLowerCase() === filter;
    return matchesSearch && matchesFilter;
  });

  const tbody = $("docs");
  tbody.replaceChildren();
  $("documentsEmpty").classList.toggle("hidden", filtered.length > 0);

  filtered.forEach((document) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const name = document.createElement("div");
    name.className = "document-name";
    const iconWrap = document.createElement("span");
    iconWrap.className = "document-icon";
    iconWrap.append(icon("document"));
    const text = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = document.title || "Untitled document";
    const owner = document.createElement("small");
    owner.textContent = document.owner_sub || "Workspace document";
    text.append(title, owner);
    name.append(iconWrap, text);
    nameCell.append(name);

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    const statusValue = String(document.status || "pending").toLowerCase();
    status.className = "status-badge " + statusValue;
    status.textContent = statusValue;
    statusCell.append(status);

    const versionCell = document.createElement("td");
    versionCell.textContent = "v" + (document.current_version || 1);
    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(document.created_at);
    row.append(nameCell, statusCell, versionCell, dateCell);
    tbody.append(row);
  });
}

async function loadDocuments() {
  try {
    const response = await api("/api/documents");
    documentRows = Array.isArray(response.documents)
      ? response.documents
      : [];
    renderDocuments();
    $("navDocumentCount").textContent = documentRows.length;
  } catch (error) {
    documentRows = [];
    renderDocuments();
    toast(error.message);
  }
}

const dropZone = $("dropZone");
["dragenter", "dragover"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragover");
  });
});
["dragleave", "drop"].forEach((eventName) => {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragover");
  });
});
dropZone.addEventListener("drop", (event) => {
  if (event.dataTransfer.files.length) {
    selectedFile = event.dataTransfer.files[0];
    updateSelectedFile();
  }
});
$("file").addEventListener("change", (event) => {
  selectedFile = event.target.files[0] || null;
  updateSelectedFile();
});

function updateSelectedFile() {
  if (!selectedFile) {
    $("uploadButton").disabled = true;
    $("dropTitle").textContent = "Drop a document here";
    $("dropSubtitle").textContent = "or click to browse";
    return;
  }
  $("uploadButton").disabled = false;
  $("dropTitle").textContent = selectedFile.name;
  $("dropSubtitle").textContent =
    Math.max(1, Math.round(selectedFile.size / 1024)) + " KB selected";
}

$("uploadForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedFile) return;
  if (selectedFile.size > 10485760) {
    toast("Maximum file size is 10 MB");
    return;
  }

  const allowed = [".pdf", ".docx", ".txt", ".md"];
  const suffix = selectedFile.name
    .slice(selectedFile.name.lastIndexOf("."))
    .toLowerCase();
  if (!allowed.includes(suffix)) {
    toast("Allowed types: PDF, DOCX, TXT, MD");
    return;
  }

  $("uploadButton").disabled = true;
  $("uploadButton").textContent = "Uploading...";
  try {
    const content = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const separator = result.indexOf(",");
        resolve(separator >= 0 ? result.slice(separator + 1) : result);
      };
      reader.onerror = () => reject(new Error("Unable to read the selected file"));
      reader.readAsDataURL(selectedFile);
    });

    const upload = await api("/api/documents/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: selectedFile.name,
        content,
      }),
    });
    toast("Uploaded securely and processing document...");
    if (upload.status !== "ready") {
      throw new Error("Document processing did not complete");
    }
    toast("Document indexed successfully");
    selectedFile = null;
    $("file").value = "";
    updateSelectedFile();
    await loadDocuments();
  } catch (error) {
    toast(error.message);
  } finally {
    $("uploadButton").textContent = "Upload document";
  }
});

$("refreshApprovals").addEventListener("click", loadApprovals);
$("refreshMetrics").addEventListener("click", loadMetrics);

async function loadApprovals() {
  const root = $("approvalList");
  root.replaceChildren();
  const loading = document.createElement("div");
  loading.className = "loading-state";
  loading.textContent = "Loading approvals...";
  root.append(loading);

  try {
    const response = await api("/api/approvals");
    const approvals = Array.isArray(response.approvals)
      ? response.approvals
      : [];
    const pending = approvals.filter(
      (approval) =>
        String(approval.status).trim().toLowerCase() === "pending",
    ).length;
    $("approvalSummary").textContent =
      pending +
      " pending · " +
      approvals.length +
      " total (most recent 100)";
    $("navApprovalCount").textContent = pending;
    root.replaceChildren();

    if (!approvals.length) {
      const empty = document.createElement("div");
      empty.className = "loading-state";
      empty.textContent =
        "No approval requests yet. Try asking to delete or export a document.";
      root.append(empty);
      return;
    }

    approvals.forEach((approval) => {
      const card = document.createElement("article");
      card.className = "approval-card";
      const header = document.createElement("div");
      header.className = "approval-header";
      const question = document.createElement("strong");
      question.textContent = approval.question;
      const status = document.createElement("span");
      const statusValue = String(approval.status).toLowerCase();
      status.className = "approval-status " + statusValue;
      status.textContent = statusValue;
      header.append(question, status);
      card.append(header);

      const meta = document.createElement("p");
      meta.textContent =
        "Requested by " +
        approval.requester +
        " · " +
        new Date(approval.created_at).toLocaleString();
      card.append(meta);

      if (statusValue === "pending") {
        const actions = document.createElement("div");
        actions.className = "approval-actions";
        [
          ["Approve", true, "approve-button"],
          ["Reject", false, "reject-button"],
        ].forEach(([label, approve, className]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = className;
          button.textContent = label;
          button.addEventListener("click", async () => {
            const decision = approve ? "approve" : "reject";
            if (
              !confirm(
                "Are you sure you want to " +
                  decision +
                  " this request? This records a decision only and does not execute the requested action.",
              )
            )
              return;
            button.disabled = true;
            try {
              const result = await api(
                "/api/approvals/" +
                  encodeURIComponent(approval.id) +
                  "/decision",
                {
                  method: "POST",
                  body: JSON.stringify({ approve }),
                },
              );
              toast(
                "Request " + result.status + ". No action executed.",
              );
              await loadApprovals();
            } catch (error) {
              toast(error.message);
              button.disabled = false;
            }
          });
          actions.append(button);
        });
        card.append(actions);
      } else {
        const review = document.createElement("p");
        review.className = "approval-note";
        review.textContent =
          "Reviewed by " +
          (approval.reviewer || "unknown") +
          " · " +
          (approval.reviewed_at
            ? new Date(approval.reviewed_at).toLocaleString()
            : "review time unavailable") +
          " · No action executed";
        card.append(review);
      }
      root.append(card);
    });
  } catch (error) {
    root.replaceChildren();
    const failure = document.createElement("div");
    failure.className = "loading-state";
    failure.textContent = "Unable to load approvals: " + error.message;
    root.append(failure);
  }
}

async function loadMetrics() {
  try {
    const [metrics, guardrails] = await Promise.all([
      api("/api/admin/metrics"),
      api("/api/admin/guardrails"),
    ]);

    let documentTotal = 0;
    let ready = 0;
    const statuses = {};
    (metrics.documents || []).forEach((row) => {
      const status = String(row.status || "unknown");
      const count = Number(row.total || 0);
      statuses[status] = count;
      documentTotal += count;
      if (status === "ready") ready = count;
    });

    let positive = 0;
    (metrics.feedback || []).forEach((row) => {
      if (Number(row.rating) > 0) positive += Number(row.total || 0);
    });

    $("metricDocuments").textContent = documentTotal;
    $("metricReady").textContent = ready;
    $("metricFeedback").textContent = positive;

    const distribution = $("statusDistribution");
    distribution.replaceChildren();
    const labels = ["ready", "pending", "processing", "failed"];
    labels.forEach((status) => {
      const count = statuses[status] || 0;
      const row = document.createElement("div");
      row.className = "status-row " + status;
      const label = document.createElement("span");
      label.textContent = status;
      const bar = document.createElement("div");
      bar.className = "status-bar";
      const fill = document.createElement("i");
      fill.style.width =
        documentTotal > 0
          ? Math.max(4, (count / documentTotal) * 100) + "%"
          : "0%";
      bar.append(fill);
      const value = document.createElement("strong");
      value.textContent = count;
      row.append(label, bar, value);
      distribution.append(row);
    });

    const guardrailRoot = $("guardrailMetrics");
    guardrailRoot.replaceChildren();
    const counts = {};
    (guardrails.events || []).forEach((event) => {
      counts[event.action] = Number(event.total || 0);
    });
    [
      ["Input blocked", counts.guardrail_input_blocked || 0],
      ["Output blocked", counts.guardrail_output_blocked || 0],
    ].forEach(([label, count]) => {
      const card = document.createElement("div");
      card.className = "guardrail-stat";
      const name = document.createElement("span");
      name.textContent = label;
      const value = document.createElement("strong");
      value.textContent = count;
      card.append(name, value);
      guardrailRoot.append(card);
    });
  } catch (error) {
    toast(error.message);
  }
}

async function refreshHeaderCounts() {
  try {
    const documents = await api("/api/documents");
    documentRows = Array.isArray(documents.documents)
      ? documents.documents
      : [];
    $("navDocumentCount").textContent = documentRows.length;
  } catch (_) {
    $("navDocumentCount").textContent = "—";
  }
  try {
    const approvals = await api("/api/approvals");
    const rows = Array.isArray(approvals.approvals)
      ? approvals.approvals
      : [];
    const pending = rows.filter(
      (approval) =>
        String(approval.status).trim().toLowerCase() === "pending",
    ).length;
    $("navApprovalCount").textContent = pending;
  } catch (_) {
    $("navApprovalCount").textContent = "—";
  }
}

refreshHeaderCounts();
