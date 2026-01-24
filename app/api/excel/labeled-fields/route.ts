import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('templateId');

    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    // Get all labeled fields for this template with metadata
    const result = await pool.query(
      `SELECT 
        cl.id,
        cl.cell_reference,
        cl.field_name,
        cl.field_type,
        cl.display_label,
        cl.data_type_override,
        cl.is_editable,
        lfc.data_type,
        lfc.display_label as detailed_label,
        lfc.is_required,
        lfc.placeholder_text,
        lfc.help_text,
        lfc.field_order
       FROM cell_labels cl
       LEFT JOIN labeled_field_configs lfc ON cl.id = lfc.cell_label_id
       WHERE cl.template_id = $1
       ORDER BY COALESCE(lfc.field_order, 0), cl.cell_reference`,
      [templateId]
    );

    return NextResponse.json({ fields: result.rows });
  } catch (error) {
    console.error('Error fetching labeled fields:', error);
    return NextResponse.json({ error: 'Failed to fetch labeled fields' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      cellLabelId,
      displayLabel,
      dataType,
      isRequired,
      isEditable,
      placeholderText,
      helpText,
      fieldOrder,
    } = await request.json();

    if (!cellLabelId) {
      return NextResponse.json({ error: 'Cell label ID required' }, { status: 400 });
    }

    // Check if configuration already exists
    const existing = await pool.query(
      'SELECT id FROM labeled_field_configs WHERE cell_label_id = $1',
      [cellLabelId]
    );

    let result;
    if (existing.rows.length > 0) {
      // Update existing
      result = await pool.query(
        `UPDATE labeled_field_configs
         SET display_label = COALESCE($2, display_label),
             data_type = COALESCE($3, data_type),
             is_required = COALESCE($4, is_required),
             is_editable = COALESCE($5, is_editable),
             placeholder_text = COALESCE($6, placeholder_text),
             help_text = COALESCE($7, help_text),
             field_order = COALESCE($8, field_order),
             updated_at = NOW()
         WHERE cell_label_id = $1
         RETURNING id`,
        [
          cellLabelId,
          displayLabel,
          dataType,
          isRequired !== undefined ? isRequired : null,
          isEditable !== undefined ? isEditable : null,
          placeholderText,
          helpText,
          fieldOrder !== undefined ? fieldOrder : null,
        ]
      );
    } else {
      // Insert new
      result = await pool.query(
        `INSERT INTO labeled_field_configs
         (cell_label_id, display_label, data_type, is_required, is_editable, placeholder_text, help_text, field_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          cellLabelId,
          displayLabel || '',
          dataType || 'text',
          isRequired !== undefined ? isRequired : false,
          isEditable !== undefined ? isEditable : true,
          placeholderText || '',
          helpText || '',
          fieldOrder !== undefined ? fieldOrder : 0,
        ]
      );
    }

    return NextResponse.json({
      success: true,
      configId: result.rows[0].id,
      message: 'Labeled field configuration saved successfully',
    });
  } catch (error) {
    console.error('Error saving labeled field config:', error);
    return NextResponse.json({ error: 'Failed to save labeled field configuration' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const configId = request.nextUrl.searchParams.get('configId');

    if (!configId) {
      return NextResponse.json({ error: 'Config ID required' }, { status: 400 });
    }

    await pool.query('DELETE FROM labeled_field_configs WHERE id = $1', [configId]);

    return NextResponse.json({
      success: true,
      message: 'Labeled field configuration deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting labeled field config:', error);
    return NextResponse.json({ error: 'Failed to delete labeled field configuration' }, { status: 500 });
  }
}
