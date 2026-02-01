import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

// Atomically compute and reserve the next invoice number for a workflow
export async function POST(request: NextRequest, ctx: any) {
  try {
    const params = await ctx.params;
    const workflowId = Number(params?.id);
    if (!Number.isInteger(workflowId) || workflowId <= 0) {
      return NextResponse.json({ error: 'Invalid workflow id' }, { status: 400 });
    }

    // Read optional body parameters to control increment range
    const body = await request.json().catch(() => ({}));
    const minInc = Number.isFinite(Number(body?.minInc)) ? Math.max(1, Number(body.minInc)) : 150;
    const maxInc = Number.isFinite(Number(body?.maxInc)) ? Math.max(minInc, Number(body.maxInc)) : 300;

    // Acquire a client for transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Lock the workflow_rules row
      const sel = await client.query('SELECT current_invoice_number, starting_invoice_number FROM workflow_rules WHERE workflow_id = $1 FOR UPDATE', [workflowId]);
      if (sel.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Workflow rules not found' }, { status: 404 });
      }

      const row = sel.rows[0];
      const current = (row.current_invoice_number === null || row.current_invoice_number === undefined) ? null : Number(row.current_invoice_number);
      const starting = (row.starting_invoice_number === null || row.starting_invoice_number === undefined) ? 0 : Number(row.starting_invoice_number);

      const currentNum = (current === null || Number.isNaN(Number(current))) ? NaN : Number(current);
      const startingNum = Number.isFinite(Number(starting)) ? Number(starting) : 0;
      const base = Number.isFinite(currentNum) ? currentNum : startingNum;

      // support deterministic increment when requested
      let inc = Math.floor(Math.random() * (maxInc - minInc + 1)) + minInc; // default random between minInc..maxInc
      if (body?.deterministic) {
        const seed = `${workflowId}:${base}`;
        // simple FNV-1a hash to produce a deterministic number
        let h = 2166136261;
        for (let i = 0; i < seed.length; i++) {
          h ^= seed.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        const range = (maxInc - minInc + 1) || 1;
        inc = (h >>> 0) % range + minInc;
      }

      const next = base + inc;

      await client.query('UPDATE workflow_rules SET current_invoice_number = $1 WHERE workflow_id = $2', [next, workflowId]);
      await client.query('COMMIT');

      return NextResponse.json({ success: true, nextInvoiceNumber: next, increment: inc });
    } catch (txErr) {
      await client.query('ROLLBACK');
      console.error('Transaction error reserving next invoice number', txErr);
      return NextResponse.json({ error: 'Failed to reserve next invoice number' }, { status: 500 });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error in next-number endpoint', error);
    return NextResponse.json({ error: 'Failed to compute next invoice number' }, { status: 500 });
  }
}
