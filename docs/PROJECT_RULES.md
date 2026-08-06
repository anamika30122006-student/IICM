# IICM Integrated Training & Program Management System — Project Rules

## 1. Architectural & Technology Constraints
* **Frontend**: HTML5, CSS3 (Vanilla CSS, custom design system), Vanilla JavaScript (ES6 Modules, Fetch API).
* **Backend**: Python 3.11+, Django 5.x, Django REST Framework (DRF).
* **Database**: PostgreSQL.
* **Separation**: Strict decoupling between Frontend and Backend. The Frontend is served independently or via static web server and interacts with the Django Backend purely through JSON REST APIs. Django templates (`.html` files inside Django apps) MUST NOT be used for rendering client views.
* **Prohibited Frameworks/Libraries**: No React, Vue, Angular, Node.js backend runtime, or PHP.

## 2. Directory & Structure Rules
* Project root must maintain four primary subdirectories:
  - `backend/` — Django REST Framework application modules, settings, static API configuration.
  - `frontend/` — Client-side HTML, CSS, JavaScript assets, and role-based portal views.
  - `docs/` — System specification, architectural freeze documentation, database schemas, and API documentation.
  - `database/` — Database migration scripts, seed data SQL, backup utilities, and ERD files.

## 3. Security & Authentication Rules
* **Token Authentication**: JSON Web Tokens (JWT via `djangorestframework-simplejwt`) or DRF Token Authentication.
* **Role-Based Access Control (RBAC)**: Custom permissions per role on DRF endpoints (`IsSuperAdmin`, `IsGM`, `IsProgramCoordinator`, `IsCompanyAdmin`, `IsFaculty`, `IsTrainee`, etc.).
* **CORS Policy**: Configured strictly in Django backend (`django-cors-headers`) allowing requests from frontend origin only.
* **API Versioning**: All API endpoints must follow `/api/v1/<app_name>/...` namespace.

## 4. UI/UX Rules
* **Theme Specification**:
  - Dark Green Sidebar (`#1b4332` / `#081c15` palette) representing enterprise trust and academic rigor.
  - White / Light Gray Content Area (`#f8f9fa` / `#ffffff`) for optimal contrast and readability.
  - Accent colors: Emerald Green (`#2d6a4f`), Muted Gold/Amber (`#d4af37`), Alert Red (`#d90429`).
* **Design Standards**: Clean enterprise dashboard layout, sticky header, responsive sidebar, standard data tables with pagination, searchable dropdowns, and modal dialogs.
