# IICM Integrated Training & Program Management System — Core Workflow

## End-to-End Program Lifecycle

```
[1. Program Creation] ➔ [2. Note Approval] ➔ [3. Company Invitation] ➔ [4. Trainee Nomination]
          │
          ▼
[5. Participant Selection] ➔ [6. Trainee Accept/Reject] ➔ [7. Final List Locking]
          │
          ▼
[8. WhatsApp Group Dispatch] ➔ [9. Training Schedule Setup] ➔ [10. QR Session Attendance]
          │
          ▼
[11. Feedback Submission] ➔ [12. Expense & Payment] ➔ [13. Certificate Issue] ➔ [14. Program Closure]
```

---

## Detailed Step-by-Step Workflow

### Step 1: Program Creation (Program Coordinator)
- Program Coordinator drafts a new training program.
- Defines program title, objective, venue, start/end dates, program type, target companies, and estimated budget note sheet.

### Step 2: Note Approval (GM - General Manager)
- Draft Note Sheet is submitted to the GM portal.
- GM reviews budget, objectives, and schedule feasibility.
- GM actions: **Approve**, **Reject**, or **Return for Revisions**.
- Upon approval, the program status changes to `APPROVED_FOR_INVITATION`.

### Step 3: Company Invitation (Program Coordinator)
- Program Coordinator issues formal invitations to participating subsidiary companies (e.g., BCCL, CCL, NCL, WCL, SECL, MCL, CMPDI, CIL HQ).
- Notification templates send system and email notifications to respective Company Admins with quota details.

### Step 4: Trainee Nomination (Company Admin)
- Company Admins log into their company dashboard.
- Nominate executives/employees up to the assigned quota, specifying employee code, name, designation, department, email, mobile number, and EIS number.

### Step 5: Participant Selection (Program Coordinator)
- Program Coordinator reviews all nominations across participating companies.
- Shortlists candidates into **Selected** or **Waitlisted** lists based on quota and requirements.

### Step 6: Trainee Accept / Reject Confirmation (Trainee)
- Nominated trainees receive login credentials / notifications.
- Trainee logs in to confirm attendance (**Accept**) or decline with justification (**Reject**).

### Step 7: Final Participant List (Program Coordinator)
- Program Coordinator freezes the final participant list after replacing rejected seats with waitlisted candidates.
- Program status updates to `PARTICIPANTS_FINALIZED`.

### Step 8: WhatsApp Group Link Dispatch (Program Coordinator)
- Program Coordinator adds official WhatsApp group link / communication channel to the program panel.
- Auto-notifies all confirmed trainees with link access.

### Step 9: Training Schedule & Faculty Allocation (Program Coordinator & Faculty)
- Detailed daily timetable, topic mapping, session timings, and venue/hall assignments are published.
- Assigned faculty members receive schedule notifications and teaching materials access.

### Step 10: QR-Based Attendance Tracking (Faculty & Trainee)
- For each session, Faculty displays dynamic QR code on display screen or opens session QR window.
- Trainee scans QR via mobile/dashboard OR Faculty manually marks attendance in exception cases.

### Step 11: Training Feedback Submission (Trainee)
- Upon session/program completion, feedback form is unlocked for confirmed trainees.
- Trainees evaluate faculty, venue, infrastructure, course content, and overall satisfaction.

### Step 12: Expense & Payment Processing (Program Coordinator & Admin)
- Program Coordinator logs honorarium payments for faculty, mess/catering expenses, venue usage, and material costs.
- Administrative verification & payment approval.

### Step 13: Certificate Generation (System & Program Coordinator)
- System verifies attendance threshold (e.g., >= 80%) and feedback submission.
- Digitally signed certificates with unique verification QR codes are auto-generated for download.

### Step 14: Reports & Program Closure (Program Coordinator & GM)
- Final program closure report generated with attendance analytics, feedback summary, and financial settlement.
- Program status marked as `CLOSED`.
