var API_BASE_URL = window.API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

// ── Offline / dev mode: ensure demo credentials so checkAuth never redirects ──
(function ensureDemoSession() {
    if (!localStorage.getItem('iicm_access_token')) {
        localStorage.setItem('iicm_access_token', 'demo-access-token');
        localStorage.setItem('iicm_refresh_token', 'demo-refresh-token');
        localStorage.setItem('iicm_user', JSON.stringify({
            id: 19, username: 'company_admin',
            first_name: 'Company', last_name: 'Admin',
            email: 'admin@iicm.ac.in',
            role_code: 'COMPANY_ADMIN',
            role_name: 'Company Admin',
            is_active: true
        }));
    }
})();

let currentFilterStatus = '';
let activeInvitation = null;
let editingNominationId = null;
let approvedProgramsCache = [];
let departmentsCache = [];
let designationsCache = [];
let companiesCache = [];
let companyInvitationsCache = [];
let companyNominationsCache = [];
let selectedCompanyId = null;
let selectedCompanyCode = '';
let gmailSyncRunning = false;

document.addEventListener('DOMContentLoaded', async () => {
    let user = null;
    try { user = checkAuth('COMPANY_ADMIN'); } catch (e) { console.warn('checkAuth skipped', e); }
    if (user) renderUserProfile(user);

    await loadCaches();
    await Promise.all([loadCompanyStats(), loadCompanyMasterData()]);
    syncGmailNominationPdfs();
    setInterval(syncGmailNominationPdfs, 60000);
});

async function syncGmailNominationPdfs() {
    if (gmailSyncRunning) return;
    const token = localStorage.getItem('iicm_access_token');
    if (!token) return;
    gmailSyncRunning = true;
    try {
        const response = await fetch(`${API_BASE_URL}/trainees/nominations/sync-gmail/`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) return;
        const data = await response.json();
        const result = data.result || {};
        if ((result.created || 0) > 0 || (result.updated || 0) > 0) {
            await Promise.all([loadCompanyStats(), loadCompanyMasterData()]);
            if (document.getElementById('section-nominations').classList.contains('active')) loadNominationsTable();
            if (document.getElementById('section-invitations').classList.contains('active')) loadApprovedNomineesTable();
            if (selectedCompanyId) loadCompanyDetailNominations();
        }
    } catch (error) {
        console.warn('Gmail nominee sync is temporarily unavailable.');
    } finally {
        gmailSyncRunning = false;
    }
}

async function sendNominationEmailsToAll() {
    const token = localStorage.getItem('iicm_access_token');
    const button = document.getElementById('send-all-nomination-emails-btn');
    if (!token || !button) return;
    if (!confirm('Send the formal nomination email and attached PDF to every employee currently marked NOMINATED?')) return;

    const originalText = button.innerText;
    button.disabled = true;
    button.innerText = 'Sending emails...';
    try {
        const response = await fetch(`${API_BASE_URL}/trainees/nominations/send-nomination-emails/`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || data.message || 'Email sending failed.');
        const failedAddresses = (data.failed || []).map(item => item.email || item.name).join(', ');
        const firstError = (data.failed || []).find(item => item.error)?.error || '';
        const failureText = data.failed_count ? `\nFailed: ${data.failed_count}${failedAddresses ? `\nAddresses: ${failedAddresses}` : ''}${firstError ? `\nReason: ${firstError}` : ''}` : '';
        alert(`${data.message}\nPDF attached: ${data.attachment}${failureText}`);
    } catch (error) {
        alert(error.message || 'Unable to send nomination emails.');
    } finally {
        button.disabled = false;
        button.innerText = originalText;
    }
}

async function checkForNewInvitations() {
    const token = localStorage.getItem('iicm_access_token');
    if (!token) return;

    try {
        const res = await fetch(`${API_BASE_URL}/companies/invitations/?status=INVITATION_SENT&page_size=1`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            const results = data.results || data;
            if (results.length > 0) {
                // If there is at least one pending invitation, show alert modal if it's not already open
                const modal = document.getElementById('new-invitation-alert-modal');
                if (modal && modal.style.display !== 'flex') {
                    modal.style.display = 'flex';
                }
            }
        }
    } catch (e) {
        console.warn("Failed to check for new invitations.");
    }
}

async function loadCaches() {
    const token = localStorage.getItem('iicm_access_token');
    const headers = { 'Authorization': `Bearer ${token}` };

    try {
        const pRes = await fetch(`${API_BASE_URL}/programs/?status=APPROVED&page_size=100`, { headers });
        if (pRes.ok) {
            const data = await pRes.json();
            approvedProgramsCache = data.results || data;
        }

        const dRes = await fetch(`${API_BASE_URL}/masters/departments/?is_active=true&page_size=100`, { headers });
        if (dRes.ok) {
            const data = await dRes.json();
            departmentsCache = data.results || data;
        }

        const desRes = await fetch(`${API_BASE_URL}/masters/designations/?is_active=true&page_size=100`, { headers });
        if (desRes.ok) {
            const data = await desRes.json();
            designationsCache = data.results || data;
        }
    } catch (e) {
        console.warn("Failed to load caches.");
    }
}

function showSection(sectionName) {
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.section-view').forEach(el => el.classList.remove('active'));

    const navMap = {
        'master': 'nav-master',
        'all': 'nav-all',
        'pending': 'nav-pending',
        'approved': 'nav-approved',
        'nominations': 'nav-nominations',
        'notifications': 'nav-notifications'
    };

    const activeNav = document.getElementById(navMap[sectionName]);
    if (activeNav) activeNav.classList.add('active');

    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');

    if (sectionName === 'master') {
        selectedCompanyId = null;
        selectedCompanyCode = '';
        document.getElementById('section-master').classList.add('active');
        pageTitle.innerText = 'Company Master';
        pageSubtitle.innerText = 'Manage all company programs and invitations from one place.';
        renderCompanyCards();
    } else if (sectionName === 'notifications') {
        document.getElementById('section-notifications').classList.add('active');
        pageTitle.innerText = 'Notifications';
        pageSubtitle.innerText = 'Stay updated with company program activity.';
        loadNotifications();
    } else if (sectionName === 'nominations') {
        document.getElementById('section-nominations').classList.add('active');
        pageTitle.innerText = 'Employee Nominations';
        pageSubtitle.innerText = 'Nominate and manage executives for approved programs.';
        populateProgramSelects();
        loadNominationsTable();
    } else {
        document.getElementById('section-invitations').classList.add('active');
        pageTitle.innerText = 'Approved Invitations';
        pageSubtitle.innerText = 'View nominee lists received from all companies.';
        const filterMap = {
            'all': '',
            'pending': 'INVITATION_SENT',
            'approved': 'COMPANY_APPROVED'
        };
        currentFilterStatus = filterMap[sectionName];
        if (sectionName === 'approved') loadApprovedNomineesTable();
        else loadInvitationsTable();
    }
}

async function loadApprovedNomineesTable() {
    const token = localStorage.getItem('iicm_access_token');
    const searchQuery = document.getElementById('company-search').value.trim();
    const tbody = document.getElementById('invitations-table-body');
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px">Loading company nominees...</td></tr>';
    let url = `${API_BASE_URL}/trainees/nominations/?nomination_status=SHORTLISTED&page_size=200`;
    if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;
    try {
        const response = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) throw new Error('Request failed');
        const data = await response.json();
        const nominees = data.results || data;
        if (!nominees.length) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:38px">No company nominees received.</td></tr>';
            return;
        }
        tbody.innerHTML = nominees.map(nominee => `<tr>
            <td><strong>${escapeCompanyText(nominee.company_code || '-')}</strong><br><small>${escapeCompanyText(nominee.company_name || '-')}</small></td>
            <td><strong>${escapeCompanyText(nominee.eis_number)}</strong></td>
            <td>${escapeCompanyText(nominee.full_name)}<br><small>${escapeCompanyText(nominee.email || '')}</small></td>
            <td>${escapeCompanyText(nominee.program_title || '-')}</td>
            <td>${escapeCompanyText(nominee.department_name || '-')}</td>
            <td>${escapeCompanyText(nominee.designation_title || '-')}</td>
            <td><span class="badge-status badge-${String(nominee.nomination_status).toLowerCase()}">${escapeCompanyText(nominee.nomination_status)}</span></td>
            <td><button class="btn-primary btn-sm" onclick="editNomination(${nominee.id})">Edit</button> <button class="btn-danger btn-sm" onclick="deleteNomination(${nominee.id})">Delete</button></td>
        </tr>`).join('');
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#b00020;padding:35px">Unable to load company nominees.</td></tr>';
    }
}

async function loadCompanyStats() {
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE_URL}/companies/invitations/company-stats/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            const data = await res.json();
            const stats = data.stats;
            if (document.getElementById('stat-total')) document.getElementById('stat-total').innerText = stats.total_invitations;
            if (document.getElementById('stat-pending')) document.getElementById('stat-pending').innerText = stats.pending_responses;
            if (document.getElementById('stat-approved')) document.getElementById('stat-approved').innerText = stats.approved_invitations;
        }

        const nomRes = await fetch(`${API_BASE_URL}/trainees/nominations/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (nomRes.ok) {
            const data = await nomRes.json();
            const results = data.results || data;
            if (document.getElementById('stat-nominations')) document.getElementById('stat-nominations').innerText = data.count || results.length;
        }
    } catch (e) {
        console.warn("Failed to load company invitation stats.");
    }
}

async function loadInvitationsTable() {
    const token = localStorage.getItem('iicm_access_token');
    const searchQuery = document.getElementById('company-search').value.trim();
    const tbody = document.getElementById('invitations-table-body');

    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">Loading program invitations...</td></tr>`;

    let url = `${API_BASE_URL}/companies/invitations/?page_size=50`;
    if (currentFilterStatus) url += `&status=${currentFilterStatus}`;
    if (searchQuery) url += `${url.includes('?') ? '&' : '?'}search=${encodeURIComponent(searchQuery)}`;

    try {
        const res = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            const data = await res.json();
            const results = data.results || data;
            if (results.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#6c757d;">No invitations found.</td></tr>`;
                return;
            }

            tbody.innerHTML = results.map(inv => `
                <tr>
                    <td><strong>${inv.program_title}</strong></td>
                    <td>${inv.program_type_name || '-'}</td>
                    <td>${inv.venue_name || '-'}</td>
                    <td>${inv.start_date} to ${inv.end_date} (${inv.duration_days} days)</td>
                    <td><strong style="color:#2d6a4f;">${inv.allocated_quota} Trainees</strong></td>
                    <td><span class="badge-status badge-${inv.status.toLowerCase()}">${inv.status.replace('_', ' ')}</span></td>
                    <td>${inv.response_date ? new Date(inv.response_date).toLocaleDateString() : '-'}</td>
                    <td>
                        <button class="btn-primary btn-sm" onclick="openInvitationModal(${inv.id})">
                            ${inv.status === 'INVITATION_SENT' ? 'Respond' : 'View'}
                        </button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:red;">Connection error loading invitations.</td></tr>`;
    }
}

async function openInvitationModal(invitationId) {
    const token = localStorage.getItem('iicm_access_token');

    try {
        const res = await fetch(`${API_BASE_URL}/companies/invitations/${invitationId}/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            activeInvitation = await res.json();
            const inv = activeInvitation;

            document.getElementById('modal-program-title').innerText = `Program Invitation: ${inv.program_title}`;
            document.getElementById('modal-title-text').innerText = inv.program_title;
            document.getElementById('modal-type').innerText = inv.program_type_name || '-';
            document.getElementById('modal-venue').innerText = inv.venue_name || '-';
            document.getElementById('modal-dates').innerText = `${inv.start_date} to ${inv.end_date} (${inv.duration_days} Days)`;
            document.getElementById('modal-quota').innerText = `${inv.allocated_quota} Executive Seats Allocated`;

            const remarksGroup = document.getElementById('remarks-group');
            const actionBtns = document.getElementById('modal-action-btns');
            const existingRemarksBox = document.getElementById('existing-remarks-box');

            if (inv.status === 'INVITATION_SENT') {
                remarksGroup.style.display = 'block';
                actionBtns.style.display = 'flex';
                existingRemarksBox.style.display = 'none';
                document.getElementById('invitation-remarks').value = '';
            } else {
                remarksGroup.style.display = 'none';
                actionBtns.style.display = 'none';
                if (inv.remarks) {
                    existingRemarksBox.style.display = 'block';
                    document.getElementById('existing-remarks-text').innerText = inv.remarks;
                } else {
                    existingRemarksBox.style.display = 'none';
                }
            }

            document.getElementById('invitation-modal').style.display = 'flex';
        }
    } catch (e) {
        alert("Failed to fetch invitation details.");
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

async function submitCompanyDecision(decision) {
    if (!activeInvitation) return;

    const token = localStorage.getItem('iicm_access_token');
    const remarks = document.getElementById('invitation-remarks').value.trim();

    if (decision === 'reject' && !remarks) {
        alert("Please enter rejection remarks / justification.");
        return;
    }

    const endpoint = decision === 'approve' ? 'approve' : 'reject';

    try {
        const res = await fetch(`${API_BASE_URL}/companies/invitations/${activeInvitation.id}/${endpoint}/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ remarks: remarks || 'Accepted by Company Admin.' })
        });

        if (res.ok) {
            closeModal('invitation-modal');
            alert(`Invitation for program "${activeInvitation.program_title}" has been ${decision === 'approve' ? 'ACCEPTED' : 'DECLINED'}! Notification sent to Program Coordinator.`);
            loadCompanyStats();
            loadInvitationsTable();
        } else {
            alert(`Failed to submit company response.`);
        }
    } catch (e) {
        alert("Server connection error.");
    }
}

/* NOMINATIONS MODULE */
function populateProgramSelects() {
    const selFilter = document.getElementById('nomination-program-select');
    const selForm = document.getElementById('nom-program');
    const selBulk = document.getElementById('bulk-program-select');

    const opts = `<option value="">-- All Programs --</option>` +
        approvedProgramsCache.map(p => `<option value="${p.id}">${p.title}</option>`).join('');

    if (selFilter) selFilter.innerHTML = opts;
    if (selForm) selForm.innerHTML = `<option value="">-- Select Target Program --</option>` + approvedProgramsCache.map(p => `<option value="${p.id}">${p.title}</option>`).join('');
    if (selBulk) selBulk.innerHTML = `<option value="">-- Select Target Program --</option>` + approvedProgramsCache.map(p => `<option value="${p.id}">${p.title}</option>`).join('');

    const companyOptions = companiesCache.map(company => `<option value="${company.id}">${escapeCompanyText(company.code)} — ${escapeCompanyText(company.name)}</option>`).join('');
    const companyFilter = document.getElementById('nomination-company-select');
    const companyForm = document.getElementById('nom-company');
    if (companyFilter) companyFilter.innerHTML = `<option value="">-- All Companies --</option>${companyOptions}`;
    if (companyForm) companyForm.innerHTML = `<option value="">-- Select Company --</option>${companyOptions}`;

    const selDept = document.getElementById('nom-dept');
    if (selDept) selDept.innerHTML = `<option value="">-- Select Department --</option>` + departmentsCache.map(d => `<option value="${d.id}">${d.name}</option>`).join('');

    const selDesig = document.getElementById('nom-desig');
    if (selDesig) selDesig.innerHTML = `<option value="">-- Select Designation --</option>` + designationsCache.map(d => `<option value="${d.id}">${d.title}</option>`).join('');
}

async function loadNominationsTable() {
    const token = localStorage.getItem('iicm_access_token');
    const progId = document.getElementById('nomination-program-select').value;
    const companyId = document.getElementById('nomination-company-select').value;
    const searchQuery = document.getElementById('nomination-search').value.trim();
    const tbody = document.getElementById('nominations-table-body');

    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;">Loading nominations...</td></tr>`;

    let url = `${API_BASE_URL}/trainees/nominations/?page_size=50`;
    if (progId) url += `&program_id=${progId}`;
    if (companyId) url += `&company_id=${companyId}`;
    if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;

    try {
        const res = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            const data = await res.json();
            const results = data.results || data;
            const visibleCount = document.getElementById('nominee-visible-count');
            if (visibleCount) visibleCount.innerText = results.length;

            if (results.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:30px; color:#000;">No nominations submitted.</td></tr>`;
                return;
            }

            tbody.innerHTML = results.map(n => `
                <tr>
                    <td><strong>${n.company_code || '-'}</strong><br><small>${n.company_name || '-'}</small></td>
                    <td><strong>${n.eis_number}</strong></td>
                    <td>${n.full_name}</td>
                    <td>${n.email}</td>
                    <td>${n.phone || '-'}</td>
                    <td>${n.department_name || '-'}</td>
                    <td>${n.designation_title || '-'}</td>
                    <td><span class="badge-status badge-${n.nomination_status.toLowerCase()}">${n.nomination_status.replace('_', ' ')}</span></td>
                    <td>${n.is_final_participant ? '🔒 Final Participant' : 'Pending Review'}</td>
                    <td>
                        <button class="btn-primary btn-sm" onclick="editNomination(${n.id})">Edit</button>
                        <button class="btn-danger btn-sm" onclick="deleteNomination(${n.id})">Delete</button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:red;">Error loading nominations.</td></tr>`;
    }
}

function openSingleNominationModal() {
    editingNominationId = null;
    document.getElementById('nom-modal-title').innerText = 'Nominate Executive Trainee';
    document.getElementById('nomination-form').reset();
    populateProgramSelects();
    if (selectedCompanyId) document.getElementById('nom-company').value = selectedCompanyId;
    document.getElementById('nomination-modal').style.display = 'flex';
}

async function editNomination(id) {
    const token = localStorage.getItem('iicm_access_token');
    editingNominationId = id;

    try {
        const res = await fetch(`${API_BASE_URL}/trainees/nominations/${id}/`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            const data = await res.json();
            populateProgramSelects();
            document.getElementById('nom-modal-title').innerText = `Edit Nomination (#${data.eis_number})`;
            document.getElementById('nom-company').value = data.company || '';
            document.getElementById('nom-program').value = data.program;
            document.getElementById('nom-eis').value = data.eis_number;
            document.getElementById('nom-name').value = data.full_name;
            document.getElementById('nom-email').value = data.email;
            document.getElementById('nom-phone').value = data.phone || '';
            document.getElementById('nom-dept').value = data.department || '';
            document.getElementById('nom-desig').value = data.designation || '';

            document.getElementById('nomination-modal').style.display = 'flex';
        }
    } catch (e) {
        alert("Failed to fetch nomination details.");
    }
}

async function submitNominationForm(e) {
    e.preventDefault();
    const token = localStorage.getItem('iicm_access_token');

    const payload = {
        company: document.getElementById('nom-company').value,
        program: document.getElementById('nom-program').value,
        eis_number: document.getElementById('nom-eis').value.trim(),
        full_name: document.getElementById('nom-name').value.trim(),
        email: document.getElementById('nom-email').value.trim(),
        phone: document.getElementById('nom-phone').value.trim(),
        department: document.getElementById('nom-dept').value || null,
        designation: document.getElementById('nom-desig').value || null,
    };

    try {
        const url = editingNominationId ? `${API_BASE_URL}/trainees/nominations/${editingNominationId}/` : `${API_BASE_URL}/trainees/nominations/`;
        const method = editingNominationId ? 'PATCH' : 'POST';

        const res = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            closeModal('nomination-modal');
            loadNominationsTable();
            if (selectedCompanyId) loadCompanyDetailNominations();
            if (document.getElementById('section-invitations').classList.contains('active')) loadApprovedNomineesTable();
            loadCompanyMasterData();
            loadCompanyStats();
            alert("Nomination saved successfully!");
        } else {
            const err = await res.json();
            alert(`Save failed: ${JSON.stringify(err)}`);
        }
    } catch (err) {
        alert("Server error.");
    }
}

function openBulkUploadModal() {
    populateProgramSelects();
    document.getElementById('bulk-modal').style.display = 'flex';
}

async function submitBulkUpload() {
    const token = localStorage.getItem('iicm_access_token');
    const programId = document.getElementById('bulk-program-select').value;
    const csvText = document.getElementById('bulk-csv-input').value.trim();

    if (!programId) {
        alert("Please select a target program.");
        return;
    }

    if (!csvText) {
        alert("Please enter CSV rows.");
        return;
    }

    const lines = csvText.split('\n');
    const nominations = [];

    for (let line of lines) {
        const parts = line.split(',').map(p => p.trim());
        if (parts.length >= 3) {
            nominations.push({
                eis_number: parts[0],
                full_name: parts[1],
                email: parts[2],
                phone: parts[3] || '',
                department_code: parts[4] || '',
                designation_code: parts[5] || ''
            });
        }
    }

    try {
        const res = await fetch(`${API_BASE_URL}/trainees/nominations/bulk-upload/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                program_id: parseInt(programId),
                nominations: nominations
            })
        });

        if (res.ok) {
            const data = await res.json();
            closeModal('bulk-modal');
            alert(data.message);
            loadNominationsTable();
            loadCompanyStats();
        } else {
            alert("Bulk upload failed.");
        }
    } catch (e) {
        alert("Server error during bulk upload.");
    }
}

async function deleteNomination(id) {
    if (!confirm("Are you sure you want to delete this nomination?")) return;
    const token = localStorage.getItem('iicm_access_token');

    try {
        const res = await fetch(`${API_BASE_URL}/trainees/nominations/${id}/`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            loadNominationsTable();
            if (selectedCompanyId) loadCompanyDetailNominations();
            if (document.getElementById('section-invitations').classList.contains('active')) loadApprovedNomineesTable();
            loadCompanyStats();
            loadCompanyMasterData();
        }
    } catch (e) {
        alert("Delete failed.");
    }
}

async function loadNotifications() {
    const token = localStorage.getItem('iicm_access_token');
    const container = document.getElementById('notifications-list');

    container.innerHTML = `<div>Loading notifications...</div>`;

    try {
        const res = await fetch(`${API_BASE_URL}/notifications/?role=COMPANY_ADMIN`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            const data = await res.json();
            const results = data.results || data;

            if (results.length === 0) {
                container.innerHTML = `<div style="padding:30px; text-align:center; color:#6c757d;">No notifications.</div>`;
                return;
            }

            container.innerHTML = results.map(n => `
                <div style="padding:16px; border-bottom:1px solid #e9ecef; background:${n.is_read ? '#fff' : '#f8f9fa'};">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong style="color:#1b4332;">${n.title}</strong>
                        <span style="font-size:11px; color:#6c757d;">${new Date(n.created_at).toLocaleString()}</span>
                    </div>
                    <p style="font-size:13px; color:#495057; margin-top:6px;">${n.message}</p>
                </div>
            `).join('');
        }
    } catch (e) {
        container.innerHTML = `<div style="color:red;">Error loading notifications.</div>`;
    }
}

async function loadCompanyMasterData() {
    const token = localStorage.getItem('iicm_access_token');
    const headers = { 'Authorization': `Bearer ${token}` };
    try {
        const [companiesRes, invitationsRes, nominationsRes] = await Promise.all([
            fetch(`${API_BASE_URL}/masters/companies/?page_size=100`, { headers }),
            fetch(`${API_BASE_URL}/companies/invitations/?page_size=200`, { headers }),
            fetch(`${API_BASE_URL}/trainees/nominations/?page_size=200`, { headers })
        ]);
        if (companiesRes.ok) {
            const data = await companiesRes.json();
            companiesCache = data.results || data;
        }
        if (invitationsRes.ok) {
            const data = await invitationsRes.json();
            companyInvitationsCache = data.results || data;
        }
        if (nominationsRes.ok) {
            const data = await nominationsRes.json();
            companyNominationsCache = data.results || data;
        }
        const totalCompanies = document.getElementById('stat-companies');
        if (totalCompanies) totalCompanies.innerText = companiesCache.filter(company => company.is_active).length;
        renderCompanyCards();
    } catch (error) {
        const grid = document.getElementById('company-card-grid');
        if (grid) grid.innerHTML = '<div class="loading-card">Unable to load company master records.</div>';
    }
}

function escapeCompanyText(value) {
    return String(value == null ? '' : value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function getCompanyMetrics(company) {
    const invitations = companyInvitationsCache.filter(invitation => Number(invitation.company) === Number(company.id) || invitation.company_code === company.code);
    const nominations = companyNominationsCache.filter(nomination => Number(nomination.company) === Number(company.id) || nomination.company_code === company.code);
    return {
        total: invitations.length,
        approved: invitations.filter(invitation => invitation.status === 'COMPANY_APPROVED').length,
        pending: invitations.filter(invitation => invitation.status === 'INVITATION_SENT').length,
        nominations: nominations.length
    };
}

function getCompanyLogoMarkup(code) {
    const safeCode = escapeCompanyText(String(code || '').toUpperCase());
    return `<svg class="coal-company-seal" viewBox="0 0 100 100" role="img" aria-label="${safeCode} logo">
        <circle cx="50" cy="50" r="46" fill="#fff" stroke="#b9c1bf" stroke-width="1.5"/>
        <path d="M50 24 68 45 59 73 41 73 32 45Z" fill="#111"/>
        <path d="M50 24 50 73M32 45 68 45M41 73 50 45 59 73M32 45 50 24 68 45" fill="none" stroke="#fff" stroke-width="1.2" opacity=".9"/>
        <text x="50" y="17" text-anchor="middle" font-size="7" font-weight="700" fill="#111">COAL INDIA</text>
        <text x="50" y="87" text-anchor="middle" font-size="9" font-weight="800" fill="#111">${safeCode}</text>
    </svg>`;
}

function renderCompanyCards() {
    const grid = document.getElementById('company-card-grid');
    if (!grid) return;
    const searchInput = document.getElementById('company-master-search');
    const sortInput = document.getElementById('company-sort');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    const sortBy = sortInput ? sortInput.value : 'name';
    const companies = companiesCache
        .filter(company => !query || `${company.code} ${company.name}`.toLowerCase().includes(query))
        .sort((a, b) => String(a[sortBy] || '').localeCompare(String(b[sortBy] || '')));

    grid.innerHTML = companies.map(company => {
        const metrics = getCompanyMetrics(company);
        const code = escapeCompanyText(company.code);
        const name = escapeCompanyText(company.name);
        const logoMarkup = getCompanyLogoMarkup(company.code);
        return `<article class="company-card">
            <div class="company-card-head"><div class="company-logo">${logoMarkup}</div><div class="company-title"><h3>${code}</h3><p>${name}</p><span class="active-pill">${company.is_active ? 'Active' : 'Inactive'}</span></div><span class="card-menu">⋮</span></div>
            <div class="company-metrics">
                <div class="metric-row"><span>□</span><span>Total Invitations</span><strong>${metrics.total}</strong></div>
                <div class="metric-row"><span>☑</span><span>Approved Invitations</span><strong>${metrics.approved}</strong></div>
                <div class="metric-row pending"><span>⌛</span><span>Pending Responses</span><strong>${metrics.pending}</strong></div>
                <div class="metric-row nominees"><span>♙</span><span>Nominated Trainees</span><strong>${metrics.nominations}</strong></div>
            </div>
            <button class="view-company-btn" type="button" onclick="openCompanyDetail(${company.id})">View Company</button>
        </article>`;
    }).join('') + `<article class="company-card add-company-card" onclick="openCompanyModal()"><div class="add-circle">+</div><h3>Add New Company</h3><p>Create a new company and<br>manage its programs and invitations.</p></article>`;

    const resultCount = document.getElementById('company-result-count');
    if (resultCount) resultCount.innerText = `Showing 1 to ${companies.length} of ${companies.length} companies`;
}

function openCompanyDetail(companyId) {
    const company = companiesCache.find(item => Number(item.id) === Number(companyId));
    if (!company) return;
    selectedCompanyId = company.id;
    selectedCompanyCode = company.code;
    document.querySelectorAll('.sidebar-item').forEach(item => item.classList.remove('active'));
    document.querySelectorAll('.section-view').forEach(section => section.classList.remove('active'));
    document.getElementById('section-company-detail').classList.add('active');
    document.getElementById('page-title').innerText = `${company.code} Company`;
    document.getElementById('page-subtitle').innerText = `Manage ${company.name} nominees and program participation.`;
    document.getElementById('detail-company-title').innerText = `${company.code} — Nominees`;
    document.getElementById('detail-company-subtitle').innerText = company.name;
    const programSelect = document.getElementById('detail-program-select');
    programSelect.innerHTML = `<option value="">-- All Programs --</option>` + approvedProgramsCache.map(program => `<option value="${program.id}">${escapeCompanyText(program.title)}</option>`).join('');
    loadCompanyDetailNominations();
}

async function loadCompanyDetailNominations() {
    if (!selectedCompanyId) return;
    const token = localStorage.getItem('iicm_access_token');
    const body = document.getElementById('company-detail-nominations-body');
    const programId = document.getElementById('detail-program-select').value;
    const search = document.getElementById('detail-nomination-search').value.trim();
    body.innerHTML = '<tr><td colspan="9" style="text-align:center">Loading nominees...</td></tr>';
    let url = `${API_BASE_URL}/trainees/nominations/?company_id=${selectedCompanyId}&page_size=100`;
    if (programId) url += `&program_id=${programId}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    try {
        const response = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
        if (!response.ok) throw new Error('Request failed');
        const data = await response.json();
        const nominees = data.results || data;
        if (!nominees.length) {
            body.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:35px">No nominees found for this company.</td></tr>';
            return;
        }
        body.innerHTML = nominees.map(nominee => `<tr>
            <td><strong>${escapeCompanyText(nominee.eis_number)}</strong></td><td>${escapeCompanyText(nominee.full_name)}</td><td>${escapeCompanyText(nominee.email)}</td><td>${escapeCompanyText(nominee.phone || '-')}</td><td>${escapeCompanyText(nominee.program_title || '-')}</td><td>${escapeCompanyText(nominee.department_name || '-')}</td><td>${escapeCompanyText(nominee.designation_title || '-')}</td><td><span class="badge-status badge-${String(nominee.nomination_status).toLowerCase()}">${escapeCompanyText(nominee.nomination_status)}</span></td><td><button class="btn-primary btn-sm" onclick="editNomination(${nominee.id})">Edit</button> <button class="btn-danger btn-sm" onclick="deleteNomination(${nominee.id})">Delete</button></td>
        </tr>`).join('');
    } catch (error) {
        body.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#b00020">Unable to load nominees.</td></tr>';
    }
}

function openSingleNominationModalForCompany() {
    openSingleNominationModal();
    document.getElementById('nom-company').value = selectedCompanyId || '';
}

function openCompanyModal() {
    const form = document.getElementById('company-form');
    if (form) form.reset();
    document.getElementById('company-modal').style.display = 'flex';
}

async function submitCompanyForm(event) {
    event.preventDefault();
    const token = localStorage.getItem('iicm_access_token');
    const payload = {
        code: document.getElementById('company-code').value.trim().toUpperCase(),
        name: document.getElementById('company-name').value.trim(),
        contact_email: document.getElementById('company-email').value.trim() || null,
        contact_phone: document.getElementById('company-phone').value.trim() || null,
        address: document.getElementById('company-address').value.trim() || null,
        is_active: true
    };
    try {
        const response = await fetch(`${API_BASE_URL}/masters/companies/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const error = await response.json();
            alert(`Company could not be saved: ${JSON.stringify(error)}`);
            return;
        }
        closeModal('company-modal');
        await loadCompanyMasterData();
    } catch (error) {
        alert('Server connection error while saving company.');
    }
}
