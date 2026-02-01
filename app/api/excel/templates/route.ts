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
    const force = Boolean(body?.force);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid template id' }, { status: 400 });
    }
    // Check for referencing invoices
    const refsRes = await pool.query('SELECT COUNT(*) as cnt FROM invoices WHERE template_id = $1', [id]);
    const refs = Number(refsRes.rows[0]?.cnt || 0);
    if (refs > 0 && !force) {
      return NextResponse.json({ error: 'Template in use by invoices', inUse: true, refs }, { status: 409 });
    }

    // If force, clear references first then delete in a transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (refs > 0) {
        await client.query('UPDATE invoices SET template_id = NULL WHERE template_id = $1', [id]);
      }
      await client.query('DELETE FROM excel_templates WHERE id = $1', [id]);
      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    return NextResponse.json({ success: true, clearedReferences: refs });
  } catch (error) {
    console.error('Error deleting template', error);
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
  }
}
