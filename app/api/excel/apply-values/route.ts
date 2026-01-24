import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import * as XLSX from 'xlsx';
import { FormulaCalculator } from '@/lib/formula-calculator';

export async function POST(request: NextRequest) {
  try {
    const { templateId, cellValues } = await request.json();

    if (!templateId || !cellValues) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Get template
    const templateResult = await pool.query('SELECT * FROM excel_templates WHERE id = $1', [templateId]);
    if (templateResult.rows.length === 0) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const template = templateResult.rows[0];

    // Get cell labels to map field names to cell references
    const labelsResult = await pool.query('SELECT * FROM cell_labels WHERE template_id = $1', [templateId]);
    const labels = labelsResult.rows;
    const fieldToCell = new Map<string, string>();
    labels.forEach((l: any) => fieldToCell.set(l.field_name, l.cell_reference));

    // Parse stored excel file into cells
    const fileBuffer = Buffer.isBuffer(template.file_data) ? template.file_data : Buffer.from(template.file_data);
    const workbook = XLSX.read(fileBuffer, { cellFormula: true, cellStyles: true });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];

    const range = worksheet && worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']) : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

    const cellsData: any[] = [];
    if (worksheet && worksheet['!ref']) {
      for (let row = range.s.r; row <= range.e.r; row++) {
        for (let col = range.s.c; col <= range.e.c; col++) {
          const address = XLSX.utils.encode_cell({ r: row, c: col });
          const cell = worksheet[address];
          cellsData.push({
            address,
            row,
            col,
            value: cell?.v || '',
            formula: cell?.f || null,
            type: cell?.t || 'z',
            format: cell?.z || null,
            style: cell?.s ? JSON.stringify(cell.s) : '{}',
          });
        }
      }
    }

    // Create a map for incoming values (field names to values)
    const incomingValuesMap = new Map<string, any>();
    Object.entries(cellValues).forEach(([fieldName, value]) => {
      incomingValuesMap.set(fieldName, value);
    });

    // Initialize cell value map from template cells
    const initialCellValues: Record<string, any> = {};
    cellsData.forEach((cell) => {
      initialCellValues[cell.address] = cell.value;
    });

    // Apply incoming field values to their cell references
    incomingValuesMap.forEach((value, fieldName) => {
      const cellRef = fieldToCell.get(fieldName);
      if (cellRef) {
        initialCellValues[cellRef] = value;
      }
    });

    // Create formula calculator with updated values
    const calculator = new FormulaCalculator(cellsData, initialCellValues);

    // Rebuild updated cells with formula recalculation
    const updatedCells = cellsData.map((cell) => {
      const updated: any = { ...cell };
      if (cell.formula) {
        // Recalculate formula-based cells
        updated.value = calculator.getCellValue(cell.address);
      } else {
        // Use the value from incoming data or keep original
        const labelForCell = Array.from(fieldToCell.entries()).find(([, c]) => c === cell.address)?.[0];
        if (labelForCell && incomingValuesMap.has(labelForCell)) {
          updated.value = incomingValuesMap.get(labelForCell);
        } else {
          updated.value = initialCellValues[cell.address] || cell.value;
        }
      }
      return updated;
    });

    // Extract mergedCells, colWidths, rowHeights similar to template route
    const mergedCells = worksheet['!merges']?.map((m: any) => ({ startRow: m.s.r, startCol: m.s.c, endRow: m.e.r, endCol: m.e.c })) || [];
    const colWidths = worksheet['!cols']?.map((c: any) => c?.wch || 10) || Array.from({ length: range.e.c - range.s.c + 1 }).map(() => 10);
    const rowHeights = worksheet['!rows']?.map((r: any) => r?.hpt || 20) || Array.from({ length: range.e.r - range.s.r + 1 }).map(() => 20);

    return NextResponse.json({ success: true, cells: updatedCells, mergedCells, colWidths, rowHeights, range });
  } catch (error) {
    console.error('Error applying values:', error);
    return NextResponse.json({ error: 'Failed to apply values' }, { status: 500 });
  }
}
