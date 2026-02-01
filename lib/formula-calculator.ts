/**
 * Simple Excel formula calculator
 * Supports basic formulas like =SUM(), =PRODUCT(), =A1*B1, etc.
 */

interface CellData {
  [key: string]: string | number | null;
}

export class FormulaCalculator {
  private cells: CellData = {};
  private formulas: Map<string, string> = new Map();

  constructor(cellsData?: any[], initialValues?: Record<string, any>) {
    if (cellsData) {
      cellsData.forEach((cell) => {
        const key = String(cell.address || '').replace(/\$/g, '').toUpperCase();
        // Only store the value if it's not a formula cell
        // Formula cells will be calculated on demand
        if (!cell.formula) {
          this.cells[key] = cell.value !== undefined ? cell.value : cell.cell_value;
        }
        if (cell.formula) {
          this.formulas.set(key, cell.formula);
        }
      });
    }

    if (initialValues) {
      Object.entries(initialValues).forEach(([key, value]) => {
        const k = String(key).replace(/\$/g, '').toUpperCase();
        this.cells[k] = value;
      });
    }
  }

  setCellValue(cellAddress: string, value: string | number | null) {
    const k = String(cellAddress || '').replace(/\$/g, '').toUpperCase();
    this.cells[k] = value;
    // intentionally no logging in production
  }

  setFieldValue(fieldName: string, value: string | number | null, fieldToCell: Map<string, string>) {
    const cellAddress = fieldToCell.get(fieldName);
    if (cellAddress) {
      this.cells[cellAddress] = value;
    }
  }

  getCellValue(cellAddress: string): string | number | null {
    const key = String(cellAddress || '').replace(/\$/g, '').toUpperCase();
    const formula = this.formulas.get(key);
    if (formula) {
      return this.evaluateFormula(formula);
    }
    // Get stored value
    const v = this.cells[key];
    
    // Return 0 for undefined, null, or empty string (for numeric operations)
    if (v === undefined || v === null) return 0;
    if (typeof v === 'string' && v.trim() === '') return 0;
    
    return v;
  }

  private evaluateFormula(formula: string): number {
    try {
      // Remove leading equals sign
      let expr = formula.replace(/^=/, '');

      // Handle common Excel functions first (so ranges like SUM(A1:A10) are expanded properly)
      expr = this.handleExcelFunctions(expr);

      // Replace remaining cell references with their values
      expr = this.replaceCellReferences(expr);

      // Evaluate the expression
      // Use Function constructor instead of eval for better security
      // eslint-disable-next-line no-new-func
      const result = new Function('return ' + expr)();

      return typeof result === 'number' && !isNaN(result) ? result : 0;
    } catch (error) {
      return 0;
    }
  }

  private replaceCellReferences(expr: string): string {
    const DEBUG = typeof window !== 'undefined' && window.location.search.includes('debug=excel');
    // Replace cell references like A1, B2, $A$1, etc. with their values
    const cellRefPattern = /\$?[A-Z]+\$?\d+/gi;
    return expr.replace(cellRefPattern, (match) => {
      const key = match.replace(/\$/g, '').toUpperCase();
      
      // Get the value by calling getCellValue (which handles formulas recursively)
      const value = this.getCellValue(key);
      
      if (DEBUG) console.log('[FormulaCalculator][replaceCellReferences]', key, '=', value, 'type:', typeof value);
      
      // Handle numbers
      if (typeof value === 'number') return value.toString();
      
      // Handle strings
      if (typeof value === 'string') {
        const trimmed = value.trim();
        // Empty string should be treated as 0
        if (trimmed === '') return '0';
        // Numeric string
        if (!isNaN(parseFloat(trimmed))) return parseFloat(trimmed).toString();
        // Non-numeric string
        return '0';
      }
      
      // Null, undefined, or other - treat as 0
      return '0';
    });
  }

  private handleExcelFunctions(expr: string): string {
    let result = expr;

    // SUM function: =SUM(A1:A10) or =SUM(A1, B1, C1)
    result = result.replace(/SUM\s*\(\s*([^)]+)\s*\)/gi, (match, args) => {
      const values = this.parseArguments(args);
      return values.reduce((sum, val) => sum + val, 0).toString();
    });

    // PRODUCT function: =PRODUCT(A1:A10)
    result = result.replace(/PRODUCT\s*\(\s*([^)]+)\s*\)/gi, (match, args) => {
      const values = this.parseArguments(args);
      return values.reduce((prod, val) => prod * val, 1).toString();
    });

    // COUNT function
    result = result.replace(/COUNT\s*\(\s*([^)]+)\s*\)/gi, (match, args) => {
      const values = this.parseArguments(args);
      return values.filter((v) => v !== 0).length.toString();
    });

    // AVERAGE function
    result = result.replace(/AVERAGE\s*\(\s*([^)]+)\s*\)/gi, (match, args) => {
      const values = this.parseArguments(args);
      const sum = values.reduce((s, v) => s + v, 0);
      return (sum / values.length).toString();
    });

    // IF function: =IF(condition, true_value, false_value)
    result = result.replace(/IF\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\s*\)/gi, (match, condition, trueVal, falseVal) => {
      // Evaluate condition after replacing any cell refs inside it
      try {
        const condExpr = this.replaceCellReferences(condition);
        // eslint-disable-next-line no-new-func
        const condResult = new Function('return ' + condExpr)();
        return condResult ? trueVal.trim() : falseVal.trim();
      } catch {
        return falseVal.trim();
      }
    });

    return result;
  }

  private parseArguments(args: string): number[] {
    const values: number[] = [];

    // Handle range like A1:A10
    const rangePattern = /(\$?[A-Z]+\$?\d+):(\$?[A-Z]+\$?\d+)/gi;
    let processedArgs = args.replace(rangePattern, (match, start, end) => {
      const startVals = this.getRangeValues(start, end);
      return startVals.join(',');
    });

    // Split by comma and process individual values
    const parts = processedArgs.split(',');
    parts.forEach((part) => {
      part = part.trim();
      const key = part.replace(/\$/g, '').toUpperCase();
      // if this looks like a cell ref, evaluate via getCellValue (handles formulas)
      if (/^[A-Z]+\d+$/.test(key)) {
        const raw = this.getCellValue(key);
        const num = typeof raw === 'number' ? raw : parseFloat(String(raw));
        values.push(isNaN(num) ? 0 : num);
      } else {
        const num = parseFloat(part);
        values.push(isNaN(num) ? 0 : num);
      }
    });

    return values;
  }

  private getRangeValues(start: string, end: string): number[] {
    const values: number[] = [];
    
    const s = start.replace(/\$/g, '').toUpperCase();
    const e = end.replace(/\$/g, '').toUpperCase();
    const parseAddr = (addr: string) => {
      const m = addr.match(/^([A-Z]+)(\d+)$/);
      if (!m) return null;
      const colStr = m[1];
      let col = 0;
      for (let i = 0; i < colStr.length; i++) {
        col = col * 26 + (colStr.charCodeAt(i) - 64);
      }
      // make zero-based
      return { col: col - 1, row: parseInt(m[2], 10) - 1 };
    };

    const sa = parseAddr(s);
    const ea = parseAddr(e);
    if (!sa || !ea) return values;

    const startRow = Math.min(sa.row, ea.row);
    const endRow = Math.max(sa.row, ea.row);
    const startCol = Math.min(sa.col, ea.col);
    const endCol = Math.max(sa.col, ea.col);

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        // convert back to address
        let colLetters = '';
        let cc = c + 1;
        while (cc > 0) {
          const rem = (cc - 1) % 26;
          colLetters = String.fromCharCode(65 + rem) + colLetters;
          cc = Math.floor((cc - 1) / 26);
        }
        const addr = `${colLetters}${r + 1}`;
        const raw = this.getCellValue(addr);
        const num = typeof raw === 'number' ? raw : parseFloat(String(raw));
        values.push(isNaN(num) ? 0 : num);
        
      }
    }

    return values;
  }

  getAllFormulas(): Map<string, string> {
    return this.formulas;
  }

  getAllCells(): CellData {
    return this.cells;
  }
}