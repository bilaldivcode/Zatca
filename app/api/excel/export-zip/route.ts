import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { pool } from '@/lib/db';
import { FormulaCalculator } from '@/lib/formula-calculator';
import archiver from 'archiver';

export async function POST(request: NextRequest) {
  try {
    const { templateId, invoiceIds } = await request.json();

    if (!templateId || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
      return NextResponse.json({ error: 'templateId and invoiceIds required' }, { status: 400 });
    }

    // Load template
    const templateResult = await pool.query('SELECT * FROM excel_templates WHERE id = $1', [templateId]);
    if (templateResult.rows.length === 0) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }
    const template = templateResult.rows[0];

    // Normalize file buffer
    const fileBuffer = Buffer.isBuffer(template.file_data) ? template.file_data : Buffer.from(template.file_data);

    // Create archive stream using archiver
    const archive = archiver('zip', { zlib: { level: 9 } });

    const passthrough = new (require('stream').PassThrough)();
    archive.pipe(passthrough);

    // For each invoiceId, build a workbook buffer and append to zip
    for (const invoiceId of invoiceIds) {
      // Fetch invoice instance and its cell values
      const invRes = await pool.query('SELECT * FROM invoice_instances WHERE id = $1', [invoiceId]);
      if (invRes.rows.length === 0) continue;
      const invoice = invRes.rows[0];

      const cellValsRes = await pool.query('SELECT cell_reference, cell_value FROM invoice_cell_values WHERE invoice_id = $1', [invoiceId]);
      const cellValues: Record<string, any> = {};
      cellValsRes.rows.forEach((r: any) => {
        if (r.cell_reference) {
          cellValues[String(r.cell_reference).replace(/\$/g, '').toUpperCase()] = r.cell_value;
        }
      });

      // Read workbook fresh from template buffer
      const workbook = XLSX.read(fileBuffer, { cellFormula: true });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const range = XLSX.utils.decode_range(worksheet['!ref']);

      const cellsData: any[] = [];
      for (let row = range.s.r; row <= range.e.r; row++) {
        for (let col = range.s.c; col <= range.e.c; col++) {
          const addr = XLSX.utils.encode_cell({ r: row, c: col });
          const cell = worksheet[addr];
          cellsData.push({ address: addr, row, col, value: cell?.v || '', formula: cell?.f || null, type: cell?.t || 'z', format: cell?.z || null, style: cell?.s ? JSON.stringify(cell.s) : '{}' });
        }
      }

      // Initialize initialValues
      const initialValues: Record<string, any> = {};
      cellsData.forEach((c) => { initialValues[String(c.address).replace(/\$/g, '').toUpperCase()] = c.value; });

      // Apply cellValues
      Object.entries(cellValues).forEach(([k, v]) => { initialValues[k.replace(/\$/g, '').toUpperCase()] = v; });

      // Recalculate formulas
      const calculator = new FormulaCalculator(cellsData, initialValues);
      cellsData.forEach((cell) => {
        if (cell.formula) {
          const addr = String(cell.address).replace(/\$/g, '').toUpperCase();
          const calc = calculator.getCellValue(addr);
          if (!worksheet[addr]) worksheet[addr] = { t: typeof calc === 'number' ? 'n' : 's', v: calc };
          else worksheet[addr].v = calc;
        }
      });

      // Write workbook buffer
      const wbBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      const filename = `${invoice.invoice_name || 'invoice'}_${invoiceId}.xlsx`;

      archive.append(wbBuffer, { name: filename });
    }

    await archive.finalize();

    return new NextResponse(passthrough, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="invoices_${Date.now()}.zip"`,
      },
    });
  } catch (error) {
    console.error('Error exporting zip:', error);
    return NextResponse.json({ error: `Failed to export zip: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}
