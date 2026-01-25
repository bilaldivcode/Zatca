import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { templateId, workflowId } = await request.json();
    if (!templateId || !workflowId) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

    await pool.query('UPDATE excel_templates SET workflow_id = $1 WHERE id = $2', [workflowId, templateId]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error associating template', error);
    return NextResponse.json({ error: 'Failed to associate template' }, { status: 500 });
  }
}
