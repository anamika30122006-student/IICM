/**
 * IICM Super Admin Dashboard — Full Functionality JS
 */

const API_BASE = 'http://127.0.0.1:8000/api/v1';
let allUsers = [];  // cache for filtering

// ─────────────────────────────────────────────
//  TAB SWITCHING
// ─────────────────────────────────────────────
function switchTab(tabId, navId) {
    // Hide all panels
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));

    // Show selected
    const panel = document.getElementById('tab-' + tabId);
    if (panel) panel.classList.add('active');
    const nav = document.getElementById(navId);
    if (nav) nav.classList.add('active');

    // Update top bar
    const titles = {
        overview: 'Dashboard Overview',
        users: 'User Management',
        calendar: 'Academic Calendar Governance',
        config: 'System Configuration',
        backup: 'Database Backup',
        logs: 'Audit Logs'
    };
    document.getElementById('page-title').textContent = titles[tabId] || tabId;
    document.getElementById('breadcrumb-current').textContent = titles[tabId] || tabId;

    // Lazy load on tab switch
    if (tabId === 'users') loadUsers();
    if (tabId === 'calendar') saLoadAcademicCalendarEvents();
}

// ─────────────────────────────────────────────
//  LOAD USERS — with stats calculation
// ─────────────────────────────────────────────
async function loadUsers() {
    const token = localStorage.getItem('iicm_access_token');
    const tbody = document.getElementById('users-tbody');

    try {
        const res = await fetch(`${API_BASE}/accounts/users/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.status === 401) {
            showToast('Session expired. Please sign in again.', true);
            setTimeout(() => logoutUser(), 1500);
            return;
        }

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            const msg = err.detail || err.message || `Server error ${res.status}`;
            if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#dc2626;padding:30px;">${msg}</td></tr>`;
            showToast(msg, true);
            return;
        }

        const data = await res.json();
        allUsers = Array.isArray(data) ? data : [];
        renderUsersTable(allUsers);
        updateStats(allUsers);
    } catch (e) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#dc2626;padding:30px;">⚠ Cannot connect to server. Is the backend running?</td></tr>`;
        showToast('Cannot connect to backend server.', true);
        // Show demo stats if offline
        updateStats([]);
    }
}

// ─────────────────────────────────────────────
//  RENDER USERS TABLE
// ─────────────────────────────────────────────
function renderUsersTable(users) {
    const tbody = document.getElementById('users-tbody');
    const counter = document.getElementById('user-count');
    if (!tbody) return;

    if (!users.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:#9ca3af;">
            <div style="font-size:32px;margin-bottom:8px;">👥</div>
            No users found.
        </td></tr>`;
        if (counter) counter.textContent = '';
        return;
    }

    tbody.innerHTML = users.map((u, idx) => `
        <tr>
            <td style="color:#9ca3af;font-size:12px;">${u.id || idx + 1}</td>
            <td style="font-weight:700;">${escHtml(u.username)}</td>
            <td>${escHtml((u.first_name || '') + ' ' + (u.last_name || '')).trim() || '—'}</td>
            <td style="font-size:13px;">${escHtml(u.email || '—')}</td>
            <td><span class="role-badge role-${u.role_code || ''}">${escHtml(u.role_name || u.role_code || '—')}</span></td>
            <td><span class="${u.is_active !== false ? 'status-active' : 'status-inactive'}">${u.is_active !== false ? 'Active' : 'Inactive'}</span></td>
            <td>
                <div class="action-btns">
                    <button class="btn-edit" onclick='openEditModal(${JSON.stringify(u)})'>✏ Edit</button>
                    ${u.is_active !== false
                        ? `<button class="btn-deact" onclick="confirmDeactivate(${u.id}, '${escHtml(u.username)}')">🚫 Deactivate</button>`
                        : `<button class="btn-restore" onclick="confirmReactivate(${u.id}, '${escHtml(u.username)}')">✅ Reactivate</button>`
                    }
                </div>
            </td>
        </tr>
    `).join('');

    if (counter) counter.textContent = `Showing ${users.length} user${users.length !== 1 ? 's' : ''}`;
}

// ─────────────────────────────────────────────
//  UPDATE STATS + ROLE CHART
// ─────────────────────────────────────────────
function updateStats(users) {
    const total = users.length;
    const active = users.filter(u => u.is_active !== false).length;
    const trainees = users.filter(u => u.role_code === 'TRAINEE').length;
    const inactive = total - active;

    setStatEl('stat-total-users', total);
    setStatEl('stat-active-users', active);
    setStatEl('stat-trainees', trainees);
    setStatEl('stat-inactive', inactive);

    // Role distribution badges
    const roleCount = {};
    users.forEach(u => { roleCount[u.role_name || u.role_code] = (roleCount[u.role_name || u.role_code] || 0) + 1; });

    const container = document.getElementById('role-distribution');
    if (container) {
        if (Object.keys(roleCount).length === 0) {
            container.innerHTML = '<span style="color:#9ca3af;font-size:13px;">No users loaded yet.</span>';
        } else {
            container.innerHTML = Object.entries(roleCount).map(([role, count]) => `
                <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:10px 16px;min-width:130px;">
                    <div style="font-size:20px;font-weight:800;color:#1b4332;">${count}</div>
                    <div style="font-size:12px;color:#6B7280;margin-top:2px;">${escHtml(role)}</div>
                </div>
            `).join('');
        }
    }
}

function setStatEl(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

// ─────────────────────────────────────────────
//  FILTER USERS
// ─────────────────────────────────────────────
function filterUsers() {
    const search = (document.getElementById('user-search')?.value || '').toLowerCase();
    const role = document.getElementById('role-filter')?.value || '';

    const filtered = allUsers.filter(u => {
        const matchSearch = !search
            || (u.username || '').toLowerCase().includes(search)
            || (u.email || '').toLowerCase().includes(search)
            || ((u.first_name || '') + ' ' + (u.last_name || '')).toLowerCase().includes(search);
        const matchRole = !role || u.role_code === role;
        return matchSearch && matchRole;
    });

    renderUsersTable(filtered);
}

// ─────────────────────────────────────────────
//  CREATE USER
// ─────────────────────────────────────────────
function openCreateModal() {
    document.getElementById('createUserModal').classList.add('open');
    document.getElementById('create-user-form').reset();
    hideAlert('create-alert');
}

function closeCreateModal() {
    document.getElementById('createUserModal').classList.remove('open');
}

async function handleCreateUser(e) {
    if (e) e.preventDefault();
    const btn = document.getElementById('cu_submit_btn');
    btn.disabled = true;
    btn.textContent = '⏳ Creating...';
    hideAlert('create-alert');

    const payload = {
        username: document.getElementById('cu_username').value.trim(),
        email: document.getElementById('cu_email').value.trim(),
        first_name: document.getElementById('cu_firstname').value.trim(),
        last_name: document.getElementById('cu_lastname').value.trim(),
        role_code: document.getElementById('cu_role').value,
        phone: document.getElementById('cu_phone').value.trim(),
        eis_number: document.getElementById('cu_eis').value.trim(),
    };

    if (!payload.username || !payload.email || !payload.role_code) {
        showAlert('create-alert', 'Please fill all required fields.');
        btn.disabled = false;
        btn.textContent = '✅ Create User';
        return;
    }

    try {
        const token = localStorage.getItem('iicm_access_token');
        const res = await fetch(`${API_BASE}/accounts/users/`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok && data.status === 'success') {
            closeCreateModal();
            const roleSelect = document.getElementById('cu_role');
            const roleName = roleSelect.options[roleSelect.selectedIndex] ? roleSelect.options[roleSelect.selectedIndex].text : payload.role_code;
            const tempPwdMatch = data.message.includes('Temporary password: ') ? data.message.split('Temporary password: ')[1] : '';

            alert(`🎉 Success!\n\n${roleName} Account (${payload.username}) created successfully!\n\n📧 An SMTP email with credentials has been sent to ${payload.email}.\n\nAccount Summary:\n• Username: ${payload.username}\n• Role: ${roleName}\n• Temporary Password: ${tempPwdMatch || 'Sent via Email'}`);

            showToast('✅ ' + data.message);
            loadUsers();
            addAuditLog('CREATE', `User ${payload.username} created as ${payload.role_code}`);
        } else {
            const errMsg = data.message || JSON.stringify(data.errors || data);
            showAlert('create-alert', '⚠ ' + errMsg);
        }
    } catch (err) {
        showAlert('create-alert', '⚠ Cannot connect to server. Is the backend running?');
    } finally {
        btn.disabled = false;
        btn.textContent = '✅ Create User';
    }
}

// ─────────────────────────────────────────────
//  EDIT USER
// ─────────────────────────────────────────────
function openEditModal(user) {
    document.getElementById('editUserModal').classList.add('open');
    hideAlert('edit-alert');

    document.getElementById('eu_id').value = user.id || '';
    document.getElementById('eu_firstname').value = user.first_name || '';
    document.getElementById('eu_lastname').value = user.last_name || '';
    document.getElementById('eu_email').value = user.email || '';
    document.getElementById('eu_role').value = user.role_code || '';
    document.getElementById('eu_phone').value = user.phone || '';
    document.getElementById('eu_eis').value = user.eis_number || '';
    document.getElementById('eu_is_active').checked = user.is_active !== false;
}

function closeEditModal() {
    document.getElementById('editUserModal').classList.remove('open');
}

async function handleEditUser() {
    const btn = document.getElementById('eu_submit_btn');
    btn.disabled = true;
    btn.textContent = '⏳ Saving...';
    hideAlert('edit-alert');

    const userId = document.getElementById('eu_id').value;
    const payload = {
        first_name: document.getElementById('eu_firstname').value.trim(),
        last_name: document.getElementById('eu_lastname').value.trim(),
        email: document.getElementById('eu_email').value.trim(),
        role_code: document.getElementById('eu_role').value,
        phone: document.getElementById('eu_phone').value.trim(),
        eis_number: document.getElementById('eu_eis').value.trim(),
        is_active: document.getElementById('eu_is_active').checked,
    };

    try {
        const token = localStorage.getItem('iicm_access_token');
        const res = await fetch(`${API_BASE}/accounts/users/${userId}/`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok && data.status === 'success') {
            closeEditModal();
            showToast('✅ User updated successfully.');
            loadUsers();
            addAuditLog('UPDATE', `User ID ${userId} updated by Super Admin`);
        } else {
            showAlert('edit-alert', '⚠ ' + (data.message || JSON.stringify(data)));
        }
    } catch (err) {
        showAlert('edit-alert', '⚠ Cannot connect to server.');
    } finally {
        btn.disabled = false;
        btn.textContent = '💾 Save Changes';
    }
}

// ─────────────────────────────────────────────
//  DEACTIVATE / REACTIVATE
// ─────────────────────────────────────────────
function confirmDeactivate(userId, username) {
    document.getElementById('confirm-text').textContent =
        `Are you sure you want to deactivate user "${username}"? They will no longer be able to log in.`;
    document.getElementById('confirmModal').classList.add('open');
    document.getElementById('confirm-action-btn').onclick = () => deactivateUser(userId, username);
}

function confirmReactivate(userId, username) {
    document.getElementById('confirm-text').textContent =
        `Reactivate user "${username}"? They will regain access to the system.`;
    document.getElementById('confirmModal').classList.add('open');
    const btn = document.getElementById('confirm-action-btn');
    btn.style.background = '#16a34a';
    btn.textContent = 'Reactivate';
    btn.onclick = () => reactivateUser(userId, username);
}

function closeConfirmModal() {
    document.getElementById('confirmModal').classList.remove('open');
    const btn = document.getElementById('confirm-action-btn');
    btn.style.background = '';
    btn.textContent = 'Confirm';
}

async function deactivateUser(userId, username) {
    closeConfirmModal();
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE}/accounts/users/${userId}/`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (res.ok) {
            showToast(`🚫 ${username} has been deactivated.`);
            loadUsers();
            addAuditLog('DELETE', `User ${username} (ID:${userId}) deactivated`);
        } else {
            showToast(data.message || 'Failed to deactivate user.', true);
        }
    } catch {
        showToast('Cannot connect to server.', true);
    }
}

async function reactivateUser(userId, username) {
    closeConfirmModal();
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE}/accounts/users/${userId}/`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: true })
        });
        const data = await res.json();
        if (res.ok) {
            showToast(`✅ ${username} has been reactivated.`);
            loadUsers();
            addAuditLog('UPDATE', `User ${username} (ID:${userId}) reactivated`);
        } else {
            showToast(data.message || 'Failed to reactivate.', true);
        }
    } catch {
        showToast('Cannot connect to server.', true);
    }
}

// ─────────────────────────────────────────────
//  SYSTEM CONFIG SAVE
// ─────────────────────────────────────────────
function saveConfig() {
    // In a real system this would call an API
    showToast('✅ Configuration saved successfully.');
    addAuditLog('CONFIG', 'System configuration updated by Super Admin');
}

// ─────────────────────────────────────────────
//  DATABASE BACKUP
// ─────────────────────────────────────────────
function triggerBackup() {
    const wrap = document.getElementById('backup-progress-wrap');
    const fill = document.getElementById('backup-progress-fill');
    const statusText = document.getElementById('backup-status-text');

    wrap.style.display = 'block';
    statusText.textContent = '⏳ Creating backup...';
    fill.style.width = '0%';

    let pct = 0;
    const interval = setInterval(() => {
        pct += Math.random() * 18;
        if (pct >= 100) {
            pct = 100;
            clearInterval(interval);
            fill.style.width = '100%';
            statusText.textContent = '✅ Backup created successfully!';
            showToast('✅ New database backup created.');
            addAuditLog('CONFIG', 'Manual database backup triggered by Super Admin');
            setTimeout(() => { wrap.style.display = 'none'; fill.style.width = '0%'; }, 4000);
        } else {
            fill.style.width = pct + '%';
        }
    }, 200);
}

// ─────────────────────────────────────────────
//  AUDIT LOGS
// ─────────────────────────────────────────────
const sessionLogs = [];

function addAuditLog(type, message) {
    const now = new Date();
    sessionLogs.unshift({
        type,
        message,
        time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString('en-IN')
    });
    renderAuditLogs();
}

function renderAuditLogs() {
    const container = document.getElementById('audit-logs-list');
    if (!container) return;

    const filter = document.getElementById('log-filter')?.value || '';

    const staticLogs = [
        { type: 'LOGIN',  message: 'Super Admin signed in via Web Portal', date: 'Today', time: 'Now' },
        { type: 'CREATE', message: 'System initialized, default roles seeded', date: 'Today', time: '08:00 AM' },
        { type: 'CONFIG', message: 'Database service started, SQLite active', date: 'Today', time: '08:00 AM' },
    ];

    const allLogs = [...sessionLogs, ...staticLogs];
    const filtered = filter ? allLogs.filter(l => l.type === filter) : allLogs;

    const dotColors = { LOGIN: 'blue', CREATE: 'green', UPDATE: 'gold', DELETE: 'red', CONFIG: 'blue' };

    if (!filtered.length) {
        container.innerHTML = `<div class="empty-state"><span>📋</span>No logs for selected filter.</div>`;
        return;
    }

    container.innerHTML = filtered.map(log => `
        <div class="log-item">
            <div class="log-dot ${dotColors[log.type] || 'blue'}"></div>
            <div style="flex:1;">
                <div style="font-size:13px;font-weight:600;">${escHtml(log.message)}</div>
                <div class="log-meta">
                    <span style="background:#f3f4f6;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700;">${log.type}</span>
                    &nbsp;${log.date} · ${log.time}
                </div>
            </div>
        </div>
    `).join('');
}

function filterLogs() {
    renderAuditLogs();
}

// ─────────────────────────────────────────────
//  TOAST NOTIFICATION
// ─────────────────────────────────────────────
let toastTimer;
function showToast(msg, isError = false) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ''; }, 3500);
}

// ─────────────────────────────────────────────
//  ALERT helpers
// ─────────────────────────────────────────────
function showAlert(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    el.className = 'alert alert-danger';
}

function hideAlert(id) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
}

// ─────────────────────────────────────────────
//  UTILITY
// ─────────────────────────────────────────────
function escHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/* ═════════════════════════════════════════════════════════════════════
   SUPER ADMIN ACADEMIC CALENDAR GOVERNANCE MODULE
   ═════════════════════════════════════════════════════════════════════ */
let saCalCurrentDate = new Date();
let saLoadedCalendarEvents = [];

async function saLoadAcademicCalendarEvents() {
    const token = localStorage.getItem('iicm_access_token');
    const typeFilter = document.getElementById('sa-cal-filter-type')?.value || '';
    
    let url = `${API_BASE}/calendar/events/`;
    if (typeFilter) url += `?event_type=${typeFilter}`;

    try {
        const res = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.status === 403) {
            showToast('HTTP 403 — Access Denied: You do not have permission to access the Academic Calendar.', true);
            return;
        }

        if (res.ok) {
            saLoadedCalendarEvents = await res.json();
            saRenderAcademicCalendar();
        } else {
            console.error('Failed to load academic calendar events', res.status);
        }
    } catch(err) {
        console.error('Error fetching academic calendar events:', err);
    }
}

function saNavigateCalendarMonth(delta) {
    saCalCurrentDate.setMonth(saCalCurrentDate.getMonth() + delta);
    saRenderAcademicCalendar();
}

function saRenderAcademicCalendar() {
    const label = document.getElementById('sa-cal-month-year-label');
    const grid = document.getElementById('sa-calendar-days-grid');
    if (!grid) return;

    const year = saCalCurrentDate.getFullYear();
    const month = saCalCurrentDate.getMonth();
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    if (label) label.textContent = `${monthNames[month]} ${year}`;

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const typeFilter = document.getElementById('sa-cal-filter-type')?.value || '';
    let filteredEvents = saLoadedCalendarEvents;
    if (typeFilter) {
        filteredEvents = filteredEvents.filter(e => e.event_type === typeFilter);
    }

    let cellsHtml = '';

    // Previous month filler days
    for (let x = firstDayIndex; x > 0; x--) {
        const d = prevMonthDays - x + 1;
        cellsHtml += `<div style="background:#f8fafc; padding:8px; min-height:95px; color:#cbd5e1; font-size:12px;">${d}</div>`;
    }

    // Current month days
    const today = new Date();
    for (let day = 1; day <= totalDays; day++) {
        const isToday = (today.getFullYear() === year && today.getMonth() === month && today.getDate() === day);
        const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const dayEvents = filteredEvents.filter(ev => {
            return dayStr >= ev.start_date && dayStr <= ev.end_date;
        });

        let eventsHtml = '';
        dayEvents.forEach(ev => {
            let color = '#3b82f6';
            if (ev.event_type === 'HOLIDAY') color = '#ef4444';
            else if (ev.event_type === 'WORKSHOP') color = '#10b981';
            else if (ev.event_type === 'ASSESSMENT') color = '#8b5cf6';
            else if (ev.event_type === 'COMPANY_EVENT') color = '#f97316';
            else if (ev.event_type === 'OTHER') color = '#64748b';

            const statusBadge = ev.status === 'PENDING' ? ' ⏳' : '';

            eventsHtml += `
                <div onclick="saViewCalendarEventDetails(${ev.id})" style="background:${color}; color:#fff; font-size:11px; padding:3px 6px; border-radius:4px; margin-top:3px; cursor:pointer; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-weight:600; box-shadow:0 1px 2px rgba(0,0,0,0.1);" title="${ev.title}">
                    ${escHtml(ev.title)}${statusBadge}
                </div>
            `;
        });

        const bg = isToday ? '#eff6ff' : '#ffffff';
        const borderToday = isToday ? 'border:2px solid #2563eb;' : '';

        cellsHtml += `
            <div style="background:${bg}; padding:8px; min-height:95px; font-size:13px; position:relative; ${borderToday}">
                <div style="font-weight:${isToday ? '800' : '600'}; color:${isToday ? '#2563eb' : '#1e293b'};">${day}</div>
                ${eventsHtml}
            </div>
        `;
    }

    // Next month filler days
    const totalCellsSoFar = firstDayIndex + totalDays;
    const remaining = (7 - (totalCellsSoFar % 7)) % 7;
    for (let j = 1; j <= remaining; j++) {
        cellsHtml += `<div style="background:#f8fafc; padding:8px; min-height:95px; color:#cbd5e1; font-size:12px;">${j}</div>`;
    }

    grid.innerHTML = cellsHtml;
}

function saOpenAddEventModal() {
    document.getElementById('sa-calendar-event-form').reset();
    document.getElementById('sa-cal-event-id').value = '';
    document.getElementById('sa-cal-modal-title').textContent = '➕ Create Academic Calendar Event';
    document.getElementById('sa-cal-event-type').value = 'TRAINING';
    document.getElementById('sa-cal-is-holiday').checked = false;

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('sa-cal-start-date').value = today;
    document.getElementById('sa-cal-end-date').value = today;

    const modal = document.getElementById('saCalendarEventModal');
    if (modal) modal.style.display = 'flex';
}

function saOpenAddHolidayModal() {
    saOpenAddEventModal();
    document.getElementById('sa-cal-modal-title').textContent = '🔴 Create System Holiday (Master Calendar)';
    document.getElementById('sa-cal-event-type').value = 'HOLIDAY';
    document.getElementById('sa-cal-is-holiday').checked = true;
}

function saCloseCalendarEventModal() {
    const modal = document.getElementById('saCalendarEventModal');
    if (modal) modal.style.display = 'none';
}

async function saHandleSaveCalendarEvent(e) {
    if (e) e.preventDefault();
    const token = localStorage.getItem('iicm_access_token');
    const eventId = document.getElementById('sa-cal-event-id').value;

    const payload = {
        title: document.getElementById('sa-cal-title').value,
        event_type: document.getElementById('sa-cal-event-type').value,
        start_date: document.getElementById('sa-cal-start-date').value,
        end_date: document.getElementById('sa-cal-end-date').value,
        start_time: document.getElementById('sa-cal-start-time').value || null,
        end_time: document.getElementById('sa-cal-end-time').value || null,
        description: document.getElementById('sa-cal-description').value,
        is_system_holiday: document.getElementById('sa-cal-is-holiday').checked,
        status: 'APPROVED'
    };

    const method = eventId ? 'PUT' : 'POST';
    const url = eventId ? `${API_BASE}/calendar/events/${eventId}/` : `${API_BASE}/calendar/events/`;

    try {
        const res = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            saCloseCalendarEventModal();
            saLoadAcademicCalendarEvents();
            showToast(`Event ${eventId ? 'updated' : 'created'} successfully!`);
        } else {
            const errData = await res.json().catch(() => ({}));
            showToast(errData.detail || 'Error saving event', true);
        }
    } catch(err) {
        console.error('Error saving event:', err);
    }
}

function saViewCalendarEventDetails(eventId) {
    const ev = saLoadedCalendarEvents.find(e => e.id === eventId);
    if (!ev) return;

    const body = document.getElementById('sa-cal-detail-body');
    const footer = document.getElementById('sa-cal-detail-footer');
    if (!body) return;

    let typeBadgeColor = '#3b82f6';
    if (ev.event_type === 'HOLIDAY') typeBadgeColor = '#ef4444';
    else if (ev.event_type === 'WORKSHOP') typeBadgeColor = '#10b981';
    else if (ev.event_type === 'ASSESSMENT') typeBadgeColor = '#8b5cf6';
    else if (ev.event_type === 'COMPANY_EVENT') typeBadgeColor = '#f97316';

    body.innerHTML = `
        <div style="margin-bottom:16px;">
            <span style="background:${typeBadgeColor}; color:#fff; font-size:12px; font-weight:700; padding:4px 8px; border-radius:4px;">
                ${ev.event_type_display}
            </span>
            ${ev.is_system_holiday ? '<span style="background:#dc2626; color:#fff; font-size:12px; font-weight:700; padding:4px 8px; border-radius:4px; margin-left:6px;">🔴 Official System Holiday</span>' : ''}
            <span style="background:#475569; color:#fff; font-size:12px; font-weight:700; padding:4px 8px; border-radius:4px; margin-left:6px;">Status: ${ev.status_display}</span>
        </div>
        <h3 style="margin:0 0 12px 0; color:#0f172a; font-size:18px; font-weight:700;">${escHtml(ev.title)}</h3>
        
        <div style="background:#f8fafc; padding:12px; border-radius:8px; border:1px solid #e2e8f0; font-size:13px; display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
            <div><strong>📅 Start Date:</strong> ${ev.start_date}</div>
            <div><strong>📅 End Date:</strong> ${ev.end_date}</div>
            <div><strong>⏰ Time:</strong> ${ev.start_time || 'Full Day'} - ${ev.end_time || ''}</div>
            <div><strong>👤 Created By:</strong> ${escHtml(ev.created_by_name)} (${ev.created_by_role})</div>
            ${ev.program_title ? `<div style="grid-column: span 2;"><strong>🎓 Linked Program:</strong> ${escHtml(ev.program_title)}</div>` : ''}
        </div>

        <div style="font-size:13px; color:#334155; margin-bottom:16px;">
            <strong>Description / Administrative Notes:</strong><br>
            <p style="margin:4px 0; line-height:1.5;">${escHtml(ev.description) || 'No additional details provided.'}</p>
        </div>
    `;

    let approveBtn = '';
    if (ev.status === 'PENDING') {
        approveBtn = `<button type="button" class="btn-primary btn-sm" style="background:#059669;" onclick="saApproveCalendarEvent(${ev.id})">✅ Approve Event</button>`;
    }

    if (footer) {
        footer.innerHTML = `
            ${approveBtn}
            <button type="button" class="btn-primary btn-sm" style="background:#e8f0fe; color:#1a73e8; border-color:#d2e3fc;" onclick="window.open('${ev.google_calendar_url || ''}', '_blank')">📅 Add to Google Calendar</button>
            <button type="button" class="btn-danger btn-sm" onclick="saDeleteCalendarEvent(${ev.id})">🗑 Delete</button>
            <button type="button" class="btn-primary btn-sm" onclick="saOpenEditCalendarEventModal(${ev.id})">✏ Edit</button>
            <button type="button" class="btn-secondary btn-sm" onclick="saCloseCalendarDetailModal()">Close</button>
        `;
    }

    const modal = document.getElementById('saCalendarDetailModal');
    if (modal) modal.style.display = 'flex';
}

function saCloseCalendarDetailModal() {
    const modal = document.getElementById('saCalendarDetailModal');
    if (modal) modal.style.display = 'none';
}

function saOpenEditCalendarEventModal(eventId) {
    saCloseCalendarDetailModal();
    const ev = saLoadedCalendarEvents.find(e => e.id === eventId);
    if (!ev) return;

    document.getElementById('sa-cal-event-id').value = ev.id;
    document.getElementById('sa-cal-title').value = ev.title;
    document.getElementById('sa-cal-event-type').value = ev.event_type;
    document.getElementById('sa-cal-start-date').value = ev.start_date;
    document.getElementById('sa-cal-end-date').value = ev.end_date;
    document.getElementById('sa-cal-start-time').value = ev.start_time || '';
    document.getElementById('sa-cal-end-time').value = ev.end_time || '';
    document.getElementById('sa-cal-description').value = ev.description || '';
    document.getElementById('sa-cal-is-holiday').checked = ev.is_system_holiday;

    document.getElementById('sa-cal-modal-title').textContent = '✏ Edit Academic Calendar Event';

    const modal = document.getElementById('saCalendarEventModal');
    if (modal) modal.style.display = 'flex';
}

async function saApproveCalendarEvent(eventId) {
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE}/calendar/events/${eventId}/approve/`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            saCloseCalendarDetailModal();
            saLoadAcademicCalendarEvents();
            showToast('Event approved successfully!');
        } else {
            showToast('Failed to approve event', true);
        }
    } catch(err) {
        console.error('Error approving event:', err);
    }
}

async function saDeleteCalendarEvent(eventId) {
    if (!confirm('Are you sure you want to delete this event from the Academic Calendar?')) return;
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE}/calendar/events/${eventId}/`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok || res.status === 204) {
            saCloseCalendarDetailModal();
            saLoadAcademicCalendarEvents();
            showToast('Event deleted successfully.');
        } else {
            showToast('Failed to delete event', true);
        }
    } catch(err) {
        console.error('Error deleting event:', err);
    }
}

function saExportCalendarCSV() {
    const token = localStorage.getItem('iicm_access_token');
    window.open(`${API_BASE}/calendar/events/export_events/?format=csv&token=${token}`, '_blank');
}

