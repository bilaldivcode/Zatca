'use client';

import React, { useMemo, useState } from 'react';
import { parseExcelStyle, cellStyleToCSS } from '@/lib/cell-styling';
import { FormulaCalculator } from '@/lib/formula-calculator';

interface Cell {
  address: string;
  row_index: number;
  col_index: number;
  cell_value: string | number | null;
  formula: string | null;
  cell_type: string;
  format: string | null;
  style: string;
}

interface CellLabel {
  cell_reference: string;
  field_name: string;
}

interface MergeCell {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

interface ExcelRendererProps {
  cells: Cell[];
  labels: CellLabel[];
  mergedCells: MergeCell[];
  colWidths: any[];
  rowHeights: any[];
  range: { s: { r: number; c: number }; e: { r: number; c: number } };
  onCellSelect: (address: string, row: number, col: number) => void;
  selectedCell?: string;
  invoiceData?: Record<string, any>;
}

const CELL_WIDTH_UNIT = 8; // pixels per Excel column unit (reduced to match original scale)
const CELL_HEIGHT = 20; // pixels per row

export function ExcelRenderer({
  cells,
  labels,
  mergedCells,
  colWidths,
  rowHeights,
  range,
  onCellSelect,
  selectedCell,
  invoiceData = {},
}: ExcelRendererProps) {
  const cellLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    if (labels && Array.isArray(labels)) {
      labels.forEach((label) => {
        map.set(label.cell_reference, label.field_name);
      });
    }
    return map;
  }, [labels]);

  const cellMap = useMemo(() => {
    const map = new Map<string, Cell>();
    if (cells && Array.isArray(cells)) {
      cells.forEach((cell) => {
        map.set(cell.address, cell);
      });
    }
    return map;
  }, [cells]);

  // Create a formula calculator for this sheet and apply invoiceData values
  const calculator = useMemo(() => {
    return new FormulaCalculator(cells || [], {});
  }, [cells]);

  const DEBUG = typeof window !== 'undefined' && window.location.search.includes('debug=excel');
  const lastAppliedRef = React.useRef<string>('');
  const [, setRenderTick] = React.useState(0);

  // When invoiceData or labels change, set cell values in the calculator
  React.useEffect(() => {
    if (!calculator) return;
    try {
      const snapshot = JSON.stringify(invoiceData || {});
      if (lastAppliedRef.current === snapshot) {
        if (DEBUG) console.debug('[ExcelRenderer] invoiceData unchanged, skipping apply');
        return;
      }
      lastAppliedRef.current = snapshot;

      // apply invoiceData values to their mapped cell addresses
      if (labels && Array.isArray(labels)) {
        const applied: any = {};
        labels.forEach((lbl: any) => {
          const addr = lbl.cell_reference;
          const field = lbl.field_name;
          if (field && invoiceData && Object.prototype.hasOwnProperty.call(invoiceData, field)) {
            const v = invoiceData[field];
            calculator.setCellValue(addr, v);
            applied[addr] = v;
          }
        });
        if (DEBUG) console.debug('[ExcelRenderer] applied invoiceData -> addr map', applied);
        // force a re-render so render-time reads reflect calculator updates
        setRenderTick((t) => t + 1);
      }
    } catch (err) {
      if (DEBUG) console.error('[ExcelRenderer] apply error', err);
    }
  }, [calculator, invoiceData, labels]);

  const isMergedCell = (row: number, col: number): boolean => {
    for (const merge of mergedCells) {
      if (
        row >= merge.startRow &&
        row <= merge.endRow &&
        col >= merge.startCol &&
        col <= merge.endCol
      ) {
        return true;
      }
    }
    return false;
  };

  const getMergeInfo = (row: number, col: number) => {
    for (const merge of mergedCells) {
      if (
        row >= merge.startRow &&
        row <= merge.endRow &&
        col >= merge.startCol &&
        col <= merge.endCol
      ) {
        return {
          rowSpan: merge.endRow - merge.startRow + 1,
          colSpan: merge.endCol - merge.startCol + 1,
          isStart: row === merge.startRow && col === merge.startCol,
        };
      }
    }
    return null;
  };

  const getColumnWidth = (col: number) => {
    if (!colWidths || !Array.isArray(colWidths)) return CELL_WIDTH_UNIT;
    const width = colWidths[col];
    if (typeof width === 'number') {
      return width * CELL_WIDTH_UNIT;
    }
    if (width && typeof width === 'object' && width.wch) {
      return width.wch * CELL_WIDTH_UNIT;
    }
    return CELL_WIDTH_UNIT;
  };

  const getRowHeight = (row: number) => {
    if (!rowHeights || !Array.isArray(rowHeights)) return CELL_HEIGHT;
    const height = rowHeights[row];
    if (typeof height === 'number') {
      return height;
    }
    if (height && typeof height === 'object' && height.hpx) {
      return height.hpx;
    }
    return CELL_HEIGHT;
  };

  const getCellValue = (address: string) => {
    // Prefer calculator-evaluated value (handles formulas and applied invoiceData)
    try {
      const val = calculator.getCellValue(address);
      if (val !== undefined && val !== null) return val;
    } catch (e) {
      // fallthrough
    }

    const label = cellLabelMap.get(address);
    if (label && invoiceData[label] !== undefined) {
      return invoiceData[label];
    }
    const cell = cellMap.get(address);
    // Support both 'value' and 'cell_value' property names
    return cell?.value || cell?.cell_value || '';
  };

  const parseCellStyle = (styleJson: string) => {
    try {
      const style = JSON.parse(styleJson);
      const cssStyle: React.CSSProperties = {};

      if (style.font) {
        cssStyle.fontFamily = style.font.name || 'Arial';
        cssStyle.fontSize = `${style.font.sz || 11}pt`;
        if (style.font.b) cssStyle.fontWeight = 'bold';
        if (style.font.i) cssStyle.fontStyle = 'italic';
        if (style.font.u) cssStyle.textDecoration = 'underline';
        if (style.font.color) {
          cssStyle.color = style.font.color.rgb
            ? `#${style.font.color.rgb}`
            : style.font.color;
        }
      }

      if (style.fill) {
        if (style.fill.fgColor?.rgb) {
          cssStyle.backgroundColor = `#${style.fill.fgColor.rgb}`;
        }
      }

      if (style.alignment) {
        cssStyle.textAlign = (style.alignment.horizontal || 'left') as any;
        cssStyle.verticalAlign = (style.alignment.vertical || 'top') as any;
      }

      if (style.border) {
        const borderStyle = '1px solid #ccc';
        if (style.border.left) cssStyle.borderLeft = borderStyle;
        if (style.border.right) cssStyle.borderRight = borderStyle;
        if (style.border.top) cssStyle.borderTop = borderStyle;
        if (style.border.bottom) cssStyle.borderBottom = borderStyle;
      }

      return cssStyle;
    } catch {
      return {};
    }
  };

  // Helper function to convert column index to Excel column letter (0 -> A, 1 -> B, 26 -> AA, etc)
  const getColumnLetter = (colIdx: number): string => {
    let col = '';
    let col_temp = colIdx;
    while (col_temp >= 0) {
      col = String.fromCharCode(65 + (col_temp % 26)) + col;
      col_temp = Math.floor(col_temp / 26) - 1;
    }
    return col;
  };

  // Default range if not provided
  const safeRange = range || { s: { r: 0, c: 0 }, e: { r: 20, c: 10 } };

  return (
    <div className="w-full overflow-auto bg-white border border-gray-300 rounded-lg shadow-sm max-h-[600px]">
      <div style={{ overflow: 'auto' }}>
      <table
        cellPadding={0}
        cellSpacing={0}
        style={{
          borderCollapse: 'collapse',
          width: '100%',
        }}
      >
        <tbody>
          {Array.from({ length: safeRange.e.r - safeRange.s.r + 1 }).map((_, rowIdx) => {
            const row = safeRange.s.r + rowIdx;
            return (
              <tr key={row} style={{ height: getRowHeight(row) }}>
                {Array.from({ length: safeRange.e.c - safeRange.s.c + 1 }).map(
                  (_, colIdx) => {
                    const col = safeRange.s.c + colIdx;
                    const cellAddress = `${getColumnLetter(col)}${row + 1}`;

                    const mergeInfo = getMergeInfo(row, col);

                    // Skip cells that are part of a merge but not the start
                    if (mergeInfo && !mergeInfo.isStart) {
                      return null;
                    }

                    // Skip if this is a merged cell that we already rendered
                    if (isMergedCell(row, col) && !mergeInfo?.isStart) {
                      return null;
                    }

                    const cellStyle = parseCellStyle(cellMap.get(cellAddress)?.style || '{}');
                    const cellLabel = cellLabelMap.get(cellAddress);
                    const cellValue = getCellValue(cellAddress);
                    const isSelected = selectedCell === cellAddress;
                    const hasLabel = cellLabelMap.has(cellAddress);
                    const cell = cellMap.get(cellAddress);
                    
                    // Parse and apply cell styling
                    const excelStyle = cell?.style ? parseExcelStyle(cell.style) : {};
                    const cellCSS = cellStyleToCSS(excelStyle);

                    return (
                      <td
                        key={cellAddress}
                        onClick={() => onCellSelect(cellAddress, row, col)}
                        style={{
                          width: getColumnWidth(col),
                          height: getRowHeight(row),
                          border: '1px solid #ddd',
                          padding: '4px',
                          cursor: 'pointer',
                          backgroundColor: isSelected ? '#e3f2fd' : hasLabel ? '#fff3e0' : cellCSS.backgroundColor || 'white',
                          ...cellCSS,
                        }}
                        className="text-xs overflow-hidden text-ellipsis whitespace-nowrap"
                        rowSpan={mergeInfo?.rowSpan}
                        colSpan={mergeInfo?.colSpan}
                      >
                        {cellValue}
                      </td>
                    );
                  }
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
