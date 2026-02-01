import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { FormulaCalculator } from '@/lib/formula-calculator';

export async function POST(request: NextRequest) {
  try {
    const { templateId, cellValues, fileBase64, fileName, labels: incomingLabels } = await request.json();

    if (!cellValues) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let template: any = null;
    let fileBuffer: Buffer;
    let fieldToCell = new Map<string, string>();

    if (templateId) {
      // Get template from DB
      const templateResult = await pool.query('SELECT * FROM excel_templates WHERE id = $1', [templateId]);
      if (templateResult.rows.length === 0) {
        return NextResponse.json({ error: 'Template not found' }, { status: 404 });
      }
      template = templateResult.rows[0];
      // Get cell labels to map field names to cell references
      const labelsResult = await pool.query('SELECT * FROM cell_labels WHERE template_id = $1', [templateId]);
      const labels = labelsResult.rows;
      labels.forEach((l: any) => fieldToCell.set(l.field_name, l.cell_reference));
      // Parse stored excel file into cells
      fileBuffer = Buffer.isBuffer(template.file_data) ? template.file_data : Buffer.from(template.file_data);
    } else if (fileBase64) {
      // Use provided file bytes (unsaved template flow)
      fileBuffer = Buffer.from(fileBase64, 'base64');
      // Build field->cell map from provided labels (client-side labels)
      const labels = Array.isArray(incomingLabels) ? incomingLabels : [];
      labels.forEach((l: any) => {
        if (l.field_name && l.cell_reference) fieldToCell.set(l.field_name, l.cell_reference);
      });
    } else {
      return NextResponse.json({ error: 'Missing templateId or fileBase64' }, { status: 400 });
    }
    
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
          const incomingVal = incomingValuesMap.get(labelForCell);
          if (incomingVal && typeof incomingVal === 'object' && incomingVal.dataUrl) {
            // image payloads are embedded into the workbook; leave cell textual value empty
            updated.value = '';
          } else {
            updated.value = incomingVal;
          }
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

    // If any incoming values are image payloads ({ dataUrl, width?, height? }) embed them into the workbook
    try {
      const imageFields: Array<{ fieldName: string; cellRef: string; payload: any }> = [];
      incomingValuesMap.forEach((value, fieldName) => {
        if (value && typeof value === 'object' && value.dataUrl) {
          const cellRef = fieldToCell.get(fieldName);
          if (cellRef) imageFields.push({ fieldName, cellRef, payload: value });
        }
      });

      if (imageFields.length > 0) {
        const workbook2 = new ExcelJS.Workbook();
        await workbook2.xlsx.load(fileBuffer as unknown as any);
        const sheet = workbook2.worksheets[0];

        for (const imgField of imageFields) {
          const { cellRef, payload } = imgField;
          const m = String(payload.dataUrl || '').match(/^data:(.+);base64,(.*)$/);
          if (!m) {
            console.warn('Skipping non-base64 image payload for', cellRef);
            continue;
          }
          const mime = m[1];
          const base64 = m[2];
          const rawExt = (mime.split('/')[1] || 'png').toLowerCase();
          const extNorm = rawExt === 'jpg' ? 'jpeg' : rawExt === 'jpeg' ? 'jpeg' : rawExt === 'gif' ? 'gif' : 'png';
          const imgBuffer = Buffer.from(base64, 'base64');

          const imageId = workbook2.addImage({ buffer: imgBuffer as unknown as any, extension: extNorm as 'jpeg' | 'png' | 'gif' });

          // determine cell coordinates (0-based)
          const decoded = XLSX.utils.decode_cell(cellRef);
          const col = decoded.c;
          const row = decoded.r;

          // Get actual image dimensions from payload
          let desiredWidth: number | undefined = payload.width && Number(payload.width) ? Number(payload.width) : undefined;
          let desiredHeight: number | undefined = payload.height && Number(payload.height) ? Number(payload.height) : undefined;

          // helper conversions
          const colWidthToPx = (w: number | undefined) => {
            // Approximate: px = floor(w * 7 + 5) where w is 'characters' width
            const ww = typeof w === 'number' ? w : 8.43;
            return Math.floor(ww * 7 + 5);
          };
          const rowHeightToPx = (h: number | undefined) => {
            // Excel row height is in points; px = points * 96/72
            const hh = typeof h === 'number' ? h : 15; // default 15 points
            return Math.floor(hh * (96 / 72));
          };

          try {
            // Check merged area containing this cell (from original worksheet merges)
            const merge = (worksheet['!merges'] || []).find((mrg: any) => {
              return row >= mrg.s.r && row <= mrg.e.r && col >= mrg.s.c && col <= mrg.e.c;
            });

            // Calculate available cell space
            let availableWidth = 100;
            let availableHeight = 100;
            
            if (merge) {
              // sum widths of columns in merged range
              let totalW = 0;
              for (let c = merge.s.c; c <= merge.e.c; c++) {
                const colObj = sheet.getColumn(c + 1);
                totalW += colWidthToPx(colObj.width);
              }
              let totalH = 0;
              for (let r = merge.s.r; r <= merge.e.r; r++) {
                const rowObj = sheet.getRow(r + 1);
                totalH += rowHeightToPx(rowObj.height);
              }
              availableWidth = totalW || 100;
              availableHeight = totalH || 100;
            } else {
              const colObj = sheet.getColumn(col + 1);
              const rowObj = sheet.getRow(row + 1);
              availableWidth = colWidthToPx(colObj.width) || 100;
              availableHeight = rowHeightToPx(rowObj.height) || 100;
            }

            // If we have actual image dimensions from payload, use them but scale to fit better
            if (desiredWidth && desiredHeight) {
              // Calculate aspect ratio
              const imageAspectRatio = desiredWidth / desiredHeight;
              const cellAspectRatio = availableWidth / availableHeight;

              // Scale image to fit within cell while maintaining aspect ratio
              // Allow image to be larger than cell (2-3x) for better visibility
              const maxWidth = availableWidth * 3;
              const maxHeight = availableHeight * 4;

              if (desiredWidth > maxWidth || desiredHeight > maxHeight) {
                if (imageAspectRatio > cellAspectRatio) {
                  // Image is wider - fit to max width
                  desiredWidth = maxWidth;
                  desiredHeight = desiredWidth / imageAspectRatio;
                } else {
                  // Image is taller - fit to max height
                  desiredHeight = maxHeight;
                  desiredWidth = desiredHeight * imageAspectRatio;
                }
              }
              // Ensure minimum size for visibility
              if (desiredWidth < 80) {
                desiredWidth = 80;
                desiredHeight = desiredWidth / imageAspectRatio;
              }
              if (desiredHeight < 80) {
                desiredHeight = 80;
                desiredWidth = desiredHeight * imageAspectRatio;
              }
            } else {
              // Fallback to cell dimensions if no image dimensions provided
              desiredWidth = Math.max(availableWidth, 100);
              desiredHeight = Math.max(availableHeight, 100);
            }

            // Always add image as floating graphic anchored at top-left with given ext
            sheet.addImage(imageId, { 
              tl: { col: col, row: row }, 
              ext: { width: Math.round(desiredWidth), height: Math.round(desiredHeight) } 
            });
          } catch (e) {
            console.error('Failed to add image to sheet for', cellRef, e);
          }
        }

        // persist updated workbook bytes back to DB for this template (only if templateId provided)
        try {
          if (templateId) {
            const updatedBuf = await workbook2.xlsx.writeBuffer();
            // write buffer back to postgres (bytea)
            await pool.query('UPDATE excel_templates SET file_data = $1 WHERE id = $2', [updatedBuf, templateId]);
          }
        } catch (e) {
          console.error('Failed to persist workbook with images:', e);
        }
      }
    } catch (e) {
      console.error('Error while embedding images:', e);
    }

    return NextResponse.json({ success: true, cells: updatedCells, mergedCells, colWidths, rowHeights, range });
  } catch (error) {
    console.error('Error applying values:', error);
    return NextResponse.json({ error: 'Failed to apply values' }, { status: 500 });
  }
}