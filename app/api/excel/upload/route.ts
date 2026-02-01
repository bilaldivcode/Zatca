import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { pool } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const saveParam = request.nextUrl.searchParams.get('save') === 'true';

    // Support two modes:
    // 1) Form upload (multipart/form-data) -> parse and if save=true persist to DB
    // 2) JSON body with base64 (used to persist later) -> save to DB when save=true

    let fileName = '';
    let arrayBuffer: ArrayBuffer | null = null;

    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File;

      if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      }

      fileName = file.name;
      arrayBuffer = await file.arrayBuffer();
    } else {
      // JSON path
      const body = await request.json().catch(() => null);
      if (body && body.fileBase64 && body.fileName) {
        fileName = body.fileName;
        arrayBuffer = Buffer.from(body.fileBase64, 'base64').buffer as ArrayBuffer;
      }
    }

    if (!arrayBuffer) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const workbook = XLSX.read(new Uint8Array(arrayBuffer), { cellFormula: true });
    
    // We only support single sheet
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    
    if (!worksheet) {
      return NextResponse.json({ error: 'No worksheet found' }, { status: 400 });
    }

    // Get worksheet range
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    
    // Extract cell data with formatting info - include all cells in range
    const cellsData: any[] = [];
    const mergedCells: any[] = [];
    
    for (let row = range.s.r; row <= range.e.r; row++) {
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
        const cell = worksheet[cellAddress];
        
        // Include all cells in the range, even empty ones for proper rendering
        cellsData.push({
          address: cellAddress,
          row,
          col,
          value: cell?.v || '',
          formula: cell?.f || null,
          type: cell?.t || 'z', // 'z' = empty cell
          format: cell?.z || null,
          style: cell?.s ? JSON.stringify(cell.s) : '{}',
        });
      }
    }

    // Extract merged cells
    if (worksheet['!merges']) {
      for (const merge of worksheet['!merges']) {
        mergedCells.push({
          startRow: merge.s.r,
          startCol: merge.s.c,
          endRow: merge.e.r,
          endCol: merge.e.c,
        });
      }
    }

    // Get column widths - use default if not specified
    const colWidths = worksheet['!cols']?.map((col: any) => col?.wch || 10) || 
                      Array.from({ length: range.e.c - range.s.c + 1 }).map(() => 10);
    
    // Get row heights - use default if not specified  
    const rowHeights = worksheet['!rows']?.map((row: any) => row?.hpt || 20) ||
                       Array.from({ length: range.e.r - range.s.r + 1 }).map(() => 20);

    // If save=true, persist the uploaded file to the database and return templateId.
    const sheetName = workbook.SheetNames[0];

    if (saveParam) {
      const fileBuffer = Buffer.from(arrayBuffer);
      const templateResult = await pool.query(
        `INSERT INTO excel_templates (name, original_file_path, sheet_name, file_data)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [fileName, fileName, sheetName, fileBuffer]
      );

      const templateId = templateResult.rows[0].id;
      return NextResponse.json({ success: true, templateId });
    }

    // Otherwise, return parsed data but do NOT persist; include a base64 representation
    const fileBase64 = Buffer.from(arrayBuffer).toString('base64');

    return NextResponse.json({
      success: true,
      templateId: null,
      fileName,
      fileBase64,
      sheetName,
      range,
      cellsData,
      mergedCells,
      colWidths,
      rowHeights,
    });
  } catch (error) {
    console.error('Error uploading Excel file:', error);
    return NextResponse.json({ error: `Failed to upload Excel file: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}
