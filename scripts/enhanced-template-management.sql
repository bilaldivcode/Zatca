-- Enhanced Template Management System
-- This script creates additional tables to support:
-- 1. Saving invoice templates with names for future use
-- 2. Saving template forms and configurations
-- 3. Organizing labeled fields separately from standard fields

-- Add new columns to cell_labels if they don't exist
ALTER TABLE cell_labels ADD COLUMN IF NOT EXISTS display_label VARCHAR(255);
ALTER TABLE cell_labels ADD COLUMN IF NOT EXISTS data_type_override VARCHAR(50);
ALTER TABLE cell_labels ADD COLUMN IF NOT EXISTS is_editable BOOLEAN DEFAULT TRUE;

-- Save template configurations with names (for reusing templates)
CREATE TABLE IF NOT EXISTS saved_template_configs (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  config_name VARCHAR(255) NOT NULL,
  config_description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, config_name)
);

-- Store labeled field configurations (the form structure)
CREATE TABLE IF NOT EXISTS labeled_field_groups (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  group_name VARCHAR(255) NOT NULL,
  group_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, group_name)
);

-- Enhanced cell labels with additional field metadata
CREATE TABLE IF NOT EXISTS labeled_field_configs (
  id SERIAL PRIMARY KEY,
  cell_label_id INTEGER NOT NULL REFERENCES cell_labels(id) ON DELETE CASCADE,
  field_group_id INTEGER REFERENCES labeled_field_groups(id) ON DELETE CASCADE,
  display_label VARCHAR(255) NOT NULL,
  data_type VARCHAR(50) NOT NULL DEFAULT 'text',
  is_required BOOLEAN DEFAULT FALSE,
  is_editable BOOLEAN DEFAULT TRUE,
  placeholder_text TEXT,
  validation_pattern TEXT,
  help_text TEXT,
  field_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(cell_label_id)
);

-- Store form templates (saved form configurations for templates)
CREATE TABLE IF NOT EXISTS form_templates (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  form_name VARCHAR(255) NOT NULL,
  form_description TEXT,
  form_layout JSONB NOT NULL DEFAULT '{}',
  standard_fields_config JSONB,
  labeled_fields_config JSONB,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, form_name)
);

-- Store invoice form instances (track which form was used for each invoice)
CREATE TABLE IF NOT EXISTS invoice_form_mappings (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoice_instances(id) ON DELETE CASCADE,
  form_template_id INTEGER REFERENCES form_templates(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for faster queries if they don't exist
CREATE INDEX IF NOT EXISTS idx_saved_template_configs_template ON saved_template_configs(template_id);
CREATE INDEX IF NOT EXISTS idx_labeled_field_groups_template ON labeled_field_groups(template_id);
CREATE INDEX IF NOT EXISTS idx_labeled_field_configs_group ON labeled_field_configs(field_group_id);
CREATE INDEX IF NOT EXISTS idx_form_templates_template ON form_templates(template_id);
CREATE INDEX IF NOT EXISTS idx_invoice_form_mappings_invoice ON invoice_form_mappings(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_form_mappings_form ON invoice_form_mappings(form_template_id);

-- Commit the changes
COMMIT;

