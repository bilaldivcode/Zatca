import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET() {
  try {
    const res = await pool.query('SELECT * FROM workflows ORDER BY created_at DESC');
    return NextResponse.json({ workflows: res.rows });
  } catch (error) {
    console.error('Error fetching workflows', error);
    return NextResponse.json({ error: 'Failed to fetch workflows' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { workflowName, description, clientInfo } = body;

    if (!workflowName || !clientInfo) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // create workflow
    const wf = await pool.query(
      'INSERT INTO workflows (workflow_name, description) VALUES ($1, $2) RETURNING *',
      [workflowName, description || null]
    );

    const workflowId = wf.rows[0].id;

    // create workflow rules / client info
    await pool.query(
      `INSERT INTO workflow_rules (
        workflow_id, customer_name, customer_vat, total_amount, per_invoice_max, allowed_months, starting_invoice_number, current_invoice_number
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$7)`,
      [
        workflowId,
        clientInfo.customerName || '',
        clientInfo.customerVat || '',
        clientInfo.totalAmount || 0,
        clientInfo.perInvoiceMax || 0,
        clientInfo.allowedMonths || null,
        clientInfo.startingInvoiceNumber || 1,
      ]
    );

    // if a templateId is provided, associate it with the workflow
    if (body.templateId) {
      await pool.query('UPDATE excel_templates SET workflow_id = $1 WHERE id = $2', [workflowId, body.templateId]);
    }

    return NextResponse.json({ success: true, workflowId });
  } catch (error) {
    console.error('Error creating workflow', error);
    return NextResponse.json({ error: 'Failed to create workflow' }, { status: 500 });
  }
}
