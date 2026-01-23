import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { templateId, cellReference, fieldName, action } = await request.json();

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
          'UPDATE cell_labels SET field_name = $1 WHERE template_id = $2 AND cell_reference = $3',
          [fieldName, templateId, cellReference]
        );
      } else {
        // Insert
        await pool.query(
          'INSERT INTO cell_labels (template_id, cell_reference, field_name, field_type) VALUES ($1, $2, $3, $4)',
          [templateId, cellReference, fieldName, 'text']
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
