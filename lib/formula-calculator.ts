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
        this.cells[cell.address] = cell.value;
        if (cell.formula) {
          this.formulas.set(cell.address, cell.formula);
        }
      });
    }

    if (initialValues) {
      Object.entries(initialValues).forEach(([key, value]) => {
        this.cells[key] = value;
      });
    }
  }

  setCellValue(cellAddress: string, value: string | number | null) {
    this.cells[cellAddress] = value;
  }

  setFieldValue(fieldName: string, value: string | number | null, fieldToCell: Map<string, string>) {
    const cellAddress = fieldToCell.get(fieldName);
    if (cellAddress) {
      this.cells[cellAddress] = value;
    }
  }

  getCellValue(cellAddress: string): string | number | null {
    const formula = this.formulas.get(cellAddress);
    if (formula) {
      return this.evaluateFormula(formula);
    }
    return this.cells[cellAddress] || 0;
  }

  private evaluateFormula(formula: string): number {
    try {
      // Remove leading equals sign
      let expr = formula.replace(/^=/, '');

      // Replace cell references with their values
      expr = this.replaceCellReferences(expr);

      // Handle common Excel functions
      expr = this.handleExcelFunctions(expr);

      // Evaluate the expression
      // Use Function constructor instead of eval for better security
      // eslint-disable-next-line no-new-func
      const result = new Function('return ' + expr)();
      return typeof result === 'number' ? result : 0;
    } catch (error) {
      console.error('[v0] Error evaluating formula:', formula, error);
      return 0;
    }
  }

  private replaceCellReferences(expr: string): string {
    // Replace cell references like A1, B2, $A$1, etc. with their values
    const cellRefPattern = /\$?[A-Z]+\$?\d+/gi;
    return expr.replace(cellRefPattern, (match) => {
      const key = match.replace(/\$/g, '').toUpperCase();
      const value = this.cells[key];
      if (typeof value === 'number') return value.toString();
      if (typeof value === 'string' && !isNaN(parseFloat(value))) return parseFloat(value).toString();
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
      // Simple condition evaluation
      try {
        // eslint-disable-next-line no-new-func
        const condResult = new Function('return ' + condition)();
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
      const raw = this.cells[key] !== undefined ? this.cells[key] : part;
      const num = typeof raw === 'number' ? raw : parseFloat(String(raw));
      values.push(isNaN(num) ? 0 : num);
    });

    return values;
  }

  private getRangeValues(start: string, end: string): number[] {
    // Simplified range handling - in a real implementation, this would expand the range properly
    const values: number[] = [];
    const startKey = start.replace(/\$/g, '').toUpperCase();
    const endKey = end.replace(/\$/g, '').toUpperCase();
    const startVal = this.cells[startKey];
    const endVal = this.cells[endKey];

    if (typeof startVal === 'number') values.push(startVal);
    else if (typeof startVal === 'string' && !isNaN(parseFloat(startVal))) values.push(parseFloat(startVal));

    if (typeof endVal === 'number') values.push(endVal);
    else if (typeof endVal === 'string' && !isNaN(parseFloat(endVal))) values.push(parseFloat(endVal));

    return values;
  }

  getAllFormulas(): Map<string, string> {
    return this.formulas;
  }

  getAllCells(): CellData {
    return this.cells;
  }
}
