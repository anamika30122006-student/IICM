# IICM Landing Page & Role-Based Authentication Architecture

## Overview
This folder (`iicm_landing`) contains the official Landing Page, Authentication Flow, and Common Dashboard Layout components for the **Indian Institute of Coal Management (IICM) Training & Program Management System**.

---

## Technology Stack
* **Frontend**: HTML5, Vanilla CSS3 (Dark Green `#1b4332` theme, White background, Card containers), Vanilla JavaScript
* **Backend**: Python Django 4.2+ & Django REST Framework
* **Database**: PostgreSQL (with SQLite fallback)

---

## Folder Structure
```
c:/Users/SHWETA/OneDrive/Desktop/priyanka/iicm_landing/
├── index.html               # Enterprise Landing Page (Top Navbar, Hero, Features, About, Footer)
├── login.html               # Single Sign-On Dedicated Login Page with Quick Role Chips
├── dashboard_template.html   # Common Dashboard Layout (Fixed Sidebar, Topbar, Breadcrumbs, Profile)
├── css/
│   └── style.css            # Enterprise CSS Design Tokens, Grid, Buttons & Fixed Layout Rules
└── js/
    └── main.js              # Automatic Role Redirection Matrix Engine & Smooth Navigation
```

---

## Automatic Role Redirection Matrix

After successful authentication, the system automatically detects the user's role and redirects to their dedicated dashboard without requiring any manual role selection dropdown:

| Role Name | Role Code | Target Dashboard Route |
|---|---|---|
| **Super Admin** | `SUPER_ADMIN` | `/super-admin/dashboard` (`../super_admin/dashboard.html`) |
| **Admin** | `ADMIN` | `/admin/dashboard` (`../admin/dashboard.html`) |
| **General Manager (GM)** | `GM` | `/gm/dashboard` (`../gm/dashboard.html`) |
| **Deputy Chief (DC)** | `DC` | `/dc/dashboard` (`../dc/dashboard.html`) |
| **Program Coordinator** | `PROGRAM_COORDINATOR` | `/program-coordinator/dashboard` (`../program_coordinator/dashboard.html`) |
| **Company Admin** | `COMPANY_ADMIN` | `/company/dashboard` (`../company/dashboard.html`) |
| **Faculty** | `FACULTY` | `/faculty/dashboard` (`../faculty/dashboard.html`) |
| **Trainee** | `TRAINEE` | `/trainee/dashboard` (`../trainee/dashboard.html`) |

---

## Common Dashboard Layout Standard
All role-based dashboards inherit the unified layout architecture:
1. **Static Fixed Left Sidebar**: High-contrast dark green navigation bar (`#081c15`).
2. **Sticky Top Navbar**: White header bar with breadcrumb tracking, notification bell, profile badge, and logout action.
3. **Independent Content Scroll**: `.content-body` workspace scrolls independently while the sidebar and navbar remain 100% fixed on screen.
