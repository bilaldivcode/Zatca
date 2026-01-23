import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('id');
    
    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    // Get template
    const templateResult = await pool.query(
      'SELECT * FROM excel_templates WHERE id = $1',
      [templateId]
    );

    if (templateResult.rows.length === 0) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const template = templateResult.rows[0];

    // Get cell labels for this template
    const labelsResult = await pool.query(
      'SELECT * FROM cell_labels WHERE template_id = $1',
      [templateId]
    );

    return NextResponse.json({
      template,
      labels: labelsResult.rows,
    });
  } catch (error) {
    console.error('Error fetching template:', error);
    return NextResponse.json({ error: 'Failed to fetch template' }, { status: 500 });
  }
}
