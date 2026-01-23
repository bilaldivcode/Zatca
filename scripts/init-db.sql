-- Create tables for Excel invoice editor

-- Store uploaded Excel templates
CREATE TABLE IF NOT EXISTS excel_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  original_file_path TEXT NOT NULL,
  sheet_name VARCHAR(255),
  file_data BYTEA NOT NULL,
  description TEXT,
  is_saved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Store template forms/configurations
CREATE TABLE IF NOT EXISTS template_forms (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  form_name VARCHAR(255) NOT NULL,
  form_config JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, form_name)
);

-- Store cell mappings and labels
CREATE TABLE IF NOT EXISTS cell_labels (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  cell_reference VARCHAR(10) NOT NULL,
  field_name VARCHAR(255) NOT NULL,
  field_type VARCHAR(50) DEFAULT 'text',
  is_required BOOLEAN DEFAULT FALSE,
  default_value TEXT,
  is_manual BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(template_id, cell_reference)
);

-- Store invoice instances/edited data
CREATE TABLE IF NOT EXISTS invoice_instances (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES excel_templates(id) ON DELETE CASCADE,
  invoice_name VARCHAR(255) NOT NULL,
  invoice_data JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Store cell values for each invoice instance
CREATE TABLE IF NOT EXISTS invoice_cell_values (
  id SERIAL PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoice_instances(id) ON DELETE CASCADE,
  cell_reference VARCHAR(10) NOT NULL,
  cell_value TEXT,
  original_formula TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(invoice_id, cell_reference)
);

-- Create indexes for faster queries
CREATE INDEX idx_templates_created ON excel_templates(created_at);
CREATE INDEX idx_cell_labels_template ON cell_labels(template_id);
CREATE INDEX idx_invoice_instances_template ON invoice_instances(template_id);
CREATE INDEX idx_invoice_values_invoice ON invoice_cell_values(invoice_id);
