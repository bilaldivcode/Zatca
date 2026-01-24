import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { templateId, cellReference, fieldName, displayLabel, dataType, action } = await request.json();

    if (!templateId || !cellReference) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (action === 'add' || action === 'update') {
      if (!fieldName) {
        return NextResponse.json({ error: 'Field name required' }, { status: 400 });
      }

      // Check if label already exists
      const existing = await pool.query(
        'SELECT * FROM cell_labels WHERE template_id = $1 AND cell_reference = $2',
        [templateId, cellReference]
      );

      if (existing.rows.length > 0) {
        // Update
        await pool.query(
          `UPDATE cell_labels 
           SET field_name = $1, 
               display_label = $2, 
               data_type_override = $3,
               is_editable = TRUE
           WHERE template_id = $4 AND cell_reference = $5`,
          [fieldName, displayLabel || fieldName, dataType || 'text', templateId, cellReference]
        );
      } else {
        // Insert
        await pool.query(
          `INSERT INTO cell_labels (template_id, cell_reference, field_name, field_type, display_label, data_type_override, is_editable)
           VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
          [templateId, cellReference, fieldName, dataType || 'text', displayLabel || fieldName, dataType || 'text']
        );
      }

      return NextResponse.json({ success: true, action: 'added' });
    }

    if (action === 'delete') {
      await pool.query(
        'DELETE FROM cell_labels WHERE template_id = $1 AND cell_reference = $2',
        [templateId, cellReference]
      );

      return NextResponse.json({ success: true, action: 'deleted' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Error managing cell labels:', error);
    return NextResponse.json({ error: 'Failed to manage labels' }, { status: 500 });
  }
}
