'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { FormulaCalculator } from '@/lib/formula-calculator';

interface CellLabel {
  cell_reference: string;
  field_name: string;
  display_label?: string;
}

interface InvoiceEditFormProps {
  labels: CellLabel[];
  cellsData?: any[];
  onSave: (data: Record<string, any>) => Promise<void>;
  onEditField?: (fieldName: string) => void;
  onRemoveField?: (fieldName: string) => void;
  initialValues?: Record<string, any>;
  isLoading?: boolean;
}

export function InvoiceEditForm({
  labels,
  cellsData = [],
  onSave,
  onEditField,
  onRemoveField,
  initialValues = {},
  isLoading = false,
}: InvoiceEditFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>(initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [calculatedValues, setCalculatedValues] = useState<Record<string, any>>({});

  // Initialize formula calculator
  const calculator = useMemo(() => {
    return new FormulaCalculator(cellsData, initialValues);
  }, [cellsData, initialValues]);

  // Create mapping from field names to cell references
  const fieldToCellMap = useMemo(() => {
    const map = new Map<string, string>();
    labels.forEach((label) => {
      map.set(label.field_name, label.cell_reference);
    });
    return map;
  }, [labels]);

  // Recalculate values whenever formData changes
  useEffect(() => {
    const newCalculatedValues: Record<string, any> = {};
    
    // Update calculator with current form data
    Object.entries(formData).forEach(([fieldName, value]) => {
      const cellRef = fieldToCellMap.get(fieldName);
      if (cellRef) {
        calculator.setCellValue(cellRef, value);
      }
    });

    // Calculate values for all cells that have formulas
    const formulas = calculator.getAllFormulas();
    formulas.forEach((formula, cellRef) => {
      // Find the corresponding field name
      const fieldName = Array.from(fieldToCellMap.entries()).find(([, cell]) => cell === cellRef)?.[0];
      if (fieldName) {
        const calculatedValue = calculator.getCellValue(cellRef);
        newCalculatedValues[fieldName] = calculatedValue;
      }
    });

    setCalculatedValues(newCalculatedValues);
  }, [formData, calculator, fieldToCellMap]);

  const formFields = useMemo(() => {
    return labels.map((label) => ({
      name: label.field_name,
      cellAddress: label.cell_reference,
      label: (label as any).display_label
        ? (label as any).display_label
        : label.field_name
            .split('_')
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' '),
      // Check if this cell has a formula
      hasFormula: cellsData.some((cell) => cell.address === label.cell_reference && cell.formula),
    }));
  }, [labels, cellsData]);

  const handleChange = (fieldName: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(formData);
    } finally {
      setIsSaving(false);
    }
  };

  if (formFields.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-gray-500 text-center">
            No labeled cells yet. Select cells in the Excel viewer and add labels to create
            editable fields.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit Invoice Data</CardTitle>
        <CardDescription>
          Edit the values for your labeled cells. Changes will be reflected in the Excel file.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {formFields.map((field) => (
            <div key={field.name} className="grid gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Label htmlFor={field.name} className="font-medium">
                    {field.label}
                  </Label>
                  {field.hasFormula && (
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                      Formula
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!field.hasFormula && onEditField && (
                    <Button size="sm" variant="outline" onClick={() => onEditField(field.name)}>
                      Edit
                    </Button>
                  )}
                  {!field.hasFormula && onRemoveField && (
                    <Button size="sm" variant="destructive" onClick={() => onRemoveField(field.name)}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
              {field.hasFormula ? (
                // Read-only field for calculated values
                <div className="px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-700">
                  {calculatedValues[field.name]?.toFixed?.(2) || calculatedValues[field.name] || '-'}
                </div>
              ) : (
                // Editable field for input values
                <Input
                  id={field.name}
                  value={formData[field.name] || ''}
                  onChange={(e) => handleChange(field.name, e.target.value)}
                  placeholder={`Enter ${field.label.toLowerCase()}`}
                  disabled={isSaving || isLoading}
                />
              )}
              <p className="text-xs text-gray-500">{field.cellAddress}</p>
            </div>
          ))}

          <div className="flex gap-2 pt-4">
            <Button onClick={handleSave} disabled={isSaving || isLoading} className="flex-1">
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
