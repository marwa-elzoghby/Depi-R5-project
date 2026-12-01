
import { Amplify } from "https://esm.sh/aws-amplify@6.22.2";
import {
    signIn,
    signOut,
    fetchAuthSession,
    getCurrentUser,
    confirmSignIn
} from "https://esm.sh/aws-amplify@6.22.2/auth";

const $ = id => document.getElementById(id);

const API = window.APP_CONFIG.aws.apiBaseUrl;

Amplify.configure({
    Auth: {
        Cognito: {
            userPoolId: window.APP_CONFIG.aws.userPoolId,
            userPoolClientId: window.APP_CONFIG.aws.userPoolClientId
        }
    }
});

let currentUser = null;
let tasks = [];

let users = [];
let currentUserName = "";

let activities = [];

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function normalizeTask(task) {
    return {
        id: task.taskId,
        title: task.title || "",
        description: task.description || "",
        assignee: task.assigneeName || task.assigneeId || "",
        assigneeId: task.assigneeId || "",
        priority: task.priority || "Medium",
        status: task.status || "Pending",
        createdAt: task.createdAt || "",
        updatedAt: task.updatedAt || ""
    };
}

async function getToken() {
    const session = await fetchAuthSession();

    if (!session.tokens?.idToken) {
        throw new Error("Your session has expired. Please sign in again.");
    }

    return session.tokens.idToken.toString();
}

async function apiRequest(path, method = "GET", body = null) {
    const token = await getToken();

    const options = {
        method,
        headers: {
            Authorization: token,
            "Content-Type": "application/json"
        }
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API}${path}`, options);

    const text = await response.text();

    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new Error("Authorization failed. Please sign in again.");
        }

        throw new Error(
            data?.message || `API Error: HTTP ${response.status}`
        );
    }

    return data;
}

// AUTHENTICATION

async function handleLogin(event) {
    event.preventDefault();

    const username = $("loginUsername").value.trim();
    const password = $("loginPassword").value;

    const message = $("loginMessage");
    const button = $("loginForm").querySelector('button[type="submit"]');

    message.textContent = "Signing in...";
    button.disabled = true;

    try {
        let result = await signIn({
            username,
            password
        });

        // Handle Cognito temporary password challenge.
        if (
            result.nextStep?.signInStep ===
            "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED"
        ) {
            const newPassword = window.prompt(
                "Your account requires a new password. Enter your new password:"
            );

            if (!newPassword) {
                throw new Error("New password is required.");
            }

            result = await confirmSignIn({
                challengeResponse: newPassword
            });
        }

        if (!result.isSignedIn) {
            throw new Error(
                `Additional sign-in step required: ${result.nextStep?.signInStep || "unknown"}`
            );
        }

        await loadApplication();

    } catch (error) {
        console.error("Login error:", error);
        message.textContent = error.message || "Login failed.";
    } finally {
        button.disabled = false;
    }
}

async function loadApplication() {
    currentUser = await getCurrentUser();

    $("loginScreen").classList.add("hidden");
    $("app").classList.remove("hidden");

    const session = await fetchAuthSession();
    const payload = session.tokens?.idToken?.payload || {};

    const email = payload.email || currentUser.username;
    currentUserName = payload.name || email;

    $("pageTitle").textContent = "Dashboard Overview";

    const welcome = document.querySelector(".topbar p");
    if (welcome) {
        welcome.textContent = `Welcome back, ${email}`;
    }

    await refreshData();
}

// API DATA

async function loadTasks() {
    const data = await apiRequest("/work-items");

    const records = Array.isArray(data)
        ? data
        : data?.items || data?.Items || [];

    tasks = records.map(normalizeTask);
}

async function loadActivities() {
    const data = await apiRequest("/activity");

    activities = Array.isArray(data)
        ? data
        : data?.items || data?.Items || [];
}

async function loadUsers() {
    try {
        const data = await apiRequest("/users");
        users = Array.isArray(data) ? data : data?.items || [];
    } catch (error) {
        console.warn("Could not load users:", error);
        users = [];
    }
}

async function refreshData() {
    try {
        await Promise.all([
            loadTasks(),
            loadActivities(),
            loadUsers()
        ]);

        renderAll();

    } catch (error) {
        console.error("Data loading error:", error);
        alert(error.message);
    }
}

// DASHBOARD

function renderVersion() {
    const version = `v${window.APP_CONFIG.version}`;

    $("sidebarVersion").textContent = version;
    $("headerVersion").textContent = version;
    $("footerVersion").textContent = version;
    $("releaseName").textContent = window.APP_CONFIG.release;

    document.title = `${window.APP_CONFIG.name} | ${version}`;
}

function renderDashboard() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === "Completed").length;
    const progress = tasks.filter(t => t.status === "In Progress").length;
    const pending = tasks.filter(
        t => ["Pending", "To Do"].includes(t.status)
    ).length;

    $("totalTasks").textContent = total;
    $("completedTasks").textContent = completed;
    $("progressTasks").textContent = progress;
    $("pendingTasks").textContent = pending;

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    $("progressPercentage").textContent = `${percentage}%`;

    $("progressCircle").style.background =
        `conic-gradient(var(--primary) ${percentage}%, #303b51 ${percentage}%)`;

    $("progressSummary").textContent =
        `${completed} of ${total} tasks completed`;

    $("recentTasks").innerHTML = tasks.slice(0, 4).map(task => `
        <div class="task-row">
            <div class="task-info">
                <strong>${escapeHTML(task.title)}</strong>
                <small>${escapeHTML(task.assignee)}</small>
            </div>
            <span class="status">${escapeHTML(task.status)}</span>
        </div>
    `).join("") || "<p>No tasks yet.</p>";

    $("dashboardActivity").innerHTML =
        activities.slice(0, 4).map(activityHTML).join("")
        || "<p>No recent activity.</p>";
}

// TASKS

function renderTasks() {
    $("taskList").innerHTML = tasks.map(task => `
        <div class="task-row">
            <div class="task-info">
                <strong>${escapeHTML(task.title)}</strong>
                <small>
                    ${escapeHTML(task.assignee)}
                    · ${escapeHTML(task.priority)} Priority
                </small>
                <small>${escapeHTML(task.description)}</small>
            </div>

            <span class="status">${escapeHTML(task.status)}</span>

            <div class="task-actions">
                <button class="action-btn" data-edit="${escapeHTML(task.id)}">
                    Edit
                </button>
                <button class="action-btn delete-btn" data-delete="${escapeHTML(task.id)}">
                    Delete
                </button>
            </div>
        </div>
    `).join("") || "<p>No tasks available.</p>";
}

function renderTeam() {
    const members = new Map();

    // 1) كل اليوزرز من Cognito (حتى لو معندهمش تاسكات)
    users.forEach(user => {
        members.set(user.id, {
            name: user.name || user.email || "Unknown",
            assigned: 0,
            completed: 0
        });
    });

    // 2) احسبي التاسكات على كل يوزر
    tasks.forEach(task => {
        const key = task.assigneeId || task.assignee || "unassigned";

        if (!members.has(key)) {
            members.set(key, {
                name: task.assignee || "Unassigned",
                assigned: 0,
                completed: 0
            });
        }

        const member = members.get(key);
        member.assigned++;

        if (task.status === "Completed") {
            member.completed++;
        }
    });

    $("teamGrid").innerHTML = [...members.values()].map(member => `
        <div class="team-card">
            <div class="team-avatar">${escapeHTML(member.name.charAt(0).toUpperCase())}</div>
            <h3>${escapeHTML(member.name)}</h3>
            <p>Team Member</p>
            <p>${member.assigned} Assigned Tasks</p>
            <p class="green">${member.completed} Completed</p>
        </div>
    `).join("") || "<p>No team members available.</p>";
}

    $("teamGrid").innerHTML = [...members.values()].map(member => `
        <div class="team-card">
            <div class="team-avatar">${escapeHTML(member.name.charAt(0))}</div>
            <h3>${escapeHTML(member.name)}</h3>
            <p>Team Member</p>
            <p>${member.assigned} Assigned Tasks</p>
            <p class="green">${member.completed} Completed</p>
        </div>
    `).join("") || "<p>No team assignments available.</p>";
}

// ACTIVITY

function activityHTML(activity) {
    const message =
        activity.message ||
        activity.description ||
        activity.action ||
        activity.eventType ||
        "Activity recorded";

    const time =
        activity.time ||
        activity.createdAt ||
        activity.timestamp ||
        "";

    const formattedTime = time
        ? new Date(time).toLocaleString()
        : "";

    return `
        <div class="activity-item">
            <strong>${escapeHTML(message)}</strong>
            <br>
            <small>${escapeHTML(formattedTime)}</small>
        </div>
    `;
}

function renderActivity() {
    $("activityList").innerHTML =
        activities.map(activityHTML).join("")
        || "<p>No activity recorded.</p>";
}

function renderAll() {
    renderVersion();
    renderDashboard();
    renderTasks();
    renderTeam();
    renderActivity();
}

// استرجاع الـ session عند التحميل / الريفرش
(async () => {
    try {
        await getCurrentUser();
        await loadApplication();
    } catch {
        // مفيش session، يفضل على شاشة اللوجن
    }
})();

// NAVIGATION

const sections = {
    dashboard: "dashboardSection",
    tasks: "tasksSection",
    team: "teamSection",
    activity: "activitySection"
};

function showSection(name) {
    Object.entries(sections).forEach(([key, id]) => {
        $(id).classList.toggle("hidden", key !== name);
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.section === name);
    });

    const titles = {
        dashboard: "Dashboard Overview",
        tasks: "Task Management",
        team: "Team Members",
        activity: "Activity Log"
    };

    $("pageTitle").textContent = titles[name];
}

document.querySelectorAll("[data-section]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showSection(link.dataset.section);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showSection(button.dataset.go);
    });
});

// TASK MODAL

function populateAssignees(selectedId = "") {
    const list = users.length
        ? users
        : [{ id: currentUser.userId, name: currentUserName }];

    $("taskAssignee").innerHTML = list.map(u => `
        <option value="${escapeHTML(u.id)}">
            ${escapeHTML(u.name || u.email)}
        </option>
    `).join("");

    $("taskAssignee").value = selectedId || currentUser.userId;
}

function openTaskModal(task = null) {
    $("taskForm").reset();

    $("taskId").value = task ? task.id : "";

    $("modalTitle").textContent = task
        ? "Edit Task"
        : "Create New Task";

    populateAssignees(task?.assigneeId || "");

    if (task) {
        $("taskTitle").value = task.title;
        $("taskDescription").value = task.description;
        $("taskPriority").value = task.priority;
        $("taskStatus").value = task.status;
    }

    $("taskModal").classList.remove("hidden");
}

function closeTaskModal() {
    $("taskModal").classList.add("hidden");
}

$("addTaskBtn").addEventListener("click", () => openTaskModal());

$("closeModal").addEventListener("click", closeTaskModal);

$("taskModal").addEventListener("click", event => {
    if (event.target === $("taskModal")) {
        closeTaskModal();
    }
});

// CREATE / UPDATE

$("taskForm").addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("taskId").value;

    const existingTask = tasks.find(task => task.id === id);

    const select = $("taskAssignee");
    const assigneeId = select.value;
    const assigneeName = select.options[select.selectedIndex]?.text.trim();

    const body = {
        title: $("taskTitle").value.trim(),
        description: $("taskDescription").value.trim(),
        priority: $("taskPriority").value,
        status: $("taskStatus").value,
        assigneeId,
        assigneeName
        };

    if (!body.title) return;

    const button = $("taskForm").querySelector('button[type="submit"]');
    button.disabled = true;

    try {
        if (id) {
            await apiRequest(
                `/work-items/${encodeURIComponent(id)}`,
                "PATCH",
                {
                    title: body.title,
                    description: body.description,
                    priority: body.priority,
                    status: body.status
                }
            );
        } else {
            await apiRequest("/work-items", "POST", body);
        }

        closeTaskModal();
        await refreshData();

    } catch (error) {
        console.error(error);
        alert(error.message);
    } finally {
        button.disabled = false;
    }
});

// EDIT / DELETE

$("taskList").addEventListener("click", async event => {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;

    if (editId) {
        const task = tasks.find(t => t.id === editId);

        if (task) openTaskModal(task);
    }

    if (deleteId) {
        const task = tasks.find(t => t.id === deleteId);

        if (!task) return;

        if (!confirm(`Delete "${task.title}"?`)) return;

        try {
            await apiRequest(
                `/work-items/${encodeURIComponent(deleteId)}`,
                "DELETE"
            );

            await refreshData();

        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    }
});

// LOGOUT

$("logoutBtn").addEventListener("click", async () => {
    try {
        await signOut();

        tasks = [];
        activities = [];
        currentUser = null;

        $("app").classList.add("hidden");
        $("loginScreen").classList.remove("hidden");
        $("loginForm").reset();
        $("loginMessage").textContent = "";

    } catch (error) {
        alert(error.message);
    }
});

// INITIALIZATION

$("loginForm").addEventListener("submit", handleLogin);

renderVersion();
