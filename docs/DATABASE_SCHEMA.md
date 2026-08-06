# IICM Integrated Training & Program Management System — Database Schema

## Entity Relationship Overview & Django App Mapping

### 1. App: `accounts` (Authentication & RBAC)
* `CustomUser`
  - `id` (UUID / BigAutoField, PK)
  - `username` (VARCHAR 150, Unique)
  - `email` (VARCHAR 254, Unique)
  - `password` (VARCHAR 128)
  - `first_name`, `last_name` (VARCHAR 150)
  - `phone` (VARCHAR 15)
  - `role` (ENUM / VARCHAR: 'SUPER_ADMIN', 'ADMIN', 'GM', 'DC', 'PROGRAM_COORDINATOR', 'COMPANY_ADMIN', 'FACULTY', 'TRAINEE')
  - `company_id` (FK -> `masters.Company`, Nullable)
  - `department_id` (FK -> `masters.Department`, Nullable)
  - `designation_id` (FK -> `masters.Designation`, Nullable)
  - `is_active` (BOOLEAN, default True)
  - `created_at`, `updated_at` (TIMESTAMP)

---

### 2. App: `masters` (Core Lookup Master Tables)
* `Company` (`id`, `code`, `name`, `address`, `contact_email`, `contact_phone`, `is_active`)
* `Department` (`id`, `code`, `name`, `is_active`)
* `Designation` (`id`, `code`, `title`, `level`, `is_active`)
* `Venue` (`id`, `name`, `building`, `capacity`, `has_projector`, `has_ac`, `is_active`)
* `ProgramType` (`id`, `code`, `name`, `description`, `is_active`)
* `TrainingSubject` (`id`, `code`, `subject_name`, `department_id` FK, `is_active`)
* `ExpenseCategory` (`id`, `category_name`, `description`, `is_active`)
* `NotificationTemplate` (`id`, `trigger_event`, `subject_template`, `body_template`, `channel` ENUM)

---

### 3. App: `programs` (Program Lifecycle & Note Sheets)
* `Program`
  - `id` (PK)
  - `title` (VARCHAR 255)
  - `code` (VARCHAR 50, Unique)
  - `program_type_id` (FK -> `masters.ProgramType`)
  - `coordinator_id` (FK -> `accounts.CustomUser`)
  - `dc_incharge_id` (FK -> `accounts.CustomUser`, Nullable)
  - `start_date`, `end_date` (DATE)
  - `status` (ENUM: 'DRAFT', 'NOTE_SUBMITTED', 'APPROVED', 'INVITATION_SENT', 'NOMINATIONS_RECEIVED', 'PARTICIPANTS_FINALIZED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED')
  - `whatsapp_group_link` (VARCHAR 500, Nullable)
  - `created_at`, `updated_at` (TIMESTAMP)
* `NoteSheet`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`, Unique)
  - `proposed_by_id` (FK -> `accounts.CustomUser`)
  - `approved_by_id` (FK -> `accounts.CustomUser`, Nullable)
  - `objectives` (TEXT)
  - `estimated_budget` (DECIMAL 12,2)
  - `status` (ENUM: 'PENDING', 'APPROVED', 'REJECTED', 'REVISION_REQUESTED')
  - `remarks` (TEXT, Nullable)
  - `action_date` (TIMESTAMP, Nullable)
* `ProgramSchedule`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`)
  - `subject_id` (FK -> `masters.TrainingSubject`)
  - `faculty_id` (FK -> `accounts.CustomUser`)
  - `venue_id` (FK -> `masters.Venue`)
  - `session_date` (DATE)
  - `start_time`, `end_time` (TIME)
  - `qr_code_token` (VARCHAR 255, Nullable)
  - `qr_expires_at` (TIMESTAMP, Nullable)

---

### 4. App: `companies` (Company Invitations & Allocation)
* `CompanyInvitation`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`)
  - `company_id` (FK -> `masters.Company`)
  - `allocated_seats` (INTEGER)
  - `status` (ENUM: 'INVITED', 'NOMINATED', 'APPROVED')

---

### 5. App: `faculty` (Faculty Profiles & Assignments)
* `FacultyProfile`
  - `id` (PK)
  - `user_id` (FK -> `accounts.CustomUser`, Unique)
  - `specialization` (VARCHAR 255)
  - `honorarium_rate_per_hour` (DECIMAL 10,2)
  - `bank_account_number`, `ifsc_code`, `pan_number` (VARCHAR)

---

### 6. App: `trainees` (Nominations & Selection)
* `TraineeNomination`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`)
  - `company_id` (FK -> `masters.Company`)
  - `trainee_id` (FK -> `accounts.CustomUser`)
  - `eis_number` (VARCHAR 50)
  - `nomination_status` (ENUM: 'NOMINATED', 'SHORTLISTED', 'WAITLISTED', 'REJECTED')
  - `confirmation_status` (ENUM: 'PENDING', 'ACCEPTED', 'DECLINED')
  - `decline_reason` (TEXT, Nullable)

---

### 7. App: `attendance` (QR Attendance Records)
* `AttendanceRecord`
  - `id` (PK)
  - `schedule_id` (FK -> `programs.ProgramSchedule`)
  - `trainee_id` (FK -> `accounts.CustomUser`)
  - `marked_at` (TIMESTAMP)
  - `marking_method` (ENUM: 'QR_SCAN', 'MANUAL_BY_FACULTY', 'MANUAL_BY_COORDINATOR')
  - `is_present` (BOOLEAN, Default True)

---

### 8. App: `feedback` (Training Evaluations)
* `ProgramFeedback`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`)
  - `trainee_id` (FK -> `accounts.CustomUser`)
  - `schedule_id` (FK -> `programs.ProgramSchedule`, Nullable)
  - `faculty_rating` (INTEGER 1-5)
  - `content_rating` (INTEGER 1-5)
  - `infrastructure_rating` (INTEGER 1-5)
  - `overall_rating` (INTEGER 1-5)
  - `comments` (TEXT, Nullable)

---

### 9. App: `payments` (Program Expenses & Honorarium)
* `ProgramExpense`
  - `id` (PK)
  - `program_id` (FK -> `programs.Program`)
  - `category_id` (FK -> `masters.ExpenseCategory`)
  - `payee_name` (VARCHAR 255)
  - `amount` (DECIMAL 12,2)
  - `payment_status` (ENUM: 'PENDING', 'APPROVED', 'DISBURSED')
  - `receipt_voucher_ref` (VARCHAR 100, Nullable)

---

### 10. App: `notifications` (In-App & Email Logs)
* `NotificationLog`
  - `id` (PK)
  - `recipient_id` (FK -> `accounts.CustomUser`)
  - `template_id` (FK -> `masters.NotificationTemplate`, Nullable)
  - `subject` (VARCHAR 255)
  - `message` (TEXT)
  - `is_read` (BOOLEAN, Default False)
  - `sent_at` (TIMESTAMP)

---

### 11. App: `reports` (Certificates & Audit Logs)
* `Certificate`
  - `id` (PK)
  - `certificate_number` (VARCHAR 100, Unique)
  - `program_id` (FK -> `programs.Program`)
  - `trainee_id` (FK -> `accounts.CustomUser`)
  - `issued_date` (DATE)
  - `verification_token` (VARCHAR 255, Unique)
  - `pdf_path` (VARCHAR 500)
