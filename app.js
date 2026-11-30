
const $ = (id) => document.getElementById(id);

const members = [
    { name: "Ahmed Mohamed", role: "Team Leader" },
    { name: "Sara Ali", role: "Developer" },
    { name: "Omar Hassan", role: "Cloud Engineer" },
    { name: "Mona Adel", role: "DevOps Engineer" }
];

const initialTasks = [
    {
        id: 1,
        title: "Configure AWS Environment",
        description: "Prepare the AWS infrastructure.",
        assignee: "Omar Hassan",
        priority: "High",
        status: "In Progress"
    },
    {
        id: 2,
        title: "Develop Dashboard UI",
        description: "Build the main dashboard.",
        assignee: "Sara Ali",
        priority: "Medium",
        status: "Completed"
    },
    {
        id: 3,
        title: "Configure API Gateway",
        description: "Create REST API endpoints.",
        assignee: "Ahmed Mohamed",
        priority: "High",
        status: "Pending"
    },
    {
        id: 4,
        title: "Prepare Monitoring",
        description: "Configure monitoring and alerts.",
        assignee: "Mona Adel",
        priority: "Low",
        status: "Pending"
    }
];

let tasks = JSON.parse(localStorage.getItem("teamflow_tasks")) || initialTasks;
let activities = JSON.parse(localStorage.getItem("teamflow_activity")) || [
    { message: "TeamFlow workspace initialized", time: new Date().toISOString() }
];

function saveData() {
    localStorage.setItem("teamflow_tasks", JSON.stringify(tasks));
    localStorage.setItem("teamflow_activity", JSON.stringify(activities));
}

function logActivity(message) {
    activities.unshift({
        message,
        time: new Date().toISOString()
    });

    activities = activities.slice(0, 50);
    saveData();
}

function renderVersion() {
    const version = "v" + APP_CONFIG.version;

    $("sidebarVersion").textContent = version;
    $("headerVersion").textContent = version;
    $("footerVersion").textContent = version;
    $("releaseName").textContent = APP_CONFIG.release;

    document.title = `${APP_CONFIG.name} | ${version}`;
}

function renderDashboard() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === "Completed").length;
    const progress = tasks.filter(t => t.status === "In Progress").length;
    const pending = tasks.filter(t => t.status === "Pending").length;

    $("totalTasks").textContent = total;
    $("completedTasks").textContent = completed;
    $("progressTasks").textContent = progress;
    $("pendingTasks").textContent = pending;

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    $("progressPercentage").textContent = percentage + "%";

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
            <span class="status ${task.status.replaceAll(" ", "-")}">
                ${escapeHTML(task.status)}
            </span>
        </div>
    `).join("") || "<p>No tasks yet.</p>";

    $("dashboardActivity").innerHTML = activities
        .slice(0, 4)
        .map(activityHTML).join("");
}

function renderTasks() {
    $("taskList").innerHTML = tasks.map(task => `
        <div class="task-row">
            <div class="task-info">
                <strong>${escapeHTML(task.title)}</strong>
                <small>
                    ${escapeHTML(task.assignee)}
                    · ${escapeHTML(task.priority)} Priority
                </small>
                <small>${escapeHTML(task.description || "")}</small>
            </div>

            <span class="status ${task.status.replaceAll(" ", "-")}">
                ${escapeHTML(task.status)}
            </span>

            <div class="task-actions">
                <button class="action-btn"
                    data-edit="${task.id}">Edit</button>
                <button class="action-btn delete-btn"
                    data-delete="${task.id}">Delete</button>
            </div>
        </div>
    `).join("") || "<p>No tasks available.</p>";
}

function renderTeam() {
    $("teamGrid").innerHTML = members.map(member => {
        const assigned = tasks.filter(
            t => t.assignee === member.name
        );

        const completed = assigned.filter(
            t => t.status === "Completed"
        ).length;

        return `
            <div class="team-card">
                <div class="team-avatar">
                    ${escapeHTML(member.name.charAt(0))}
                </div>
                <h3>${escapeHTML(member.name)}</h3>
                <p>${escapeHTML(member.role)}</p>
                <p>${assigned.length} Assigned Tasks</p>
                <p class="green">${completed} Completed</p>
            </div>
        `;
    }).join("");
}

function activityHTML(activity) {
    const date = new Date(activity.time).toLocaleString();

    return `
        <div class="activity-item">
            <strong>${escapeHTML(activity.message)}</strong>
            <br>
            <small>${escapeHTML(date)}</small>
        </div>
    `;
}

function renderActivity() {
    $("activityList").innerHTML = activities
        .map(activityHTML).join("") || "<p>No activity recorded.</p>";
}

function renderAll() {
    renderVersion();
    renderDashboard();
    renderTasks();
    renderTeam();
    renderActivity();
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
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
        link.classList.toggle(
            "active",
            link.dataset.section === name
        );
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

// DEMO LOGIN
// Replace this with real Cognito authentication before production.
$("loginForm").addEventListener("submit", event => {
    event.preventDefault();

    if (!APP_CONFIG.demoMode) {
        $("loginMessage").textContent =
            "Cognito authentication is not configured yet.";
        return;
    }

    $("loginMessage").textContent = "";

    $("loginScreen").classList.add("hidden");
    $("app").classList.remove("hidden");

    renderAll();
});

// Demo access is enabled only when explicitly selected in config.js.
if (APP_CONFIG.demoMode === true) {
    $("loginForm").addEventListener("submit", event => {
        event.preventDefault();
        $("loginScreen").classList.add("hidden");
        $("app").classList.remove("hidden");
        renderAll();
    });
}

// LOGOUT
$("logoutBtn").addEventListener("click", () => {
    $("app").classList.add("hidden");
    $("loginScreen").classList.remove("hidden");
});

// TASK MODAL
function populateAssignees() {
    $("taskAssignee").innerHTML = members.map(member => `
        <option value="${escapeHTML(member.name)}">
            ${escapeHTML(member.name)}
        </option>
    `).join("");
}

function openTaskModal(task = null) {
    $("taskForm").reset();
    $("taskId").value = task ? task.id : "";
    $("modalTitle").textContent = task
        ? "Edit Task"
        : "Create New Task";

    if (task) {
        $("taskTitle").value = task.title;
        $("taskDescription").value = task.description;
        $("taskAssignee").value = task.assignee;
        $("taskPriority").value = task.priority;
        $("taskStatus").value = task.status;
    }

    $("taskModal").classList.remove("hidden");
}

function closeTaskModal() {
    $("taskModal").classList.add("hidden");
}

$("addTaskBtn").addEventListener("click", () => {
    openTaskModal();
});

$("closeModal").addEventListener("click", closeTaskModal);

$("taskModal").addEventListener("click", event => {
    if (event.target === $("taskModal")) closeTaskModal();
});

$("taskForm").addEventListener("submit", event => {
    event.preventDefault();

    const id = $("taskId").value;

    const task = {
        id: id ? Number(id) : Date.now(),
        title: $("taskTitle").value.trim(),
        description: $("taskDescription").value.trim(),
        assignee: $("taskAssignee").value,
        priority: $("taskPriority").value,
        status: $("taskStatus").value
    };

    if (!task.title) return;

    if (id) {
        tasks = tasks.map(t => t.id === Number(id) ? task : t);
        logActivity(`Task updated: ${task.title}`);
    } else {
        tasks.unshift(task);
        logActivity(`New task created: ${task.title}`);
    }

    saveData();
    renderAll();
    closeTaskModal();
});

// EDIT / DELETE
$("taskList").addEventListener("click", event => {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;

    if (editId) {
        const task = tasks.find(t => t.id === Number(editId));
        if (task) openTaskModal(task);
    }

    if (deleteId) {
        const task = tasks.find(t => t.id === Number(deleteId));

        if (task && confirm(`Delete "${task.title}"?`)) {
            tasks = tasks.filter(t => t.id !== Number(deleteId));
            logActivity(`Task deleted: ${task.title}`);
            saveData();
            renderAll();
        }
    }
});

// INITIALIZATION
populateAssignees();
renderVersion();
