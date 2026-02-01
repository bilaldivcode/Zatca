import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { pool } from '@/lib/db';
import { FormulaCalculator } from '@/lib/formula-calculator';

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
      if (row.field_name && row.cell_reference) {
        fieldToCellMap.set(String(row.field_name), String(row.cell_reference));
      }
    });

    // Convert incoming keys to cell references. Support field names, raw cell addresses (A1),
    // and legacy keys like `cell_A1`.
    const cellValueMap = new Map<string, any>();
    if (cellValues) {
      for (const [key, value] of Object.entries(cellValues)) {
        let cellRef = fieldToCellMap.get(key as string);

        if (!cellRef) {
          // key may be 'cell_A1' or 'A1' (case-insensitive)
          if (/^cell_[A-Z]+\d+$/i.test(key)) {
            cellRef = (key as string).split('_')[1].toUpperCase();
          } else if (/^[A-Z]+\d+$/i.test(key)) {
            cellRef = (key as string).toUpperCase();
          }
        }

        if (cellRef) {
          // normalize address (strip $ and uppercase)
          const normalized = cellRef.replace(/\$/g, '').toUpperCase();
          cellValueMap.set(normalized, value);
        }
      }
    }

    console.log('[export] incoming cellValues keys:', Object.keys(cellValues || {}));
    console.log('[export] fieldToCellMap entries:', Array.from(fieldToCellMap.entries()).slice(0,50));
    console.log('[export] cellValueMap entries:', Array.from(cellValueMap.entries()).slice(0,50));

    // Read file data (stored as BYTEA or base64); ensure a Buffer is provided
    const fileBuffer = Buffer.isBuffer(template.file_data)
      ? template.file_data
      : Buffer.from(template.file_data);

    // Use SheetJS to read the template (we'll write final XLSX with SheetJS to match workflow exporter)
    const workbook = XLSX.read(fileBuffer, { cellFormula: true, cellStyles: true });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!worksheet['!ref']) {
      return NextResponse.json({ error: 'Invalid worksheet' }, { status: 400 });
    }
    const range = XLSX.utils.decode_range(worksheet['!ref']);
    const cellsData: any[] = [];
    for (let row = range.s.r; row <= range.e.r; row++) {
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
        const cell = worksheet[cellAddress];
        cellsData.push({
          address: cellAddress,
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


    // Initialize cell values with template data (normalize addresses to uppercase)
    const initialCellValues: Record<string, any> = {};
    cellsData.forEach((cell) => {
      const addr = String(cell.address).replace(/\$/g, '').toUpperCase();
      initialCellValues[addr] = cell.value;
    });

    // Apply incoming field values to their cell references
    if (cellValueMap.size > 0) {
      for (const [cellRef, value] of cellValueMap.entries()) {
        const normalized = String(cellRef).replace(/\$/g, '').toUpperCase();
        initialCellValues[normalized] = value;
        cellValueMap.set(normalized, value);
      }
    }

    console.log('[export] initialCellValues sample:', Object.keys(initialCellValues).slice(0,20).map(k=>[k, initialCellValues[k]]));

    // Use FormulaCalculator to recalculate all formula cells
    const calculator = new FormulaCalculator(cellsData, initialCellValues);

    // Apply incoming cell values to the SheetJS worksheet (skip image payloads)
    for (const [cellAddress, newValue] of cellValueMap.entries()) {
      const addr = String(cellAddress).replace(/\$/g, '').toUpperCase();
      try {
        if (newValue && typeof newValue === 'object' && newValue.dataUrl) {
          console.log('[export] skipping image cell value write for', addr);
          continue;
        }
        if (!worksheet[addr]) worksheet[addr] = {} as any;
        if (typeof newValue === 'number') {
          worksheet[addr].t = 'n';
          worksheet[addr].v = newValue;
        } else {
          worksheet[addr].t = 's';
          worksheet[addr].v = newValue == null ? '' : String(newValue);
        }
        console.log('[export] writing cell', addr, 'value:', newValue);
      } catch (e) {
        console.error('Error writing cell to worksheet', addr, e);
      }
    }

    // Apply calculated formula results while preserving formulas using SheetJS fields
    for (const cd of cellsData) {
      if (cd.formula) {
        const addr = String(cd.address).replace(/\$/g, '').toUpperCase();
        const calculatedValue = calculator.getCellValue(addr);
        try {
          if (!worksheet[addr]) worksheet[addr] = {} as any;
          worksheet[addr].f = cd.formula;
          // set v to calculated value (avoid null)
          worksheet[addr].v = calculatedValue == null ? undefined : calculatedValue;
        } catch (e) {
          console.error('Error writing formula to worksheet', addr, e);
        }
      }
    }

    // Write final workbook buffer with SheetJS to match workflow exporter (preserves original structure better)
    const outBuf = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    return new NextResponse(outBuf, {
      headers: {
        'Content-Disposition': `attachment; filename="${invoiceName || 'invoice'}_${Date.now()}.xlsx"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
    });
  } catch (error) {
    console.error('Error exporting Excel:', error);
    return NextResponse.json({ error: `Failed to export Excel: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}
