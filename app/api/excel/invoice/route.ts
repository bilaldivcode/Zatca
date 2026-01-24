import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { templateId, invoiceName, cellValues } = await request.json();

    if (!templateId || !invoiceName || !cellValues) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Create invoice instance with JSONB data
    const result = await pool.query(
      'INSERT INTO invoice_instances (template_id, invoice_name, invoice_data) VALUES ($1, $2, $3) RETURNING id',
      [templateId, invoiceName, JSON.stringify(cellValues)]
    );
    
    const invoiceId = result.rows[0].id;

    // Store cell values separately
    for (const [cellReference, value] of Object.entries(cellValues)) {
      await pool.query(
        'INSERT INTO invoice_cell_values (invoice_id, cell_reference, cell_value) VALUES ($1, $2, $3) ON CONFLICT (invoice_id, cell_reference) DO UPDATE SET cell_value = $3',
        [invoiceId, cellReference, value?.toString() || null]
      );
    }

    return NextResponse.json({
      success: true,
      invoiceId,
    });
  } catch (error) {
    console.error('Error creating invoice:', error);
    return NextResponse.json({ error: 'Failed to create invoice' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('templateId');
    const invoiceId = request.nextUrl.searchParams.get('invoiceId');

    if (invoiceId) {
      // return single invoice with its JSON data and cell values
      const invRes = await pool.query('SELECT * FROM invoice_instances WHERE id = $1', [invoiceId]);
      if (invRes.rows.length === 0) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
      const invoice = invRes.rows[0];
      // get cell values
      const vals = await pool.query('SELECT cell_reference, cell_value FROM invoice_cell_values WHERE invoice_id = $1', [invoiceId]);
      const invoiceData: Record<string, any> = {};
      vals.rows.forEach((r: any) => {
        invoiceData[r.cell_reference] = r.cell_value;
      });

      return NextResponse.json({ invoice: { ...invoice, invoice_data: invoiceData } });
    }

    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    const invoices = await pool.query(
      'SELECT * FROM invoice_instances WHERE template_id = $1 ORDER BY created_at DESC',
      [templateId]
    );

    return NextResponse.json({ invoices: invoices.rows });
  } catch (error) {
    console.error('Error fetching invoices:', error);
    return NextResponse.json({ error: 'Failed to fetch invoices' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { invoiceId, cellValues } = await request.json();

    if (!invoiceId || !cellValues) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Update invoice data
    await pool.query(
      'UPDATE invoice_instances SET invoice_data = $1, updated_at = NOW() WHERE id = $2',
      [JSON.stringify(cellValues), invoiceId]
    );

    // Update cell values
    for (const [cellReference, value] of Object.entries(cellValues)) {
      await pool.query(
        'INSERT INTO invoice_cell_values (invoice_id, cell_reference, cell_value) VALUES ($1, $2, $3) ON CONFLICT (invoice_id, cell_reference) DO UPDATE SET cell_value = $3',
        [invoiceId, cellReference, value?.toString() || null]
      );
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error('Error updating invoice:', error);
    return NextResponse.json({ error: 'Failed to update invoice' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { invoiceId } = await request.json();
    if (!invoiceId) {
      return NextResponse.json({ error: 'Missing invoiceId' }, { status: 400 });
    }

    // delete cell values first
    await pool.query('DELETE FROM invoice_cell_values WHERE invoice_id = $1', [invoiceId]);
    // delete invoice instance
    await pool.query('DELETE FROM invoice_instances WHERE id = $1', [invoiceId]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting invoice:', error);
    return NextResponse.json({ error: 'Failed to delete invoice' }, { status: 500 });
  }
}
