-- Migration: add workflows, workflow_rules, labeled_field_configs, invoices, validation_logs
-- Run this after `init-db.sql` or include in your DB migration runner

-- Workflows table
CREATE TABLE IF NOT EXISTS workflows (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  workflow_name VARCHAR(255) UNIQUE NOT NULL,
  description TEXT,
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Rules that apply to a workflow (client information + constraints)
CREATE TABLE IF NOT EXISTS workflow_rules (
  id SERIAL PRIMARY KEY,
  workflow_id INTEGER NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  customer_name VARCHAR(255) NOT NULL,
  customer_vat VARCHAR(50) NOT NULL,
  total_amount DECIMAL(18,2) NOT NULL,
  per_invoice_max DECIMAL(18,2) NOT NULL,
  allowed_months TEXT[],
  starting_invoice_number INTEGER NOT NULL,
  current_invoice_number INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Extended per-template field configuration (display, validation, order)
CREATE TABLE IF NOT EXISTS labeled_field_configs (
  id SERIAL PRIMARY KEY,
  template_id INTEGER REFERENCES excel_templates(id) ON DELETE CASCADE,
  field_name VARCHAR(100) NOT NULL,
  placeholder VARCHAR(255),
  is_required BOOLEAN DEFAULT false,
  validation_rules JSONB,
  display_order INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(template_id, field_name)
);

-- Generated invoices for workflows
CREATE TABLE IF NOT EXISTS invoices (
  id SERIAL PRIMARY KEY,
  workflow_id INTEGER REFERENCES workflows(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES excel_templates(id),
  invoice_number INTEGER NOT NULL,
  invoice_date DATE NOT NULL,
  cell_values JSONB NOT NULL,
  excel_data BYTEA,
  status VARCHAR(50) DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(workflow_id, invoice_number)
);

-- Optional validation logs for invoice checks
CREATE TABLE IF NOT EXISTS validation_logs (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER REFERENCES invoices(id) ON DELETE CASCADE,
  validation_type VARCHAR(100),
  is_valid BOOLEAN,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Add nullable workflow_id on templates so templates can be associated with workflows
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='excel_templates' AND column_name='workflow_id'
  ) THEN
    ALTER TABLE excel_templates
      ADD COLUMN workflow_id INTEGER REFERENCES workflows(id) ON DELETE SET NULL;
  END IF;
END$$;

-- Indexes to speed up common queries
CREATE INDEX IF NOT EXISTS idx_workflows_created ON workflows(created_at);
CREATE INDEX IF NOT EXISTS idx_workflow_rules_workflow ON workflow_rules(workflow_id);
CREATE INDEX IF NOT EXISTS idx_labeled_field_configs_template ON labeled_field_configs(template_id);
CREATE INDEX IF NOT EXISTS idx_invoices_workflow ON invoices(workflow_id);
CREATE INDEX IF NOT EXISTS idx_validation_logs_invoice ON validation_logs(invoice_id);

-- End of migration
