# Enhanced Template Management Features - Setup Guide

## New Database Tables Created

Run the following SQL script to enable all new features:

```bash
psql -U postgres -d zatca -f scripts/enhanced-template-management.sql
```

### Tables Created:
1. **saved_template_configs** - Store named template configurations for reuse
2. **labeled_field_groups** - Organize labeled fields into logical groups  
3. **labeled_field_configs** - Store enhanced metadata for labeled fields
4. **form_templates** - Save complete form configurations
5. **invoice_form_mappings** - Track which form was used for each invoice

### Columns Added to cell_labels:
- `display_label` - User-friendly label for the field
- `data_type_override` - Override the detected data type
- `is_editable` - Whether this field can be edited

## New Features

### 1. **Professional Form Editor**
- Separate view showing "Invoice Information" and "Additional Details" sections
- Fields are properly formatted with input validation
- Support for 8+ data types (Text, Number, Decimal, Arabic Text, Date, Formula, Image, Currency)
- Collapsible sections for better organization

**Location:** Toggle with "📋 Professional Form" button in the main toolbar

### 2. **Save Template Configuration**
- Save invoice templates with meaningful names for future use
- Add descriptions to remember template purpose
- Quickly access saved templates

**Usage:**
- Click "Save Template" button in top toolbar
- Enter configuration name and optional description
- Saved templates are listed for quick reference

### 3. **Enhanced Cell Labeling**
- When adding labels to cells, now specify:
  - **Field Name** (internal) - snake_case identifier
  - **Display Label** - How it appears in forms
  - **Data Type** - Control how field behaves

**Data Types Supported:**
- `text` - Standard text input
- `number` - Integer input
- `decimal` - Decimal number input
- `arabic_text` - RTL text for Arabic
- `date` - Date picker
- `formula` - Auto-calculated fields
- `image` - Image upload
- `currency` - Currency input with SAR prefix

### 4. **Separate Form Sections**
- **Invoice Information** - Standard fields from Excel template
- **Additional Details** - Custom labeled fields added manually
- Both sections collapsible for focused editing

### 5. **Quick Edit Sidebar (Legacy)**
- Still available for quick field edits
- Toggle with "Quick Edit" button
- Shows all fields in a compact sidebar view

## API Endpoints

### Template Configuration Management
```
POST   /api/excel/template-config           - Save template config
GET    /api/excel/template-config           - List saved configs
DELETE /api/excel/template-config?configId  - Delete config
```

### Form Template Management
```
POST   /api/excel/form-template             - Create/save form template
GET    /api/excel/form-template             - List form templates
PUT    /api/excel/form-template             - Update form template
DELETE /api/excel/form-template?formId      - Delete form template
```

### Labeled Fields Management
```
POST   /api/excel/labeled-fields            - Save field configuration
GET    /api/excel/labeled-fields            - Get all labeled fields
DELETE /api/excel/labeled-fields?configId   - Delete field configuration
```

### Enhanced Label API
```
POST   /api/excel/label                     - Now supports: displayLabel, dataType
```

## UI Changes

### Main Page Layout
1. **Top Toolbar** - New buttons for Professional Form view and template saving
2. **Professional Form** - New collapsible form editor with two sections
3. **Template Preview** - Still shows Excel grid for cell selection
4. **Quick Edit Sidebar** - Optional sidebar for quick edits (default hidden)

### Dialogs
- **Cell Label Dialog** - Enhanced with display label and data type selection
- **Save Template Dialog** - New dialog for saving template configurations

## Migration Steps

### 1. Update Database
```bash
cd scripts
psql -U postgres -d zatca -f enhanced-template-management.sql
```

### 2. Restart Development Server
```bash
pnpm dev
```

### 3. Test New Features
- Upload an invoice template
- Click cells to add labels (now with data type support)
- Use Professional Form button to see new form layout
- Click "Save Template" to save configuration

## Backward Compatibility

✅ **All existing features preserved:**
- Excel file upload works unchanged
- Cell labeling still works (enhanced)
- Invoice creation and export unchanged
- Edit sidebar still available
- All existing databases queries work

⚠️ **No breaking changes** - You can use new features alongside existing functionality

## Professional Form Example

When you create a form with labeled fields, users will see:

```
┌─ Invoice Information ─────────────────────┐
│ Invoice Number:          [________]        │
│ Invoice Date:            [________]        │
│ Customer Name:           [________]        │
└──────────────────────────────────────────┘

┌─ Additional Details ──────────────────────┐
│ Tax Amount:              [________]        │
│ Discount:                [________]        │
│ Notes:                   [_______]         │
└──────────────────────────────────────────┘
```

## Tips for Best Results

1. **Use Display Labels** - Make field labels user-friendly
2. **Select Correct Data Type** - Improves validation and UX
3. **Save Templates** - Reuse the same template configuration
4. **Organize Fields** - Use clear, logical field names

## Troubleshooting

### Database Schema Error
If you get an error running the SQL script, ensure:
- PostgreSQL is running
- You're connected to the correct database (`zatca`)
- User has proper permissions

### Form Not Showing
- Check that template has labeled fields (cells with labels)
- Click cells to add labels if needed
- Toggle "Professional Form" button to show/hide

### Data Type Not Applied
- When adding new labels, select data type in the dialog
- Existing labels can be updated via cell label dialog
- Test with a new cell label first
