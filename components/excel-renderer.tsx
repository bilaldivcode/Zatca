'use client';

import React, { useMemo, useState } from 'react';
import { parseExcelStyle, cellStyleToCSS } from '@/lib/cell-styling';
import { FormulaCalculator } from '@/lib/formula-calculator';

interface Cell {
  address: string;
  row_index: number;
  col_index: number;
  cell_value: string | number | null;
  // some templates use `value` instead of `cell_value`
  value?: string | number | null;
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
  onCellSelect?: (address: string, row: number, col: number) => void;
  selectedCell?: string;
  invoiceData?: Record<string, any>;
}

const CELL_WIDTH_UNIT = 8;
const CELL_HEIGHT = 20;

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

  const calculator = useMemo(() => {
    return new FormulaCalculator(cells || [], {});
  }, [cells]);

  
  const lastAppliedRef = React.useRef<string>('');
  const [, setRenderTick] = React.useState(0);
  const renderedValuesRef = React.useRef<Record<string, any>>({});

  React.useEffect(() => {
    if (!calculator) return;
    try {
      const snapshot = JSON.stringify({ invoiceData, cellCount: cells?.length || 0 });
      if (lastAppliedRef.current === snapshot) return;
      lastAppliedRef.current = snapshot;


      // STEP 1: Initialize ALL cells from the database
      // IMPORTANT: We initialize ALL cells (even if empty) so that cells without
      // invoiceData mappings still have their database values
      if (cells && Array.isArray(cells)) {
        const initialized: any = {};
        cells.forEach((cell) => {
          // Skip formula cells - they'll be calculated later
          if (cell.formula) return;
          
          const addr = cell.address;
          const baseValue = cell.value !== undefined ? cell.value : cell.cell_value;
          
          // Convert and normalize the value
          let processedValue: any;
          
          if (baseValue === null || baseValue === undefined) {
            // Don't set anything - let it default to 0 in getCellValue
            return;
          } else if (typeof baseValue === 'string') {
            const trimmed = baseValue.trim();
            if (trimmed === '') {
              // Don't set empty strings - let them default to 0
              return;
            } else if (!isNaN(Number(trimmed))) {
              processedValue = Number(trimmed);
            } else {
              processedValue = baseValue; // Keep as string if it's text
            }
          } else {
            processedValue = baseValue;
          }
          
          calculator.setCellValue(addr, processedValue);
          initialized[addr] = processedValue;
        });
        
      }

      // STEP 2: Apply invoiceData values to their mapped cells (this OVERRIDES base values)
      if (labels && Array.isArray(labels)) {
        const applied: any = {};
        labels.forEach((lbl: any) => {
          const addr = lbl.cell_reference;
          const field = lbl.field_name;
          
          if (field && invoiceData && Object.prototype.hasOwnProperty.call(invoiceData, field)) {
            const v = invoiceData[field];
            
            // Convert to number if it looks like a number
            let processedValue = v;
            if (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v))) {
              processedValue = Number(v);
            }
            
            calculator.setCellValue(addr, processedValue);
            applied[addr] = processedValue;
          }
        });
        
        
        // STEP 3: Calculate all formulas iteratively
        try {
          const fmap = calculator.getAllFormulas();
          const snap: Record<string, any> = {};
          
          
          
          // Multiple iterations to handle formula dependencies
          let maxIterations = 5;
          let iteration = 0;
          let hasChanges = true;
          
          while (hasChanges && iteration < maxIterations) {
            hasChanges = false;
            iteration++;
            
            
            
            fmap.forEach((formula, addr) => {
              try {
                const key = String(addr).replace(/\$/g, '').toUpperCase();
                const prevValue = snap[key];
                const newValue = calculator.getCellValue(addr);
                
                if (prevValue !== newValue) {
                  hasChanges = true;
                  snap[key] = newValue;
                }
              } catch (e) {
                const key = String(addr).replace(/\$/g, '').toUpperCase();
                if (!snap[key]) snap[key] = 0;
              }
            });
          }
          renderedValuesRef.current = { ...(renderedValuesRef.current || {}), ...snap };

          // STEP 4: Write calculated values back to cell objects
          try {
            Object.entries(snap).forEach(([addr, val]) => {
              try {
                const cellObj = cellMap.get(addr);
                if (cellObj) {
                  cellObj.value = val;
                  cellObj.cell_value = val;
                }
              } catch (err) {
                // ignore
              }
            });
          } catch (err) {
            // ignore
          }
          } catch (e) {
            // formula calculation failed - ignore in production
          }
        
        setRenderTick((t) => t + 1);
      }
      
    } catch (err) {
      // ignore
    }
  }, [calculator, invoiceData, labels, cells, cellMap, cellLabelMap]);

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
    // Priority order:
    // 1. Cached rendered formula values (most reliable for formulas)
    // 2. Calculator-evaluated value (handles both formulas and data)
    // 3. Invoice data mapping
    // 4. Cell base value
    
    const key = String(address || '').replace(/\$/g, '').toUpperCase();
    
    // Check cached formula result first
    try {
      if (renderedValuesRef.current && Object.prototype.hasOwnProperty.call(renderedValuesRef.current, key)) {
        const rv = renderedValuesRef.current[key];
        if (rv !== undefined && rv !== null) return rv;
      }
    } catch {}

    // Try calculator (handles formulas and set values)
    try {
      const val = calculator.getCellValue(address);
      if (val !== undefined && val !== null) return val;
    } catch (e) {
      // Calculator might throw if cell doesn't exist
    }

    // Check invoice data mapping
    const label = cellLabelMap.get(address);
    if (label && invoiceData[label] !== undefined) {
      return invoiceData[label];
    }
    
    // Fall back to base cell value
    const cell = cellMap.get(address);
    return cell?.value !== undefined ? cell.value : (cell?.cell_value || '');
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

  const getColumnLetter = (colIdx: number): string => {
    let col = '';
    let col_temp = colIdx;
    while (col_temp >= 0) {
      col = String.fromCharCode(65 + (col_temp % 26)) + col;
      col_temp = Math.floor(col_temp / 26) - 1;
    }
    return col;
  };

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

                    if (mergeInfo && !mergeInfo.isStart) {
                      return null;
                    }

                    if (isMergedCell(row, col) && !mergeInfo?.isStart) {
                      return null;
                    }

                    const cellStyle = parseCellStyle(cellMap.get(cellAddress)?.style || '{}');
                    const cellLabel = cellLabelMap.get(cellAddress);
                    const cellValue = getCellValue(cellAddress);
                    let displayValue = cellValue;
                    
                    const isSelected = selectedCell === cellAddress;
                    const hasLabel = cellLabelMap.has(cellAddress);
                    const cell = cellMap.get(cellAddress);
                    
                    const excelStyle = cell?.style ? parseExcelStyle(cell.style) : {};
                    const cellCSS = cellStyleToCSS(excelStyle);

                    return (
                      <td
                        key={cellAddress}
                        onClick={() => onCellSelect?.(cellAddress, row, col)}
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
                        {displayValue}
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