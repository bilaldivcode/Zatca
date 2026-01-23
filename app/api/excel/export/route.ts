import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const { templateId, cellValues, invoiceName } = await request.json();

    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    // Get template
    const templateResult = await pool.query(
      'SELECT * FROM excel_templates WHERE id = $1',
      [templateId]
    );

    if (templateResult.rows.length === 0) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const template = templateResult.rows[0];

    // Get cell labels to map field names to cell references
    const labelsResult = await pool.query(
      'SELECT * FROM cell_labels WHERE template_id = $1',
      [templateId]
    );

    // Create reverse mapping from field_name to cell_reference
    const fieldToCellMap = new Map<string, string>();
    labelsResult.rows.forEach((row: any) => {
      fieldToCellMap.set(row.field_name, row.cell_reference);
    });

    // Convert field names to cell references
    const cellValueMap = new Map<string, any>();
    if (cellValues) {
      for (const [fieldName, value] of Object.entries(cellValues)) {
        const cellRef = fieldToCellMap.get(fieldName as string);
        if (cellRef) {
          cellValueMap.set(cellRef, value);
        }
      }
    }

    // Read file data directly (it's stored as BYTEA)
    const fileBuffer = template.file_data;

    // Create new workbook from template
    const workbook = XLSX.read(fileBuffer, { cellFormula: true });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];

    // Update cell values in worksheet with new data
    for (const [cellReference, value] of cellValueMap.entries()) {
      if (worksheet[cellReference]) {
        worksheet[cellReference].v = value;
        // Remove formula if it was just a value update
        if (worksheet[cellReference].f && typeof value === 'number') {
          // Keep formulas, XLSX will recalculate them
        }
      }
    }

    // Create response with Excel file
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      headers: {
        'Content-Disposition': `attachment; filename="${invoiceName || 'invoice'}_${Date.now()}.xlsx"`,
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });
  } catch (error) {
    console.error('Error exporting Excel:', error);
    return NextResponse.json({ error: `Failed to export Excel: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}
