import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const workflowId = request.nextUrl.searchParams.get('workflowId');
    let res;
    if (workflowId) {
      res = await pool.query('SELECT id, name, sheet_name, created_at FROM excel_templates WHERE workflow_id = $1 ORDER BY created_at DESC', [workflowId]);
    } else {
      res = await pool.query('SELECT id, name, sheet_name, created_at FROM excel_templates ORDER BY created_at DESC');
    }
    return NextResponse.json({ templates: res.rows });
  } catch (error) {
    console.error('Error fetching templates', error);
    return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const id = Number(body?.templateId || body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid template id' }, { status: 400 });
    }

    await pool.query('DELETE FROM excel_templates WHERE id = $1', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting template', error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
