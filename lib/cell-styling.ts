import React from "react"
// Cell styling utilities for Excel formatting
export interface CellStyle {
  backgroundColor?: string;
  color?: string;
  borderTop?: string;
  borderBottom?: string;
  borderLeft?: string;
  borderRight?: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  fontWeight?: 'bold' | 'normal';
  fontStyle?: 'italic' | 'normal';
  fontSize?: number;
  fontFamily?: string;
}

// Excel color palette mapping
const EXCEL_COLOR_PALETTE: Record<string, string> = {
  '0': '#000000', // Black
  '1': '#FFFFFF', // White
  '2': '#FF0000', // Red
  '3': '#00B050', // Green
  '4': '#0070C0', // Blue
  '5': '#FFFF00', // Yellow
  '6': '#FF00FF', // Magenta
  '7': '#00FFFF', // Cyan
  '8': '#800000', // Dark Red
  '9': '#008000', // Dark Green
  '10': '#000080', // Dark Blue
  '11': '#808080', // Gray
};

export function extractCellStyle(excelStyle: any): CellStyle {
  if (!excelStyle) return {};

  const style: CellStyle = {};

  // Extract fill/background color
  if (excelStyle.fill) {
    const fillColor = excelStyle.fill.fgColor || excelStyle.fill.bgColor;
    if (fillColor) {
      if (fillColor.rgb) {
        style.backgroundColor = `#${fillColor.rgb.substring(2)}`; // Remove 'FF' alpha
      } else if (fillColor.theme !== undefined) {
        style.backgroundColor = EXCEL_COLOR_PALETTE[fillColor.theme.toString()] || '#FFFFFF';
      }
    }
  }

  // Extract font color
  if (excelStyle.font) {
    if (excelStyle.font.color) {
      if (excelStyle.font.color.rgb) {
        style.color = `#${excelStyle.font.color.rgb.substring(2)}`;
      } else if (excelStyle.font.color.theme !== undefined) {
        style.color = EXCEL_COLOR_PALETTE[excelStyle.font.color.theme.toString()] || '#000000';
      }
    }

    if (excelStyle.font.b) style.fontWeight = 'bold';
    if (excelStyle.font.i) style.fontStyle = 'italic';
    if (excelStyle.font.sz) style.fontSize = excelStyle.font.sz;
    if (excelStyle.font.name) style.fontFamily = excelStyle.font.name;
  }

  // Extract borders
  if (excelStyle.border) {
    if (excelStyle.border.top?.style) {
      style.borderTop = `1px ${mapBorderStyle(excelStyle.border.top.style)} ${excelStyle.border.top.color?.rgb || '#000000'}`;
    }
    if (excelStyle.border.bottom?.style) {
      style.borderBottom = `1px ${mapBorderStyle(excelStyle.border.bottom.style)} ${excelStyle.border.bottom.color?.rgb || '#000000'}`;
    }
    if (excelStyle.border.left?.style) {
      style.borderLeft = `1px ${mapBorderStyle(excelStyle.border.left.style)} ${excelStyle.border.left.color?.rgb || '#000000'}`;
    }
    if (excelStyle.border.right?.style) {
      style.borderRight = `1px ${mapBorderStyle(excelStyle.border.right.style)} ${excelStyle.border.right.color?.rgb || '#000000'}`;
    }
  }

  // Extract alignment
  if (excelStyle.alignment) {
    if (excelStyle.alignment.horizontal) {
      const hAlign = excelStyle.alignment.horizontal;
      style.textAlign = hAlign === 'center' ? 'center' : hAlign === 'right' ? 'right' : 'left';
    }
    if (excelStyle.alignment.vertical) {
      const vAlign = excelStyle.alignment.vertical;
      style.verticalAlign = vAlign === 'center' ? 'middle' : vAlign === 'bottom' ? 'bottom' : 'top';
    }
  }

  return style;
}

function mapBorderStyle(excelBorderStyle: string): string {
  const styleMap: Record<string, string> = {
    thin: 'solid',
    medium: 'solid',
    thick: 'solid',
    dashed: 'dashed',
    dotted: 'dotted',
    double: 'double',
    hair: 'solid',
    mediumDashed: 'dashed',
  };
  return styleMap[excelBorderStyle] || 'solid';
}

export function parseExcelStyle(styleString: string): CellStyle {
  try {
    const excelStyle = JSON.parse(styleString);
    return extractCellStyle(excelStyle);
  } catch {
    return {};
  }
}

export function cellStyleToCSS(style: CellStyle): React.CSSProperties {
  const css: React.CSSProperties = {};

  if (style.backgroundColor) css.backgroundColor = style.backgroundColor;
  if (style.color) css.color = style.color;
  if (style.borderTop) css.borderTop = style.borderTop;
  if (style.borderBottom) css.borderBottom = style.borderBottom;
  if (style.borderLeft) css.borderLeft = style.borderLeft;
  if (style.borderRight) css.borderRight = style.borderRight;
  if (style.textAlign) css.textAlign = style.textAlign;
  if (style.verticalAlign) css.verticalAlign = style.verticalAlign;
  if (style.fontWeight === 'bold') css.fontWeight = 'bold';
  if (style.fontStyle === 'italic') css.fontStyle = 'italic';
  if (style.fontSize) css.fontSize = `${style.fontSize}pt`;
  if (style.fontFamily) css.fontFamily = style.fontFamily;

  return css;
}
