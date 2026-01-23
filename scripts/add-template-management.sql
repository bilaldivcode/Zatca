-- Add new columns to existing tables
ALTER TABLE excel_templates 
ADD COLUMN IF NOT EXISTS is_saved BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS description TEXT;

-- Create template forms table for saving form configurations
CREATE TABLE IF NOT EXISTS template_forms (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  form_name VARCHAR(255) NOT NULL,
  form_config JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, form_name)
);

-- Add is_manual column to cell_labels
ALTER TABLE cell_labels
ADD COLUMN IF NOT EXISTS is_manual BOOLEAN DEFAULT FALSE;

-- Create index for template forms
CREATE INDEX IF NOT EXISTS idx_template_forms_template_id ON template_forms(template_id);
