/**
 * IICM Training & Program Management System — Core Frontend Engine
 */

const API_BASE_URL = 'http://localhost:8000/api/v1';

// AUTOMATIC ROLE REDIRECTION ROUTING MATRIX
const ROLE_REDIRECT_MAP = {
    'SUPER_ADMIN': '../frontend/super_admin/dashboard.html',
    'ADMIN': '../frontend/admin/dashboard.html',
    'GM': '../frontend/gm/dashboard.html',
    'DC': '../frontend/dc/dashboard.html',
    'PROGRAM_COORDINATOR': '../frontend/program_coordinator/dashboard.html',
    'COMPANY_ADMIN': '../frontend/company/dashboard.html',
    'FACULTY': '../frontend/faculty/dashboard.html',
    'TRAINEE': '../frontend/trainee/dashboard.html'
};

function redirectByRole(roleCode) {
    const targetPath = ROLE_REDIRECT_MAP[roleCode] || '../login/index.html';
    window.location.href = targetPath;
}

function detectRoleFromEmail(email) {
    const emailLower = (email || '').toLowerCase();
    if (emailLower.includes('superadmin')) return { role_code: 'SUPER_ADMIN', name: 'Super Admin User', email };
    if (emailLower.includes('admin') && !emailLower.includes('company') && !emailLower.includes('ecl')) return { role_code: 'ADMIN', name: 'System Administrator', email };
    if (emailLower.includes('gm')) return { role_code: 'GM', name: 'General Manager', email };
    if (emailLower.includes('dc')) return { role_code: 'DC', name: 'Deputy Chief (DC)', email };
    if (emailLower.includes('coordinator')) return { role_code: 'PROGRAM_COORDINATOR', name: 'Program Coordinator', email };
    if (emailLower.includes('company') || emailLower.includes('ecl')) return { role_code: 'COMPANY_ADMIN', name: 'ECL Company Admin', email };
    if (emailLower.includes('faculty')) return { role_code: 'FACULTY', name: 'Faculty Member', email };
    if (emailLower.includes('trainee')) return { role_code: 'TRAINEE', name: 'Trainee Officer', email };
    
    return { role_code: 'PROGRAM_COORDINATOR', name: 'Executive User', email };
}

// Smooth scrolling for anchor links
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });
});
