import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import * as XLSX from 'xlsx';

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('id');
    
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

    // Get cell labels for this template
    const labelsResult = await pool.query(
      'SELECT * FROM cell_labels WHERE template_id = $1',
      [templateId]
    );

    // Parse the stored Excel file to extract cell data and formatting
    let cellsData: any[] = [];
    let mergedCells: any[] = [];
    let colWidths: any[] = [];
    let rowHeights: any[] = [];
    let range = { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };

    if (template.file_data) {
      try {
        // Convert buffer to array buffer for XLSX
        const fileBuffer = Buffer.isBuffer(template.file_data) 
          ? template.file_data 
          : Buffer.from(template.file_data);
        
        const workbook = XLSX.read(fileBuffer, { cellFormula: true, cellStyles: true });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];

        if (worksheet && worksheet['!ref']) {
          range = XLSX.utils.decode_range(worksheet['!ref']);

          // Extract cell data with formatting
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

          // Extract merged cells
          if (worksheet['!merges']) {
            mergedCells = worksheet['!merges'].map((merge: any) => ({
              startRow: merge.s.r,
              startCol: merge.s.c,
              endRow: merge.e.r,
              endCol: merge.e.c,
            }));
          }

          // Get column widths
          colWidths = worksheet['!cols']?.map((col: any) => col?.wch || 10) || 
                      Array.from({ length: range.e.c - range.s.c + 1 }).map(() => 10);

          // Get row heights
          rowHeights = worksheet['!rows']?.map((row: any) => row?.hpt || 20) ||
                       Array.from({ length: range.e.r - range.s.r + 1 }).map(() => 20);
        }
      } catch (parseError) {
        console.error('Error parsing Excel file:', parseError);
      }
    }

    return NextResponse.json({
      template: {
        id: template.id,
        name: template.name,
        sheetName: template.sheet_name,
        range,
        mergedCells,
        colWidths,
        rowHeights,
      },
      cells: cellsData,
      labels: labelsResult.rows,
    });
  } catch (error) {
    console.error('Error fetching template:', error);
    return NextResponse.json({ error: 'Failed to fetch template' }, { status: 500 });
  }
}
