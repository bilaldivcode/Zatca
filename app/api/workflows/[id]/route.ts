import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const wf = await pool.query('SELECT * FROM workflows WHERE id = $1', [id]);
    if (wf.rows.length === 0) return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });

    const rules = await pool.query('SELECT * FROM workflow_rules WHERE workflow_id = $1', [id]);
    return NextResponse.json({ workflow: wf.rows[0], rules: rules.rows[0] || null });
  } catch (error) {
    console.error('Error fetching workflow', error);
    return NextResponse.json({ error: 'Failed to fetch workflow' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const body = await request.json();
    const { workflowName, description } = body;
    await pool.query('UPDATE workflows SET workflow_name=$1, description=$2, updated_at=NOW() WHERE id=$3', [workflowName, description || null, id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating workflow', error);
    return NextResponse.json({ error: 'Failed to update workflow' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const id = Number(params?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    await pool.query('DELETE FROM workflows WHERE id = $1', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting workflow', error);
    return NextResponse.json({ error: 'Failed to delete workflow' }, { status: 500 });
  }
}
