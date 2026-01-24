# Developer Guide — Zatca Excel Invoice Editor

This document provides an overview of the project, key technologies, architecture, important files and workflows, and tips for extending the system.

## Quick overview
- Purpose: Upload an Excel invoice template, label cells (map cells to form fields), edit invoice data via a professional form or sidebar, recalculate formulas, and export updated Excel files.
- Stack: Next.js (App Router), React, TypeScript, PostgreSQL.

## Languages & major libraries
- TypeScript / React / Next.js (server and client components)
- `xlsx` (aka `SheetJS`) — reading/writing Excel files
- `pg` or `node-postgres` via `pool` in `lib/db` — database access
- `lucide-react`, Tailwind CSS, and UI components in `components/ui/*`

## Project layout (important files/folders)
- `app/` — Next.js pages and server API routes
  - `app/page.tsx` — main UI, upload, sidebar, professional form integration
  - `app/api/excel/*` — server endpoints for upload, template, label, apply-values, export, invoice, etc.
- `components/` — React UI components
  - `cell-label-dialog.tsx` — label creation/edit UI
  - `invoice-edit-form.tsx` — professional form used to edit labeled fields
  - `excel-renderer.tsx` — renders Excel template in browser
  - `excel-upload.tsx` — upload widget
- `lib/` — helpers
  - `formula-calculator.ts` — lightweight formula evaluator used for recalculation
  - `db.ts` — Postgres connection helper (`pool`)
- `scripts/` — SQL for DB schema setup

## Database
- Key tables (see SQL in `scripts/`):
  - `excel_templates` — stores uploaded file binary (`file_data`), name, sheet name
  - `cell_labels` — mapping rows: `template_id`, `cell_reference`, `field_name`, `display_label`, `data_type_override`, etc.
  - `labeled_field_configs` — additional per-field config (placeholder, is_required, order)
  - `invoices` — saved invoice instances (if used)

Notes: `file_data` is stored as binary (BYTEA). Be careful to use `Buffer` when reading/writing in Node.

## Key workflows
1. Upload template (`/api/excel/upload`)
   - Reads file with `xlsx`, extracts cells, merges, widths/heights, and stores the raw file as `file_data` in DB.
2. Label a cell (`/api/excel/label`)
   - Creates or updates `cell_labels` row mapping `cell_reference` to a `field_name` and `display_label`.
3. Edit via professional form (`InvoiceEditForm` -> `POST /api/excel/apply-values`)
   - Client sends `cellValues` map (fieldName -> value). Server maps to cell addresses and uses `FormulaCalculator` to recompute formula cells. Returns updated `cells` and metadata for the frontend to render.
   - Important: Client should keep `invoiceData` in sync with server `cells` so subsequent export uses updated values.
4. Export (`/api/excel/export`)
   - Reads template `file_data` binary, applies incoming values to worksheet cells, recalculates formulas via `FormulaCalculator`, and writes a new workbook buffer returned as file download.

## Extending and adding features
- Add new API: create a route under `app/api/excel/`. Use existing `pool` from `lib/db` for DB operations.
- UI components: keep presentational components in `components/ui/*`. Use client components (`'use client'`) for interactivity.
- When changing how `file_data` is stored or read, ensure code paths in `upload`, `template`, `apply-values`, and `export` consistently convert to/from `Buffer`.
- Formula handling: `lib/formula-calculator.ts` is a simplified evaluator. For more complex Excel semantics, consider integrating a more mature library or running Excel-compatible compute server-side.

## Running locally
- Install: `pnpm install` (project uses pnpm)
- Run dev: `pnpm dev`
- Common env: database connection string used by `lib/db` (check environment variables or `.env` if present)

## Tests & checks
- No automated tests are included by default. When adding features, add unit tests for any pure logic (e.g., `formula-calculator`) and integration tests for API endpoints where possible.

## Troubleshooting notes
- If exported file doesn't include updated data, check:
  1. Client is sending the updated `cellValues` map when calling `/api/excel/export`.
  2. `export` route converts `template.file_data` to a `Buffer` before calling `XLSX.read`.
  3. Cell addresses are normalized (strip `$` and uppercase) both when mapping and when writing to `worksheet`.

## Contacts and next steps
- Leave clear PR descriptions and keep commits small when touching template and export logic.
- When adding major changes to Excel handling, add end-to-end manual test steps in this doc.

---
This guide is intentionally concise. If you want, I can expand any section with more code examples or step-by-step developer onboarding instructions.
