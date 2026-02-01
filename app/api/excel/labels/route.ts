import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

// Batch insert/update labels for a template inside a single request/transaction
export async function POST(request: NextRequest) {
  try {
    const { templateId, labels } = await request.json();

    if (!templateId || !Array.isArray(labels)) {
      return NextResponse.json({ error: 'Missing templateId or labels array' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (const l of labels) {
        const cellReference = l.cell_reference || l.cellReference;
        const fieldName = l.field_name || l.fieldName;
        const displayLabel = l.display_label || l.displayLabel || fieldName;
        const dataType = l.data_type_override || l.dataType || 'text';

        if (!cellReference || !fieldName) continue;

        // Check existing row
        const existing = await client.query(
          'SELECT id FROM cell_labels WHERE template_id = $1 AND cell_reference = $2',
          [templateId, cellReference]
        );

        if (existing.rows.length > 0) {
          await client.query(
            `UPDATE cell_labels
             SET field_name = $1,
                 display_label = $2,
                 data_type_override = $3,
                 is_editable = TRUE
             WHERE template_id = $4 AND cell_reference = $5`,
            [fieldName, displayLabel, dataType, templateId, cellReference]
          );
        } else {
          await client.query(
            `INSERT INTO cell_labels (template_id, cell_reference, field_name, field_type, display_label, data_type_override, is_editable)
             VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
            [templateId, cellReference, fieldName, dataType, displayLabel, dataType]
          );
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('Error in batch labels save:', err);
      return NextResponse.json({ error: 'Failed to save labels' }, { status: 500 });
    } finally {
      client.release();
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Batch labels error:', error);
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export const dynamic = 'force-dynamic';
