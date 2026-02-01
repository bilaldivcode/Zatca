import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { pool } from '@/lib/db';
import archiver from 'archiver';
import { PassThrough } from 'stream';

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
    const fileBuffer = Buffer.isBuffer(template.file_data) 
      ? template.file_data 
      : Buffer.from(template.file_data);

    // Create archive stream using archiver
    const archive = archiver('zip', { zlib: { level: 9 } });
    const passthrough = new PassThrough();
    archive.pipe(passthrough);

    // For each invoiceId, build a workbook buffer and append to zip
    for (const invoiceId of invoiceIds) {
      try {
        // Fetch invoice instance and its cell values
        const invRes = await pool.query('SELECT * FROM invoice_instances WHERE id = $1', [invoiceId]);
        if (invRes.rows.length === 0) {
          console.warn('Invoice not found:', invoiceId);
          continue;
        }
        const invoice = invRes.rows[0];

        const cellValsRes = await pool.query(
          'SELECT cell_reference, cell_value FROM invoice_cell_values WHERE invoice_id = $1', 
          [invoiceId]
        );
        
        const cellValues: Record<string, any> = {};
        cellValsRes.rows.forEach((r: any) => {
          if (r.cell_reference) {
            cellValues[String(r.cell_reference).replace(/\$/g, '').toUpperCase()] = r.cell_value;
          }
        });

        // Load a fresh copy of the workbook for this invoice using ExcelJS
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(fileBuffer);
        
        const worksheet = workbook.worksheets[0];
        if (!worksheet) {
          console.warn('Template worksheet missing for invoice', invoiceId);
          continue;
        }

        // Apply cell values to the worksheet (preserves all formatting and images)
        Object.entries(cellValues).forEach(([cellAddress, value]) => {
          try {
            // Skip image payloads - they're already embedded
            if (value && typeof value === 'object' && (value as any).dataUrl) {
              return;
            }

            const cell = worksheet.getCell(cellAddress);
            
            // Preserve existing cell formatting
            const existingStyle = { ...cell.style };
            
            // Set the value
            if (typeof value === 'number') {
              cell.value = value;
            } else if (value == null || value === '') {
              cell.value = '';
            } else {
              cell.value = String(value);
            }
            
            // Restore the formatting
            cell.style = existingStyle;
          } catch (e) {
            console.error('Error setting cell value', cellAddress, e);
          }
        });

        // Write workbook buffer
        const wbBuffer = await workbook.xlsx.writeBuffer();
        const filename = `${invoice.invoice_name || 'invoice'}_${invoiceId}.xlsx`;

        archive.append(wbBuffer, { name: filename });
      } catch (err) {
        console.error('Error processing invoice', invoiceId, err);
        // Continue with next invoice even if one fails
      }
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
    return NextResponse.json({ 
      error: `Failed to export zip: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}