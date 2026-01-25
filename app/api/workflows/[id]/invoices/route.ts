import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

function monthStrFromDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const workflowId = Number(params?.id);
    if (!Number.isInteger(workflowId) || workflowId <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const res = await pool.query('SELECT * FROM invoices WHERE workflow_id = $1 ORDER BY created_at DESC', [workflowId]);
    return NextResponse.json({ invoices: res.rows });
  } catch (error) {
    console.error('Error fetching invoices', error);
    return NextResponse.json({ error: 'Failed to fetch invoices' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const workflowId = Number(params?.id);
    if (!Number.isInteger(workflowId) || workflowId <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const body = await request.json();
    const { templateId, invoice_number, invoice_date, cell_values } = body;

    if (!cell_values || !invoice_date) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // load workflow rules
    const rulesRes = await pool.query('SELECT * FROM workflow_rules WHERE workflow_id = $1', [workflowId]);
    if (rulesRes.rows.length === 0) return NextResponse.json({ error: 'Workflow rules not found' }, { status: 400 });
    const rules = rulesRes.rows[0];

    // determine invoice number if not provided
    let invNumber = invoice_number;
    if (!invNumber) {
      invNumber = rules.current_invoice_number || rules.starting_invoice_number || 1;
    }

    // Validate uniqueness of invoice number within workflow
    const dup = await pool.query('SELECT id FROM invoices WHERE workflow_id=$1 AND invoice_number=$2', [workflowId, invNumber]);
    if (dup.rows.length > 0) return NextResponse.json({ error: 'Duplicate invoice number' }, { status: 400 });

    // Validate invoice_date allowed months
    const monthStr = monthStrFromDate(invoice_date);
    if (!monthStr) return NextResponse.json({ error: 'Invalid invoice_date' }, { status: 400 });
    if (rules.allowed_months && Array.isArray(rules.allowed_months) && rules.allowed_months.length > 0) {
      if (!rules.allowed_months.includes(monthStr)) {
        return NextResponse.json({ error: 'Invoice date month not allowed' }, { status: 400 });
      }
    }

    // Validate per-invoice max and accumulated total
    const amountRaw = cell_values.total_amount ?? cell_values.total ?? null;
    const amount = amountRaw !== null ? Number(amountRaw) : null;
    if (amount !== null) {
      if (rules.per_invoice_max !== null && rules.per_invoice_max !== undefined) {
        if (Number(amount) > Number(rules.per_invoice_max)) {
          return NextResponse.json({ error: 'Per-invoice amount exceeds limit' }, { status: 400 });
        }
      }

      // accumulated total
      const totRes = await pool.query("SELECT COALESCE(SUM((cell_values->>'total_amount')::numeric),0) as total FROM invoices WHERE workflow_id = $1", [workflowId]);
      const accumulated = Number(totRes.rows[0].total || 0);
      if (rules.total_amount !== null && rules.total_amount !== undefined) {
        if (accumulated + Number(amount) > Number(rules.total_amount)) {
          return NextResponse.json({ error: 'Workflow total amount limit exceeded' }, { status: 400 });
        }
      }
    }

    // Validate customer VAT format if present
    const customerVat = cell_values.customer_vat || cell_values.vat || null;
    if (customerVat) {
      if (!/^\d{15}$/.test(String(customerVat))) {
        return NextResponse.json({ error: 'Invalid customer VAT format' }, { status: 400 });
      }
    }

    // insert invoice
    const ins = await pool.query(
      'INSERT INTO invoices (workflow_id, template_id, invoice_number, invoice_date, cell_values, status) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [workflowId, templateId || null, invNumber, invoice_date, JSON.stringify(cell_values), 'draft']
    );

    // update current invoice number in rules
    await pool.query('UPDATE workflow_rules SET current_invoice_number=$1 WHERE workflow_id=$2', [invNumber, workflowId]);

    return NextResponse.json({ success: true, invoiceId: ins.rows[0].id });
  } catch (error) {
    console.error('Error creating invoice', error);
    return NextResponse.json({ error: 'Failed to create invoice' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const workflowId = Number(params?.id);
    if (!Number.isInteger(workflowId) || workflowId <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    const body = await request.json();
    const invoiceId = Number(body?.invoiceId || body?.id);
    if (!Number.isInteger(invoiceId) || invoiceId <= 0) {
      return NextResponse.json({ error: 'Invalid invoice id' }, { status: 400 });
    }

    // Ensure invoice belongs to workflow before deleting
    const invRes = await pool.query('SELECT id FROM invoices WHERE id = $1 AND workflow_id = $2', [invoiceId, workflowId]);
    if (invRes.rows.length === 0) {
      return NextResponse.json({ error: 'Invoice not found for this workflow' }, { status: 404 });
    }

    await pool.query('DELETE FROM invoices WHERE id = $1', [invoiceId]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting workflow invoice', error);
    return NextResponse.json({ error: 'Failed to delete invoice' }, { status: 500 });
  }
}
