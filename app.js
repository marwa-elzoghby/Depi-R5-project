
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
let activities = [];

const TEAM_MEMBERS = [
    {
        email: "marwaelzoghby2@gmail.com",
        name: "Marwa",
        id: "54e83448-8081-70fd-4472-ead04a07904e"
    },
    {
        email: "omarmohsen8@gmail.com",
        name: "Omar",
        id: "b458a438-3081-7099-ce2a-83b399c99444"
    },
    {
        email: "Nadineamrsf@gmail.com",
        name: "Nadine",
        id: "a4b844c8-a051-70d2-2f32-4a1d7a7ca074"
    },
    {
        email: "ziadaibrahim74@gmail.com",
        name: "Ziad",
        id: "a4f8a4d8-d081-70a1-025b-d83b2727fbcd"
    },
    {
        email: "Dbahy15381@gmail.com",
        name: "Dina",
        id: "a4987478-7021-7088-1b56-10b74f8e2211"
    },
    {
        email: "haneenmosadd2003@gmail.com",
        name: "Haneen",
        id: "64489468-f061-7017-2282-b4faf0e1a477"
    }
];

function getLoggedInMember() {
    const sessionPayload = currentUser?.payload;

    const email = sessionPayload?.email?.toLowerCase();

    return TEAM_MEMBERS.find(
        member => member.email.toLowerCase() === email
    );
}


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
    const member = TEAM_MEMBERS.find(
        m => m.id === task.assigneeId
    );

    return {
        id: task.taskId,
        title: task.title || "",
        description: task.description || "",
        assignee: task.assigneeName || member?.name || "Unassigned",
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

async function refreshData() {
    try {
        await Promise.all([
            loadTasks(),
            loadActivities()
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

    tasks.forEach(task => {
        const name = task.assignee || "Unassigned";

        if (!members.has(name)) {
            members.set(name, {
                name,
                assigned: 0,
                completed: 0
            });
        }

        const member = members.get(name);
        member.assigned++;

        if (task.status === "Completed") {
            member.completed++;
        }
    });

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
    $("taskAssignee").innerHTML = TEAM_MEMBERS.map(member => `
        <option value="${escapeHTML(member.id)}">
            ${escapeHTML(member.name)}
        </option>
    `).join("");

    const loggedInMember = getLoggedInMember();

    const defaultId = selectedId || loggedInMember?.id || "";

    if (defaultId) {
        $("taskAssignee").value = defaultId;
    }
}


function openTaskModal(task = null) {
    $("taskForm").reset();

    $("taskId").value = task ? task.id : "";

    $("modalTitle").textContent = task
        ? "Edit Task"
        : "Create New Task";

    populateAssignees(task?.assigneeId || getLoggedInMember()?.id || "");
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

    const selectedMember = TEAM_MEMBERS.find(
        member => member.id === $("taskAssignee").value
    );

    if (!selectedMember) {
        alert("Please select a valid team member.");
        return;
    }

    const body = {
        title: $("taskTitle").value.trim(),
        description: $("taskDescription").value.trim(),
        priority: $("taskPriority").value,
        status: $("taskStatus").value,
        assigneeId: selectedMember.id,
        assigneeName: selectedMember.name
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
                    status: body.status,
                    assigneeId: body.assigneeId,
                    assigneeName: body.assigneeName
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

async function restoreSession() {
    try {
        const session = await fetchAuthSession();

        if (session.tokens?.idToken) {
            await loadApplication();
            return;
        }
    } catch (error) {
        console.error("Session restoration failed:", error);
    }

    $("loginScreen").classList.remove("hidden");
    $("app").classList.add("hidden");
}

restoreSession();
