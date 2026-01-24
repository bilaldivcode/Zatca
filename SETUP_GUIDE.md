# Setup Guide - Database Configuration

## Current Status
✅ Database configuration files have been created and updated.

## What Was Fixed

### 1. **Missing Environment File (.env.local)**
- **Issue**: `DATABASE_URL` environment variable was not set, causing the error:
  ```
  Error: DATABASE_URL environment variable is not set
  ```
- **Fix**: Created `.env.local` file with a template DATABASE_URL configuration

### 2. **Source Map Configuration**
- **Issue**: Invalid source map warning during development
- **Fix**: Updated `next.config.mjs` with proper source map configuration:
  - Production builds: source maps disabled (smaller bundle)
  - Development: eval-source-map (better debugging)

## Setup Instructions

### Step 1: Configure Your Database Connection

Edit the `.env.local` file in the project root and update the `DATABASE_URL` with your PostgreSQL credentials:

```
DATABASE_URL=postgresql://username:password@localhost:5432/zatca
```

**Connection String Format:**
- `username`: Your PostgreSQL username (default: `postgres`)
- `password`: Your PostgreSQL password
- `localhost:5432`: Your PostgreSQL host and port
- `zatca`: Your database name

**Example for local development with default PostgreSQL setup:**
```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/zatca
```

### Step 2: Create PostgreSQL Database (if not exists)

```sql
CREATE DATABASE zatca;
```

### Step 3: Initialize Database Schema

Run the SQL scripts to set up your database tables:

```bash
psql -U postgres -d zatca -f scripts/init-db.sql
psql -U postgres -d zatca -f scripts/add-template-management.sql
```

### Step 4: Restart the Development Server

```bash
pnpm dev
```

## Database Schema

The application uses the following PostgreSQL tables:

1. **excel_templates** - Stores uploaded Excel file templates
2. **template_forms** - Stores template form configurations
3. **cell_labels** - Maps Excel cells to form fields
4. **invoice_instances** - Stores invoice instances/edited data
5. **invoice_cell_values** - Stores individual cell values for invoices

All tables and indexes are created by the SQL scripts in the `/scripts` folder.

## API Endpoints

All API endpoints in `/app/api/excel/` require the DATABASE_URL to be properly configured:

- `POST /api/excel/upload` - Upload Excel template
- `GET /api/excel/template` - Fetch template data
- `POST /api/excel/label` - Manage cell labels
- `GET /api/excel/invoice` - Fetch invoices
- `POST /api/excel/invoice` - Create invoice
- `PUT /api/excel/invoice` - Update invoice
- `POST /api/excel/export` - Export invoice to Excel

## Troubleshooting

### Database Connection Error
If you still see `DATABASE_URL environment variable is not set`:
1. Ensure `.env.local` file exists in the project root
2. Verify the DATABASE_URL format is correct
3. Restart the development server (`pnpm dev`)
4. Check that PostgreSQL is running

### Connection Refused
- Ensure PostgreSQL service is running on your machine
- Check the host and port in DATABASE_URL
- Verify PostgreSQL credentials are correct

### Database Tables Not Found
- Run the SQL initialization scripts as described in Step 3
- Check that you're connecting to the correct database

## File Changes Made

1. ✅ Created `.env.local` with DATABASE_URL template
2. ✅ Updated `next.config.mjs` with source map configuration
3. ✅ No changes to application functionality or API logic

All changes are configuration-only and do not affect the application's core features.
