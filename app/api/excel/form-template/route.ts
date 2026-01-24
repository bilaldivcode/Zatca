import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('templateId');
    const formId = request.nextUrl.searchParams.get('formId');

    if (formId) {
      // Get specific form template with all field configurations
      const result = await pool.query(
        `SELECT ft.*, 
                json_agg(json_build_object(
                  'id', lfc.id,
                  'display_label', lfc.display_label,
                  'data_type', lfc.data_type,
                  'field_name', cl.field_name,
                  'cell_reference', cl.cell_reference,
                  'is_required', lfc.is_required,
                  'is_editable', lfc.is_editable,
                  'placeholder_text', lfc.placeholder_text,
                  'help_text', lfc.help_text,
                  'field_order', lfc.field_order
                )) as fields
         FROM form_templates ft
         LEFT JOIN labeled_field_configs lfc ON ft.id = lfc.form_template_id
         LEFT JOIN cell_labels cl ON lfc.cell_label_id = cl.id
         WHERE ft.id = $1
         GROUP BY ft.id`,
        [formId]
      );

      if (result.rows.length === 0) {
        return NextResponse.json({ error: 'Form template not found' }, { status: 404 });
      }

      return NextResponse.json({ form: result.rows[0] });
    }

    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    // Get all form templates for this template
    const forms = await pool.query(
      'SELECT * FROM form_templates WHERE template_id = $1 AND is_active = TRUE ORDER BY created_at DESC',
      [templateId]
    );

    return NextResponse.json({ forms: forms.rows });
  } catch (error) {
    console.error('Error fetching form templates:', error);
    return NextResponse.json({ error: 'Failed to fetch form templates' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      templateId,
      formName,
      formDescription,
      standardFieldsConfig,
      labeledFieldsConfig,
    } = await request.json();

    if (!templateId || !formName) {
      return NextResponse.json({ error: 'Template ID and form name required' }, { status: 400 });
    }

    // Save form template
    const result = await pool.query(
      `INSERT INTO form_templates (template_id, form_name, form_description, standard_fields_config, labeled_fields_config)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (template_id, form_name) DO UPDATE SET 
         form_description = $3,
         standard_fields_config = $4,
         labeled_fields_config = $5,
         updated_at = NOW()
       RETURNING id`,
      [
        templateId,
        formName,
        formDescription || '',
        JSON.stringify(standardFieldsConfig || {}),
        JSON.stringify(labeledFieldsConfig || {}),
      ]
    );

    return NextResponse.json({
      success: true,
      formId: result.rows[0].id,
      message: 'Form template saved successfully',
    });
  } catch (error) {
    console.error('Error saving form template:', error);
    return NextResponse.json({ error: 'Failed to save form template' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const {
      formId,
      formName,
      formDescription,
      standardFieldsConfig,
      labeledFieldsConfig,
      isActive,
    } = await request.json();

    if (!formId) {
      return NextResponse.json({ error: 'Form ID required' }, { status: 400 });
    }

    await pool.query(
      `UPDATE form_templates 
       SET form_name = COALESCE($2, form_name),
           form_description = COALESCE($3, form_description),
           standard_fields_config = COALESCE($4, standard_fields_config),
           labeled_fields_config = COALESCE($5, labeled_fields_config),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
       WHERE id = $1`,
      [
        formId,
        formName,
        formDescription,
        standardFieldsConfig ? JSON.stringify(standardFieldsConfig) : null,
        labeledFieldsConfig ? JSON.stringify(labeledFieldsConfig) : null,
        isActive !== undefined ? isActive : null,
      ]
    );

    return NextResponse.json({
      success: true,
      message: 'Form template updated successfully',
    });
  } catch (error) {
    console.error('Error updating form template:', error);
    return NextResponse.json({ error: 'Failed to update form template' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const formId = request.nextUrl.searchParams.get('formId');

    if (!formId) {
      return NextResponse.json({ error: 'Form ID required' }, { status: 400 });
    }

    await pool.query(
      'UPDATE form_templates SET is_active = FALSE, updated_at = NOW() WHERE id = $1',
      [formId]
    );

    return NextResponse.json({
      success: true,
      message: 'Form template deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting form template:', error);
    return NextResponse.json({ error: 'Failed to delete form template' }, { status: 500 });
  }
}
