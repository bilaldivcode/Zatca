'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface FormField {
  name: string;
  label: string;
  value: any;
  dataType: string;
  isRequired?: boolean;
  placeholder?: string;
  helpText?: string;
  cellReference?: string;
}

interface ProfessionalFormEditorProps {
  standardFields: FormField[];
  labeledFields: FormField[];
  onFieldChange: (fieldName: string, value: any) => void;
  onSave?: () => Promise<void>;
  onEditField?: (fieldName: string) => void;
  onRemoveField?: (fieldName: string) => void;
  isLoading?: boolean;
  showSeparateSections?: boolean;
}

const renderFieldInput = (
  field: FormField,
  onChange: (value: any) => void,
  isDisabled: boolean
) => {
  const baseInputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed';

  switch (field.dataType) {
    case 'number':
      return (
        <input
          type="number"
          value={field.value === undefined || field.value === null ? '' : field.value}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === '' ? '' : Number(v));
          }}
          placeholder={field.placeholder || 'Enter number'}
          disabled={isDisabled}
          className={baseInputClass}
        />
      );
    case 'text':
      return (
        <input
          type="text"
          value={field.value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Enter text'}
          disabled={isDisabled}
          className={baseInputClass}
        />
      );
    case 'arabic_text':
      return (
        <input
          type="text"
          value={field.value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Ø£Ø¯Ø®Ù„ Ø§Ù„Ù†Øµ'}
          disabled={isDisabled}
          dir="rtl"
          className={baseInputClass}
        />
      );
    case 'formula':
      return (
        <div className={`${baseInputClass} bg-blue-50 text-blue-700 flex items-center`}>
          {field.value || 'Auto-calculated'}
        </div>
      );
    case 'date':
      return (
        <input
          type="date"
          value={field.value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={isDisabled}
          className={baseInputClass}
        />
      );
    case 'decimal':
      return (
        <input
          type="number"
          step="0.01"
          value={field.value === undefined || field.value === null ? '' : field.value}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === '' ? '' : Number(v));
          }}
          placeholder={field.placeholder || 'Enter decimal'}
          disabled={isDisabled}
          className={baseInputClass}
        />
      );
    case 'currency':
      return (
        <div className="flex gap-2">
          <span className="px-3 py-2 border border-gray-300 rounded-md text-sm bg-gray-100 flex items-center font-medium">
            SAR
          </span>
          <input
            type="number"
            step="0.01"
            value={field.value === undefined || field.value === null ? '' : field.value}
            onChange={(e) => {
              const v = e.target.value;
              onChange(v === '' ? '' : Number(v));
            }}
            placeholder={field.placeholder || 'Enter amount'}
            disabled={isDisabled}
            className={`${baseInputClass} flex-1`}
          />
          {field.value && (
            <img
              src={field.value}
              alt="preview"
              className="h-10 w-10 object-cover rounded-md border"
            />
          )}
        </div>
      );
    case 'image':
    case 'file':
      {
        const valueObj = typeof field.value === 'string' ? { dataUrl: field.value } : (field.value || {});
        return (
          <div>
            <input
              type="file"
              accept={field.dataType === 'image' ? 'image/*' : '*'}
              onChange={(e: any) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return onChange('');
                const reader = new FileReader();
                reader.onload = () => {
                  onChange({ dataUrl: reader.result, width: valueObj.width, height: valueObj.height });
                };
                reader.readAsDataURL(file);
              }}
              disabled={isDisabled}
              className={'w-full'}
            />
            {valueObj.dataUrl && (
              <div className="mt-2 flex items-start gap-3">
                <img src={valueObj.dataUrl} alt="preview" className="h-20 w-20 object-cover rounded-md border" />
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600">Width (px)</label>
                  <input
                    type="number"
                    min={1}
                    value={valueObj.width || ''}
                    onChange={(e) => onChange({ dataUrl: valueObj.dataUrl, width: e.target.value ? Number(e.target.value) : undefined, height: valueObj.height })}
                    className="w-24 px-2 py-1 border rounded"
                  />
                  <label className="text-xs text-gray-600">Height (px)</label>
                  <input
                    type="number"
                    min={1}
                    value={valueObj.height || ''}
                    onChange={(e) => onChange({ dataUrl: valueObj.dataUrl, width: valueObj.width, height: e.target.value ? Number(e.target.value) : undefined })}
                    className="w-24 px-2 py-1 border rounded"
                  />
                </div>
              </div>
            )}
          </div>
        );
      }
    case 'boolean':
      return (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!field.value}
            onChange={(e) => onChange(e.target.checked)}
            disabled={isDisabled}
          />
          <span className="text-sm text-gray-700">{field.placeholder || ''}</span>
        </div>
      );
    case 'textarea':
      return (
        <Textarea
          value={field.value || ''}
          onChange={(e: any) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Enter text'}
          disabled={isDisabled}
        />
      );
    default:
      return (
        <input
          type="text"
          value={field.value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Enter value'}
          disabled={isDisabled}
          className={baseInputClass}
        />
      );
  }
};

export function ProfessionalFormEditor({
  standardFields,
  labeledFields,
  onFieldChange,
  onSave,
  onEditField,
  onRemoveField,
  isLoading = false,
  showSeparateSections = true,
}: ProfessionalFormEditorProps) {
  const [standardExpanded, setStandardExpanded] = useState(true);
  const [labeledExpanded, setLabeledExpanded] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (onSave) {
      setIsSaving(true);
      try {
        await onSave();
      } finally {
        setIsSaving(false);
      }
    }
  };

  return (
    <div className="space-y-6 w-full">
      {/* Only show form fields if there are any */}
      {standardFields.length === 0 && labeledFields.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-gray-500 mb-2">No fields configured yet</p>
              <p className="text-sm text-gray-400">Click on cells in the template to add labeled fields</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Single Professional Form Card */}
          {showSeparateSections ? (
            <>
              {/* Separate Sections View */}
              {standardFields.length > 0 && (
                <Card className="border-2 border-blue-100 bg-blue-50">
                  <CardHeader className="bg-blue-100">
                    <CardTitle className="text-lg text-blue-900">Invoice Information</CardTitle>
                    <CardDescription className="text-blue-700">
                      Standard invoice fields
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {standardFields.map((field) => (
                        <div key={field.name} className="grid gap-2">
                          <Label htmlFor={`standard-${field.name}`} className="font-semibold text-gray-700">
                            {field.label}
                            {field.isRequired && <span className="text-red-500 ml-1">*</span>}
                          </Label>
                          {renderFieldInput(
                            field,
                            (value) => onFieldChange(field.name, value),
                            isLoading
                          )}
                          {field.helpText && (
                            <p className="text-xs text-gray-600 italic">{field.helpText}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {labeledFields.length > 0 && (
                <Card className="border-2 border-green-100 bg-green-50">
                  <CardHeader className="bg-green-100">
                    <CardTitle className="text-lg text-green-900">Additional Details</CardTitle>
                    <CardDescription className="text-green-700">
                      Custom labeled fields from template
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {labeledFields.map((field) => (
                        <div key={field.name} className="grid gap-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor={`labeled-${field.name}`} className="font-semibold text-gray-700">
                              {field.label}
                              {field.isRequired && <span className="text-red-500 ml-1">*</span>}
                            </Label>
                            <div className="flex items-center gap-2">
                              {(typeof onEditField === 'function' || typeof onRemoveField === 'function') && (
                                <>
                                  {typeof onEditField === 'function' && (
                                    <Button size="sm" variant="outline" onClick={() => onEditField(field.name)}>
                                      Edit
                                    </Button>
                                  )}
                                  {typeof onRemoveField === 'function' && (
                                    <Button size="sm" variant="destructive" onClick={() => onRemoveField(field.name)}>
                                      Remove
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          {renderFieldInput(
                            field,
                            (value) => onFieldChange(field.name, value),
                            isLoading
                          )}
                          {field.helpText && (
                            <p className="text-xs text-gray-600 italic">{field.helpText}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            /* Combined Single View */
            <Card className="border-2 border-purple-100 bg-gradient-to-br from-purple-50 to-white">
              <CardHeader className="bg-purple-100">
                <CardTitle className="text-xl text-purple-900">Invoice Data Form</CardTitle>
                <CardDescription className="text-purple-700">
                  Fill in the form to update invoice information
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[...standardFields, ...labeledFields].map((field) => (
                    <div key={field.name} className="grid gap-2 p-4 bg-white rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`field-${field.name}`} className="font-semibold text-gray-700">
                          {field.label}
                          {field.isRequired && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        <div className="flex items-center gap-2">
                          {(typeof onEditField === 'function' || typeof onRemoveField === 'function') && (
                            <>
                              {typeof onEditField === 'function' && (
                                <Button size="sm" variant="outline" onClick={() => onEditField(field.name)}>
                                  Edit
                                </Button>
                              )}
                              {typeof onRemoveField === 'function' && (
                                <Button size="sm" variant="destructive" onClick={() => onRemoveField(field.name)}>
                                  Remove
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      {renderFieldInput(
                        field,
                        (value) => onFieldChange(field.name, value),
                        isLoading
                      )}
                      {field.helpText && (
                        <p className="text-xs text-gray-600 italic">{field.helpText}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Save Button */}
          {onSave && (
            <div className="flex justify-end gap-2 pt-4">
              <Button
                onClick={handleSave}
                disabled={isLoading || isSaving}
                className="gap-2 bg-blue-600 hover:bg-blue-700"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}