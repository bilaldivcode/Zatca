import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExcelRenderer } from '@/components/excel-renderer';
import { pool } from '@/lib/db';
import * as XLSX from 'xlsx';

type Props = { params: any };

export default async function TemplatePage({ params }: Props) {
  // `params` may be a Promise in some Next.js setups — await to unwrap.
  const resolvedParams = await params;
  const id = resolvedParams?.id?.toString?.();
  if (!id) return notFound();

  try {
    // Read template + file bytes directly from DB to avoid server-side relative fetch issues
    const tRes = await pool.query('SELECT * FROM excel_templates WHERE id = $1', [id]);
    if (tRes.rows.length === 0) return notFound();
    const templateRow = tRes.rows[0];

    const labelsRes = await pool.query('SELECT * FROM cell_labels WHERE template_id = $1', [id]);

    // parse workbook bytes if present
    let cells: any[] = [];
    let templateMeta: any = {};
    if (templateRow.file_data) {
      try {
        const fileBuffer = Buffer.isBuffer(templateRow.file_data)
          ? templateRow.file_data
          : Buffer.from(templateRow.file_data);
        const workbook = XLSX.read(fileBuffer, { cellFormula: true, cellStyles: true });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        if (worksheet && worksheet['!ref']) {
          const range = XLSX.utils.decode_range(worksheet['!ref']);
          templateMeta.range = range;
          // extract cells
          for (let row = range.s.r; row <= range.e.r; row++) {
            for (let col = range.s.c; col <= range.e.c; col++) {
              const addr = XLSX.utils.encode_cell({ r: row, c: col });
              const c = worksheet[addr];
              cells.push({
                address: addr,
                row,
                col,
                value: c?.v || '',
                formula: c?.f || null,
                type: c?.t || 'z',
                format: c?.z || null,
                style: c?.s ? JSON.stringify(c.s) : '{}',
              });
            }
          }

          if (worksheet['!merges']) {
            templateMeta.mergedCells = worksheet['!merges'].map((m: any) => ({ startRow: m.s.r, startCol: m.s.c, endRow: m.e.r, endCol: m.e.c }));
          }
          templateMeta.colWidths = worksheet['!cols']?.map((c: any) => c?.wch || 10) || [];
          templateMeta.rowHeights = worksheet['!rows']?.map((r: any) => r?.hpt || 20) || [];
        }
      } catch (e) {
        console.error('Error parsing template workbook', e);
      }
    }

    const template = {
      id: templateRow.id,
      name: templateRow.name,
      sheetName: templateRow.sheet_name,
      ...templateMeta,
    };
    const labels = labelsRes.rows || [];

    return (
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-semibold">Template: {template.name || id}</h1>
          <Link href="/templates" className="text-sm text-blue-600">Back to list</Link>
        </div>

        <ExcelRenderer
          cells={cells}
          labels={labels}
          mergedCells={template.mergedCells || []}
          colWidths={template.colWidths || []}
          rowHeights={template.rowHeights || []}
          range={template.range || { s: { r: 0, c: 0 }, e: { r: 20, c: 10 } }}
          invoiceData={{}}
        />
        
      </div>
    );
  } catch (err) {
    console.error('Template page error', err);
    return notFound();
  }
}
