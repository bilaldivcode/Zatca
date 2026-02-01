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
  onSave: (data: Record<string, any>) => Promise<boolean>;
  onEditField?: (fieldName: string) => void;
  onRemoveField?: (fieldName: string) => void;
  initialValues?: Record<string, any>;
  isLoading?: boolean;
  onChange?: (data: Record<string, any>) => void;
  workflowRules?: any;
}

export function InvoiceEditForm({
  labels,
  cellsData = [],
  onSave,
  onEditField,
  onRemoveField,
  initialValues = {},
  isLoading = false,
  onChange,
  workflowRules,
}: InvoiceEditFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>(initialValues);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string,string>>({});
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

  // Update local state when parent initialValues changes
  useEffect(() => {
    try {
      const prev = JSON.stringify((formData || {}));
      const next = JSON.stringify((initialValues || {}));
      if (prev !== next) setFormData(initialValues || {});
    } catch {
      setFormData(initialValues || {});
    }
  }, [initialValues]);

  // Auto-fill client/workflow fields from workflowRules when available
  useEffect(() => {
    if (!workflowRules) return;
    setFormData((prev) => {
      const next = { ...prev };

      const findField = (variants: string[]) => {
        const v = variants.map((s) => s.toLowerCase());
        const found = labels.find((lbl) => {
          const name = (lbl.field_name || '').toLowerCase();
          return v.some((vv) => name === vv || name.includes(vv));
        });
        return found?.field_name;
      };

      // customer name
      const nameField = findField(['customer_name', 'customer', 'client_name', 'client']);
      if (nameField && !next[nameField]) {
        next[nameField] = workflowRules.customer_name || workflowRules.customerName || '';
      }

      // customer VAT
      const vatField = findField(['customer_vat', 'vat', 'vat_number', 'vatno']);
      if (vatField && !next[vatField]) {
        next[vatField] = workflowRules.customer_vat || workflowRules.customerVat || '';
      }

      // invoice number (use current or starting)
      const invField = findField(['invoice_number', 'invoice_no', 'invoicenumber', 'invoice']);
      const invValue = workflowRules.current_invoice_number || workflowRules.starting_invoice_number || workflowRules.invoice_number || null;
      if (invField && invValue != null && !next[invField]) {
        next[invField] = String(invValue);
      }

      try {
        const a = JSON.stringify(prev || {});
        const b = JSON.stringify(next || {});
        if (a === b) return prev;
      } catch {
        // fallthrough
      }
      return next;
    });
  }, [workflowRules, labels]);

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
      // Determine data type preference: explicit override or infer from label
      dataType: (label as any).data_type_override || (label as any).field_type || 'text',
    }));
  }, [labels, cellsData]);

  const handleChange = (fieldName: string, value: any) => {
    const next = { ...(formData || {}), [fieldName]: value };
    setFormData(next);
    if (onChange) onChange(next);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // client-side validation if workflowRules present
      if (workflowRules) {
        const mod = await import('@/lib/field-intelligence');
        const result = mod.validateForm(formData, workflowRules);
        if (!result.valid) {
          setFieldErrors(result.errors);
          setIsSaving(false);
          return;
        } else {
          setFieldErrors({});
        }
      }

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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  {(() => {
                    const v = calculatedValues[field.name];
                    if (typeof v === 'object') {
                      if (v?.dataUrl) return <img src={v.dataUrl} alt="calc" className="h-8 w-8 object-cover rounded" />;
                      return String(v);
                    }
                    return v?.toFixed?.(2) ?? (v ?? '-');
                  })()}
                </div>
              ) : (
                  // Editable field for input values with type-specific rendering
                  (() => {
                    const dt = field.dataType;
                    if (dt === 'date') {
                      return (
                        <div className="flex items-center gap-2">
                          <Input
                            id={field.name}
                            value={typeof formData[field.name] === 'object' ? (formData[field.name]?.dataUrl ?? '') : (formData[field.name] || '')}
                            onChange={(e) => handleChange(field.name, e.target.value)}
                            placeholder={`Enter ${field.label.toLowerCase()} (YYYY-MM-DD)`}
                            disabled={isSaving || isLoading || (workflowRules && (field.name === 'customer_name' || field.name === 'customer_vat'))}
                          />
                          <input
                            type="date"
                            className="hidden"
                            id={`native-${field.name}`}
                            onChange={(e) => {
                              const v = e.target.value; // yyyy-mm-dd
                              handleChange(field.name, v);
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById(`native-${field.name}`) as HTMLInputElement | null;
                              if (el) el.showPicker ? el.showPicker() : el.click();
                            }}
                            className="px-2 py-1 border rounded bg-gray-50"
                          >
                            📅
                          </button>
                        </div>
                      );
                    }

                    if (dt === 'number' || dt === 'decimal') {
                      return (
                        <Input
                          id={field.name}
                          type="number"
                          step={dt === 'decimal' ? '0.01' : '1'}
                          value={typeof formData[field.name] === 'object' ? '' : (formData[field.name] ?? '')}
                          onChange={(e) => handleChange(field.name, e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={`Enter ${field.label.toLowerCase()}`}
                          disabled={isSaving || isLoading}
                        />
                      );
                    }

                    if (dt === 'currency') {
                      return (
                        <Input
                          id={field.name}
                          type="number"
                          step="0.01"
                          value={typeof formData[field.name] === 'object' ? '' : (formData[field.name] ?? '')}
                          onChange={(e) => handleChange(field.name, e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={`Enter ${field.label.toLowerCase()}`}
                          disabled={isSaving || isLoading}
                        />
                      );
                    }

                    if (dt === 'image') {
                      const current = typeof formData[field.name] === 'string' ? { dataUrl: formData[field.name] } : (formData[field.name] || {});
                      return (
                        <div className="flex flex-col gap-2">
                          <input
                            id={field.name}
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files && e.target.files[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                handleChange(field.name, { dataUrl: reader.result, width: current.width, height: current.height });
                              };
                              reader.readAsDataURL(file);
                            }}
                            disabled={isSaving || isLoading}
                          />
                          {current.dataUrl && (
                            <div className="mt-2 flex items-start gap-3">
                              <img src={current.dataUrl} alt={field.label} className="max-h-32 rounded border" />
                              <div className="flex flex-col gap-2">
                                <label className="text-xs text-gray-600">Width (px)</label>
                                <input
                                  type="number"
                                  min={1}
                                  value={current.width || ''}
                                  onChange={(e) => handleChange(field.name, { dataUrl: current.dataUrl, width: e.target.value ? Number(e.target.value) : undefined, height: current.height })}
                                  className="w-24 px-2 py-1 border rounded"
                                />
                                <label className="text-xs text-gray-600">Height (px)</label>
                                <input
                                  type="number"
                                  min={1}
                                  value={current.height || ''}
                                  onChange={(e) => handleChange(field.name, { dataUrl: current.dataUrl, width: current.width, height: e.target.value ? Number(e.target.value) : undefined })}
                                  className="w-24 px-2 py-1 border rounded"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (dt === 'arabic_text') {
                      return (
                        <Textarea
                          id={field.name}
                          value={formData[field.name] || ''}
                          onChange={(e) => handleChange(field.name, e.target.value)}
                          placeholder={`Enter ${field.label.toLowerCase()}`}
                          dir="rtl"
                          className="text-right"
                          disabled={isSaving || isLoading}
                        />
                      );
                    }

                    // default: text input
                    return (
                      <Input
                        id={field.name}
                        value={formData[field.name] || ''}
                        onChange={(e) => handleChange(field.name, e.target.value)}
                        placeholder={`Enter ${field.label.toLowerCase()}`}
                        disabled={isSaving || isLoading || (workflowRules && (field.name === 'customer_name' || field.name === 'customer_vat'))}
                      />
                    );
                  })()
              )}
                {/* Inline validation for date fields against allowed months */}
                {field.dataType === 'date' && formData[field.name] && workflowRules && Array.isArray(workflowRules.allowed_months) && workflowRules.allowed_months.length > 0 ? (
                  (() => {
                    const d = new Date(String(formData[field.name]));
                    const invalid = isNaN(d.getTime()) || !workflowRules.allowed_months.includes(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
                    return invalid ? <p className="text-sm text-orange-600 mt-1">Date month/year not allowed by workflow rules</p> : null;
                  })()
                ) : null}
                {fieldErrors[field.name] ? (
                  <p className="text-sm text-red-600 mt-1">{fieldErrors[field.name]}</p>
                ) : (
                  <p className="text-xs text-gray-500">{field.cellAddress}</p>
                )}
            </div>
          ))}
          </div>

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
