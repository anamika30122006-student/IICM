var API_BASE_URL = window.API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

let currentStatusFilter = 'PENDING_APPROVAL';
let activeReviewProgram = null;

// Initial Master Sample Programs
let baseGMPrograms = [
    {
        id: 101,
        title: 'Digital Transformation & Industry 4.0 Workshop',
        program_type_name: 'Workshop',
        venue_name: 'Main Auditorium, IICM Campus',
        start_date: '2026-08-18',
        end_date: '2026-08-22',
        duration_days: 5,
        budget: 480000,
        coordinator_name: 'Program Coordinator',
        status: 'PENDING_APPROVAL',
        target_participants_count: 35,
        target_companies: 'BCCL, CCL, ECL, CIL HQ',
        objective: 'Leveraging IoT, AI, autonomous fleet monitoring, and digital automation in coal mining operations.',
        description: 'Comprehensive 5-day executive workshop for senior mining executives to adopt Industry 4.0 frameworks.'
    },
    {
        id: 102,
        title: 'Mine Safety & Statutory Environmental Audit Program',
        program_type_name: 'Technical Training',
        venue_name: 'Conference Room B, IICM Campus',
        start_date: '2026-08-25',
        end_date: '2026-08-29',
        duration_days: 5,
        budget: 650000,
        coordinator_name: 'Program Coordinator',
        status: 'PENDING_APPROVAL',
        target_participants_count: 40,
        target_companies: 'ALL CIL Subsidiaries',
        objective: 'Advanced statutory DGMS safety compliance, environmental management, and zero-harm mining guidelines.',
        description: 'Mandatory statutory safety refresher program for senior mining operations managers.'
    },
    {
        id: 103,
        title: 'Executive Leadership & Operational Excellence Program',
        program_type_name: 'Management Development',
        venue_name: 'Executive Training Complex, Ranchi',
        start_date: '2026-09-01',
        end_date: '2026-09-05',
        duration_days: 5,
        budget: 850000,
        coordinator_name: 'Program Coordinator',
        status: 'APPROVED',
        gm_remarks: 'Approved by GM Academics on 04 August 2026. Budget sanctioned as requested.',
        target_participants_count: 30,
        target_companies: 'CIL, NCL, MCL, SECL',
        objective: 'Strategic executive decision making, conflict resolution, and leadership development.',
        description: 'High-impact executive leadership retreat for General Managers and Chief Managers.'
    }
];

function getGMDecisions() {
    try {
        const saved = localStorage.getItem('iicm_gm_decisions');
        return saved ? JSON.parse(saved) : {};
    } catch(e) {
        return {};
    }
}

function saveGMDecision(id, status, remarks, title) {
    try {
        const decisions = getGMDecisions();
        const decisionData = { status: status, remarks: remarks, date: new Date().toISOString() };
        if (id) decisions[id] = decisionData;
        if (title) decisions[title] = decisionData;
        localStorage.setItem('iicm_gm_decisions', JSON.stringify(decisions));
    } catch(e) {}
}

document.addEventListener('DOMContentLoaded', async () => {
    const user = checkAuth('GM');
    if (user) renderUserProfile(user);

    await syncCoordinatorCreatedPrograms();
    loadDashboardStats();
    loadProgramsTable();

    const searchInput = document.getElementById('gm-search');
    if (searchInput) {
        searchInput.addEventListener('input', () => loadProgramsTable());
    }

    // Live Dashboard Auto-Refresh (Every 3 seconds)
    setInterval(async () => {
        await syncCoordinatorCreatedPrograms();
        loadDashboardStats();
        loadProgramsTable(true);
    }, 3000);
});

async function syncCoordinatorCreatedPrograms() {
    try {
        const saved = localStorage.getItem('iicm_coordinator_created_programs');
        if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) {
                parsed.forEach(p => {
                    if (!baseGMPrograms.some(item => item.id === p.id || item.title === p.title)) {
                        baseGMPrograms.unshift({
                            id: p.id || (Date.now()),
                            title: p.title,
                            program_type_name: p.program_type_name || 'Technical Training',
                            venue_name: p.venue_name || 'IICM Campus',
                            start_date: p.start_date || '2026-08-20',
                            end_date: p.end_date || '2026-08-25',
                            duration_days: p.duration_days || 5,
                            budget: p.budget || 500000,
                            coordinator_name: 'Program Coordinator',
                            status: p.status || 'PENDING_APPROVAL',
                            target_participants_count: p.target_participants_count || 30,
                            target_companies: p.target_companies || 'CIL Subsidiaries',
                            objective: p.objective || 'Executive training objective.',
                            description: p.description || 'Program created by Program Coordinator.'
                        });
                    }
                });
            }
        }
    } catch(e) {
        console.error("Error syncing coordinator created programs:", e);
    }
}

function showSection(sectionName) {
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.section-view').forEach(el => el.classList.remove('active'));

    const navMap = {
        'pending': 'nav-pending',
        'approved': 'nav-approved',
        'rejected': 'nav-rejected',
        'notifications': 'nav-notifications'
    };

    const activeNav = document.getElementById(navMap[sectionName]);
    if (activeNav) activeNav.classList.add('active');

    if (sectionName === 'notifications') {
        document.getElementById('section-notifications').classList.add('active');
        loadNotifications();
    } else {
        document.getElementById('section-programs').classList.add('active');
        const filterMap = {
            'pending': 'PENDING_APPROVAL',
            'approved': 'APPROVED',
            'rejected': 'REJECTED'
        };
        currentStatusFilter = filterMap[sectionName] || 'PENDING_APPROVAL';

        const labelMap = {
            'PENDING_APPROVAL': 'PENDING GM APPROVAL',
            'APPROVED': 'APPROVED PROGRAMS',
            'REJECTED': 'REJECTED PROGRAMS'
        };
        const labelNode = document.getElementById('current-filter-label');
        if (labelNode) labelNode.innerText = labelMap[currentStatusFilter] || currentStatusFilter;

        loadProgramsTable();
    }
}

async function fetchAPIPrograms() {
    const token = localStorage.getItem('iicm_access_token');
    try {
        const res = await fetch(`${API_BASE_URL}/programs/?page_size=100`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            return data.results || data;
        }
    } catch(e) {}
    return [];
}

async function getAllUnifiedPrograms() {
    const decisions = getGMDecisions();
    const apiPrograms = await fetchAPIPrograms();

    const programMap = new Map();

    // 1. Add base sample & coordinator created programs
    baseGMPrograms.forEach(p => {
        programMap.set(String(p.id), { ...p });
    });

    // 2. Add API programs
    apiPrograms.forEach(ap => {
        const key = String(ap.id);
        const existing = programMap.get(key);
        programMap.set(key, {
            ...(existing || {}),
            ...ap,
            program_type_name: ap.program_type_name || (existing ? existing.program_type_name : 'Technical Training'),
            venue_name: ap.venue_name || (existing ? existing.venue_name : 'IICM Campus')
        });
    });

    // 3. Apply persistent GM Decisions
    let unified = Array.from(programMap.values());
    unified.forEach(p => {
        const dec = decisions[p.id] || decisions[p.title];
        if (dec) {
            p.status = dec.status;
            p.gm_remarks = dec.remarks;
        }
    });

    return unified;
}

async function loadDashboardStats() {
    const allPrograms = await getAllUnifiedPrograms();
    
    let pendingCnt = allPrograms.filter(p => p.status === 'PENDING_APPROVAL' || p.status === 'PENDING' || p.status === 'SUBMITTED' || p.status === 'PROPOSED' || p.status === 'DRAFT').length;
    let appCnt = allPrograms.filter(p => p.status === 'APPROVED').length;
    let rejCnt = allPrograms.filter(p => p.status === 'REJECTED').length;

    if (document.getElementById('stat-pending')) document.getElementById('stat-pending').innerText = pendingCnt;
    if (document.getElementById('stat-approved')) document.getElementById('stat-approved').innerText = appCnt;
    if (document.getElementById('stat-rejected')) document.getElementById('stat-rejected').innerText = rejCnt;
}

async function loadProgramsTable(isBackgroundRefresh = false) {
    const searchQueryNode = document.getElementById('gm-search');
    const searchQuery = searchQueryNode ? searchQueryNode.value.trim().toLowerCase() : '';
    const tbody = document.getElementById('gm-table-body');

    if (!tbody) return;
    if (!isBackgroundRefresh && tbody.innerHTML.trim() === '') {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:#64748b;">Loading submitted note sheets...</td></tr>`;
    }

    const allPrograms = await getAllUnifiedPrograms();

    // Filter by Status
    let filtered = allPrograms.filter(p => {
        if (currentStatusFilter === 'PENDING_APPROVAL') {
            return p.status === 'PENDING_APPROVAL' || p.status === 'PENDING' || p.status === 'SUBMITTED' || p.status === 'PROPOSED' || p.status === 'DRAFT';
        }
        return p.status === currentStatusFilter;
    });

    // Apply Search
    if (searchQuery) {
        filtered = filtered.filter(p =>
            (p.title || '').toLowerCase().includes(searchQuery) ||
            (p.coordinator_name || '').toLowerCase().includes(searchQuery) ||
            (p.venue_name || '').toLowerCase().includes(searchQuery)
        );
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:40px; color:#64748b; font-size:15px;">No note sheets found under status: <strong>${currentStatusFilter.replace('_', ' ')}</strong>.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const budgetFormatted = Number(p.budget || 500000).toLocaleString('en-IN');
        let statusBadge = `<span class="badge-status badge-pending_approval">🟡 PENDING GM REVIEW</span>`;
        if (p.status === 'APPROVED') {
            statusBadge = `<span class="badge-status badge-approved">🟢 APPROVED BY GM</span>`;
        } else if (p.status === 'REJECTED') {
            statusBadge = `<span class="badge-status badge-rejected">🔴 REJECTED BY GM</span>`;
        }

        return `
            <tr style="border-bottom:1px solid #f1f5f9;">
                <td style="padding:16px 18px;"><strong style="font-size:15px; color:#0f172a;">${p.title}</strong></td>
                <td style="padding:16px 18px;"><span style="background:#e2e8f0; font-weight:700; padding:4px 8px; border-radius:4px; font-size:12px;">${p.program_type_name || p.program_type || 'Technical'}</span></td>
                <td style="padding:16px 18px; color:#334155;">📍 ${p.venue_name || 'IICM Campus'}</td>
                <td style="padding:16px 18px; font-weight:600; color:#334155;">${p.start_date || '2026-08-18'} to ${p.end_date || '2026-08-22'}</td>
                <td style="padding:16px 18px;"><strong style="color:#064e3b; font-size:15px;">₹ ${budgetFormatted}</strong></td>
                <td style="padding:16px 18px; color:#475569;">👤 ${p.coordinator_name || 'Program Coordinator'}</td>
                <td style="padding:16px 18px;">${statusBadge}</td>
                <td style="padding:16px 18px; text-align:right;">
                    <button class="btn-primary" onclick="openReviewModal('${p.id}')">
                        🔍 ${p.status === 'APPROVED' || p.status === 'REJECTED' ? 'View Note Sheet' : 'Review & Approve'}
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function openReviewModal(programId) {
    const allPrograms = await getAllUnifiedPrograms();
    activeReviewProgram = allPrograms.find(p => String(p.id) === String(programId));

    if (!activeReviewProgram) {
        alert("Program details not found.");
        return;
    }

    const p = activeReviewProgram;
    const refNo = `IICM/NS-2026/08-${p.id}`;
    const formattedBudget = `₹ ${Number(p.budget || 500000).toLocaleString('en-IN')}`;

    // Fill Header & Subject
    if (document.getElementById('modal-ref-no')) document.getElementById('modal-ref-no').innerText = refNo;
    if (document.getElementById('modal-program-title')) document.getElementById('modal-program-title').innerText = p.title;
    if (document.getElementById('modal-subject-title')) document.getElementById('modal-subject-title').innerText = `"${p.title}"`;
    if (document.getElementById('modal-budget-headline')) document.getElementById('modal-budget-headline').innerText = formattedBudget;

    // Fill View Readouts
    document.getElementById('modal-type').innerText = p.program_type_name || p.program_type || 'Technical Training';
    document.getElementById('modal-venue').innerText = p.venue_name || 'IICM Campus';
    document.getElementById('modal-dates').innerText = `${p.start_date} to ${p.end_date} (${p.duration_days || 5} days)`;
    document.getElementById('modal-budget').innerText = formattedBudget;
    document.getElementById('modal-participants').innerText = `${p.target_participants_count || 35} Executive Trainees`;
    document.getElementById('modal-companies').innerText = p.target_companies || 'ALL CIL Subsidiaries';
    document.getElementById('modal-objective').innerText = p.objective || 'Advanced Executive Training & Operations';
    document.getElementById('modal-description').innerText = p.description || 'Program created for executive development at IICM Campus.';

    // Fill Edit Inputs
    if (document.getElementById('edit-ns-title')) document.getElementById('edit-ns-title').value = p.title || '';
    if (document.getElementById('edit-ns-type')) document.getElementById('edit-ns-type').value = p.program_type_name || p.program_type || 'MDP';
    if (document.getElementById('edit-ns-venue')) document.getElementById('edit-ns-venue').value = p.venue_name || 'Main Auditorium, IICM Campus';
    if (document.getElementById('edit-ns-start')) document.getElementById('edit-ns-start').value = p.start_date || '2026-08-18';
    if (document.getElementById('edit-ns-end')) document.getElementById('edit-ns-end').value = p.end_date || '2026-08-29';
    if (document.getElementById('edit-ns-budget')) document.getElementById('edit-ns-budget').value = p.budget || 500000;
    if (document.getElementById('edit-ns-objective')) document.getElementById('edit-ns-objective').value = p.objective || '';
    if (document.getElementById('edit-ns-description')) document.getElementById('edit-ns-description').value = p.description || '';

    // Status Badge
    const badgeNode = document.getElementById('modal-status-badge');
    const stampNode = document.getElementById('gm-sanction-stamp');
    if (p.status === 'APPROVED') {
        if (badgeNode) badgeNode.outerHTML = `<span id="modal-status-badge" class="badge-status badge-approved">🟢 APPROVED BY GM</span>`;
        if (stampNode) stampNode.innerText = `Status: ✅ SANCTIONED & APPROVED (${p.gm_remarks || 'Budget Sanctioned'})`;
    } else if (p.status === 'REJECTED') {
        if (badgeNode) badgeNode.outerHTML = `<span id="modal-status-badge" class="badge-status badge-rejected">🔴 REJECTED BY GM</span>`;
        if (stampNode) stampNode.innerText = `Status: ❌ REJECTED (${p.gm_remarks || 'Requisition Declined'})`;
    } else {
        if (badgeNode) badgeNode.outerHTML = `<span id="modal-status-badge" class="badge-status badge-pending_approval">🟡 PENDING GM REVIEW</span>`;
        if (stampNode) stampNode.innerText = `Status: Executive Review Active`;
    }

    // Existing GM Remarks readout
    const existingRemarksBox = document.getElementById('existing-remarks-box');
    const existingRemarksText = document.getElementById('existing-remarks-text');
    if (p.gm_remarks) {
        existingRemarksBox.style.display = 'block';
        existingRemarksText.innerText = p.gm_remarks;
    } else {
        existingRemarksBox.style.display = 'none';
    }

    // Reset remarks input
    if (document.getElementById('gm-remarks')) document.getElementById('gm-remarks').value = '';

    // Ensure View Mode is Active & Edit Mode is Hidden
    toggleEditNoteSheet(false);

    const modal = document.getElementById('review-modal');
    if (modal) modal.style.display = 'flex';
}

function toggleEditNoteSheet(showEdit) {
    const viewDiv = document.getElementById('notesheet-view-mode');
    const editDiv = document.getElementById('notesheet-edit-mode');
    if (showEdit) {
        if (viewDiv) viewDiv.style.display = 'none';
        if (editDiv) editDiv.style.display = 'block';
    } else {
        if (viewDiv) viewDiv.style.display = 'block';
        if (editDiv) editDiv.style.display = 'none';
    }
}

async function saveNoteSheetEdits() {
    if (!activeReviewProgram) return;

    const token = localStorage.getItem('iicm_access_token');
    const newTitle = document.getElementById('edit-ns-title').value.trim();
    const newType = document.getElementById('edit-ns-type').value.trim();
    const newVenue = document.getElementById('edit-ns-venue').value.trim();
    const newStart = document.getElementById('edit-ns-start').value;
    const newEnd = document.getElementById('edit-ns-end').value;
    const newBudget = parseFloat(document.getElementById('edit-ns-budget').value) || activeReviewProgram.budget;
    const newObjective = document.getElementById('edit-ns-objective').value.trim();
    const newDesc = document.getElementById('edit-ns-description').value.trim();

    if (!newTitle) {
        alert("Please enter program title.");
        return;
    }

    // Update active program
    activeReviewProgram.title = newTitle;
    activeReviewProgram.program_type_name = newType;
    activeReviewProgram.venue_name = newVenue;
    activeReviewProgram.start_date = newStart;
    activeReviewProgram.end_date = newEnd;
    activeReviewProgram.budget = newBudget;
    activeReviewProgram.objective = newObjective;
    activeReviewProgram.description = newDesc;

    // Call API
    try {
        await fetch(`${API_BASE_URL}/programs/${activeReviewProgram.id}/`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                title: newTitle,
                start_date: newStart,
                end_date: newEnd,
                budget: newBudget,
                objective: newObjective,
                description: newDesc
            })
        });
    } catch(e) {}

    // Refresh view readouts
    const formattedBudget = `₹ ${Number(newBudget).toLocaleString('en-IN')}`;
    document.getElementById('modal-program-title').innerText = newTitle;
    document.getElementById('modal-subject-title').innerText = `"${newTitle}"`;
    document.getElementById('modal-budget-headline').innerText = formattedBudget;
    document.getElementById('modal-type').innerText = newType;
    document.getElementById('modal-venue').innerText = newVenue;
    document.getElementById('modal-dates').innerText = `${newStart} to ${newEnd}`;
    document.getElementById('modal-budget').innerText = formattedBudget;
    document.getElementById('modal-objective').innerText = newObjective;
    document.getElementById('modal-description').innerText = newDesc;

    toggleEditNoteSheet(false);
    await loadDashboardStats();
    await loadProgramsTable();
    alert(`✅ Note Sheet specifications for "${newTitle}" updated successfully!`);
}

function printNoteSheetDocument() {
    window.print();
}

function closeModal() {
    const modal = document.getElementById('review-modal');
    if (modal) modal.style.display = 'none';
}

async function submitDecision(action) {
    if (!activeReviewProgram) return;

    const remarksNode = document.getElementById('gm-remarks');
    const rawRemarks = remarksNode ? remarksNode.value.trim() : '';
    const newStatus = (action === 'approve') ? 'APPROVED' : 'REJECTED';
    const defaultRemarks = action === 'approve' ? 'Approved & Administrative Financial Sanction Granted by GM Academics.' : 'Requisition Declined by GM Academics.';
    const finalRemarks = rawRemarks || defaultRemarks;

    const token = localStorage.getItem('iicm_access_token');
    const endpoint = (action === 'approve') ? 'approve_note_sheet' : 'reject_note_sheet';

    // 1. Dispatch to Backend API asynchronously
    try {
        await fetch(`${API_BASE_URL}/programs/${activeReviewProgram.id}/${endpoint}/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ remarks: finalRemarks })
        });
    } catch(e) {}

    // 2. Save decision permanently in local storage
    saveGMDecision(activeReviewProgram.id, newStatus, finalRemarks, activeReviewProgram.title);
    activeReviewProgram.status = newStatus;
    activeReviewProgram.gm_remarks = finalRemarks;

    // 3. Update base program list if present
    const baseItem = baseGMPrograms.find(p => String(p.id) === String(activeReviewProgram.id) || p.title === activeReviewProgram.title);
    if (baseItem) {
        baseItem.status = newStatus;
        baseItem.gm_remarks = finalRemarks;
    }

    // 4. Close Modal Smoothly
    closeModal();

    // 5. Instantly Switch view to target tab (Approved or Rejected) & Refresh Table & Stats
    showSection(action === 'approve' ? 'approved' : 'rejected');
    await loadDashboardStats();
    await loadProgramsTable();
}

function loadNotifications() {
    const container = document.getElementById('notifications-list');
    if (!container) return;

    container.innerHTML = `
        <div style="background:#eff6ff; border-left:4px solid #2563eb; padding:16px; border-radius:10px; margin-bottom:14px;">
            <strong style="color:#1d4ed8; font-size:15px;">📋 New Executive Note Sheet Submitted:</strong>
            <p style="margin:6px 0 0 0; font-size:13.5px; color:#334155;">Program Coordinator submitted "Digital Transformation &amp; Industry 4.0 Workshop" for GM approval. Budget: ₹ 4,80,000.</p>
        </div>
        <div style="background:#f0fdf4; border-left:4px solid #16a34a; padding:16px; border-radius:10px;">
            <strong style="color:#15803d; font-size:15px;">🟢 Program Sanctioned &amp; Approved:</strong>
            <p style="margin:6px 0 0 0; font-size:13.5px; color:#334155;">"Executive Leadership &amp; Operational Excellence Program" was approved on 04 August 2026. Faculty assignments unlocked.</p>
        </div>
    `;
}
