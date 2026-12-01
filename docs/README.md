# Factory ERP & MES — Documentation Index

This folder holds every non-source document for the Factory ERP & Manufacturing Management System (FEMS). Application source remains in `src/` at the project root and is **not** governed by this folder.

---

## Directory overview

```text
docs/
├── README.md                          ← this index
├── DIRECTORY_ORGANIZATION_REPORT.md   ← record of the documentation reorganization (Part B of the pre-implementation review)
│
├── reference/                         ← AUTHORITATIVE business requirements (primary, machine-readable)
│   ├── Factory_ERP_Manufacturing_PRD_v1.0.md
│   ├── smart_lab_solutions_implementation_proposal.md
│   └── originals/                     ← original PDF/DOCX renditions (preserved, not primary)
│       ├── Factory_ERP_Manufacturing_PRD_v1.0.docx
│       ├── Factory_ERP_Manufacturing_PRD_v1.0.pdf
│       ├── SMART LAB SOLUTIONS inventory management.docx
│       └── SMART LAB SOLUTIONS inventory management.pdf
│
├── architecture/                      ← CURRENT and authoritative design decisions
│   ├── BACKEND_IMPLEMENTATION_PLAN.md
│   └── BACKEND_PLAN_REVIEW.md
│
├── audits/                            ← CURRENT authoritative audit
│   └── PROJECT_AUDIT_REPORT.md
│
├── operations/                        ← active operational/technical instructions
│   └── WORKFLOW_MANUAL.md
│
├── development/                       ← CURRENT implementation-status / delivery reports
│   ├── B0_BOOTSTRAP_REPORT.md         ← Phase B0 platform bootstrap — verified green (FEMS-REPORT-BACKEND-B0-001)
│   └── B1_IAM_AUDIT_REPORT.md         ← Phase B1 IAM & Audit — verified green (FEMS-REPORT-BACKEND-B1-001)
│
└── archive/                           ← HISTORICAL / SUPERSEDED material (kept for history, not authoritative)
    ├── historical-audits/
    │   └── factory_erp_current_progress_audit.md
    ├── superseded-documents/
    │   ├── smart_lab_solutions_phase1_compliance_report.md
    │   └── smart_lab_solutions_phase1_compliance_report.md.metadata.json
    └── original-exports/
        └── factory-erp-&-manufacturing-management-system.zip
```

---

## Authoritative documents (read these first)

| Purpose | Document | Path |
|---|---|---|
| **Product requirements** (full ERP/MES vision, 20 modules, 5 phases) | Factory ERP Manufacturing PRD v1.0 (FEMS-PRD-001) | [`reference/Factory_ERP_Manufacturing_PRD_v1.0.md`](reference/Factory_ERP_Manufacturing_PRD_v1.0.md) |
| **Phase-1 implementation scope** (10-day soap-factory inventory phase) | Smart Lab Solutions Implementation Proposal | [`reference/smart_lab_solutions_implementation_proposal.md`](reference/smart_lab_solutions_implementation_proposal.md) |
| **Current project audit** (pre-backend baseline; FIND-x findings) | PROJECT AUDIT REPORT (FEMS-AUDIT-BACKEND-001) | [`audits/PROJECT_AUDIT_REPORT.md`](audits/PROJECT_AUDIT_REPORT.md) |
| **Backend implementation plan** (B0–B4 phases, API/entity blueprint) | BACKEND IMPLEMENTATION PLAN (FEMS-PLAN-BACKEND-001) | [`architecture/BACKEND_IMPLEMENTATION_PLAN.md`](architecture/BACKEND_IMPLEMENTATION_PLAN.md) |
| **Backend plan validation & corrections** (REV-01…REV-32, D-1…D-10, inventory model) | BACKEND PLAN REVIEW (FEMS-REVIEW-BACKEND-001) | [`architecture/BACKEND_PLAN_REVIEW.md`](architecture/BACKEND_PLAN_REVIEW.md) |
| **Operations / UAT walkthroughs** | WORKFLOW MANUAL | [`operations/WORKFLOW_MANUAL.md`](operations/WORKFLOW_MANUAL.md) |
| **B0 platform bootstrap — delivery & verification** | B0 BOOTSTRAP REPORT (FEMS-REPORT-BACKEND-B0-001) | [`development/B0_BOOTSTRAP_REPORT.md`](development/B0_BOOTSTRAP_REPORT.md) |
| **B1 IAM & Audit — delivery & verification** | B1 IAM & AUDIT REPORT (FEMS-REPORT-BACKEND-B1-001) | [`development/B1_IAM_AUDIT_REPORT.md`](development/B1_IAM_AUDIT_REPORT.md) |

---

## Reading order for backend work

1. `reference/Factory_ERP_Manufacturing_PRD_v1.0.md` — the product baseline (requirement IDs INV-*, WH-*, IAM-*, etc.).
2. `reference/smart_lab_solutions_implementation_proposal.md` — the narrower Phase-1 scope and its acceptance criteria (§8).
3. `audits/PROJECT_AUDIT_REPORT.md` — what actually exists today and what is missing (FIND-C-01…FIND-L-04).
4. `architecture/BACKEND_PLAN_REVIEW.md` — **must be applied before** implementing the plan; it corrects the data model, transaction contract, permission model, and mock-data exposure.
5. `architecture/BACKEND_IMPLEMENTATION_PLAN.md` — the implementation plan (as corrected by the review).
6. `operations/WORKFLOW_MANUAL.md` — operational walkthroughs, useful as the UAT script base.
7. `development/B0_BOOTSTRAP_REPORT.md` — B0 delivery status, verifications, and DB setup / commands (when starting backend work from a fresh checkout).

---

## Current authoritative vs archived historical

| Status | Documents |
|---|---|
| **CURRENT / authoritative** | PRD (reference), Proposal (reference), PROJECT_AUDIT_REPORT (audits), BACKEND_IMPLEMENTATION_PLAN + BACKEND_PLAN_REVIEW (architecture), WORKFLOW_MANUAL (operations), this index, the organization report, B0_BOOTSTRAP_REPORT (development) |

---

## Current authoritative vs archived historical

| Status | Documents |
|---|---|
| **CURRENT / authoritative** | PRD (reference), Proposal (reference), PROJECT_AUDIT_REPORT (audits), BACKEND_IMPLEMENTATION_PLAN + BACKEND_PLAN_REVIEW (architecture), WORKFLOW_MANUAL (operations), this index, the organization report |
| **HISTORICAL / superseded — kept for history only** | `archive/historical-audits/factory_erp_current_progress_audit.md` (dated 2026-10-13; superseded by the current audit — several of its defects have since been fixed) · `archive/superseded-documents/smart_lab_solutions_phase1_compliance_report.md` (self-attested "100% complete" claim superseded by the audit) · `archive/original-exports/factory-erp-&-manufacturing-management-system.zip` (AI Studio export snapshot, byte-identical duplicate of the project tree) |

**Rule of thumb:** if a document is under `archive/`, do not cite it as evidence of current status. Cite `audits/` and `architecture/` instead.

---

## Notes on source-format originals

The `.docx`/`.pdf` files under `reference/originals/` are preserved renditions of the two primary Markdown documents. The Markdown versions are the machine-readable, diff-friendly source of truth; the renditions exist for stakeholder distribution and must not be edited in place. If the Markdown and a rendition ever diverge, the **Markdown version governs** unless the product owner states otherwise.
