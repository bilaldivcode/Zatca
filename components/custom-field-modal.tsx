'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CustomFieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (fieldName: string, displayLabel: string, dataType: string, cellReference: string) => Promise<void>;
  availableCells?: Array<{ address: string; value?: string }>;
  isLoading?: boolean;
}

const DATA_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'decimal', label: 'Decimal' },
  { value: 'arabic_text', label: 'Arabic Text' },
  { value: 'date', label: 'Date' },
  { value: 'formula', label: 'Formula (Auto Calculate)' },
  { value: 'image', label: 'Image' },
  { value: 'currency', label: 'Currency' },
];

export function CustomFieldModal({
  isOpen,
  onClose,
  onSave,
  availableCells = [],
  isLoading = false,
}: CustomFieldModalProps) {
  const [fieldName, setFieldName] = useState('');
  const [displayLabel, setDisplayLabel] = useState('');
  const [dataType, setDataType] = useState('text');
  const [cellReference, setCellReference] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!fieldName || !displayLabel || !cellReference) {
      alert('Please fill in all fields');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(fieldName, displayLabel, dataType, cellReference);
      // Reset form
      setFieldName('');
      setDisplayLabel('');
      setDataType('text');
      setCellReference('');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Custom Field</DialogTitle>
          <DialogDescription>
            Create a new editable field for your invoice template
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Field Name */}
          <div className="grid gap-2">
            <Label htmlFor="fieldName" className="text-sm font-medium">
              Field Name (Internal)
            </Label>
            <Input
              id="fieldName"
              value={fieldName}
              onChange={(e) =>
                setFieldName(
                  e.target.value
                    .toLowerCase()
                    .replace(/\s+/g, '_')
                    .replace(/[^a-z0-9_]/g, '')
                )
              }
              placeholder="e.g., invoice_number"
              disabled={isSaving || isLoading}
            />
            <p className="text-xs text-gray-500">Lowercase letters, numbers, and underscores only</p>
          </div>

          {/* Display Label */}
          <div className="grid gap-2">
            <Label htmlFor="displayLabel" className="text-sm font-medium">
              Display Label
            </Label>
            <Input
              id="displayLabel"
              value={displayLabel}
              onChange={(e) => setDisplayLabel(e.target.value)}
              placeholder="e.g., Invoice Number"
              disabled={isSaving || isLoading}
            />
          </div>

          {/* Data Type */}
          <div className="grid gap-2">
            <Label htmlFor="dataType" className="text-sm font-medium">
              Data Type
            </Label>
            <select
              id="dataType"
              value={dataType}
              onChange={(e) => setDataType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isSaving || isLoading}
            >
              {DATA_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500">
              {dataType === 'formula'
                ? 'This field will auto-calculate based on Excel formulas'
                : dataType === 'arabic_text'
                  ? 'Right-to-left text input'
                  : 'Choose the type of data this field will contain'}
            </p>
          </div>

          {/* Cell Reference */}
          <div className="grid gap-2">
            <Label htmlFor="cellReference" className="text-sm font-medium">
              Cell Reference
            </Label>
            {availableCells.length > 0 ? (
              <select
                id="cellReference"
                value={cellReference}
                onChange={(e) => setCellReference(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isSaving || isLoading}
              >
                <option value="">Select a cell...</option>
                {availableCells.map((cell) => (
                  <option key={cell.address} value={cell.address}>
                    {cell.address}
                    {cell.value ? ` (${cell.value})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id="cellReference"
                value={cellReference}
                onChange={(e) => setCellReference(e.target.value.toUpperCase())}
                placeholder="e.g., A1"
                disabled={isSaving || isLoading}
              />
            )}
            <p className="text-xs text-gray-500">The Excel cell where this data will be stored</p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSaving || isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || isLoading}>
            {isSaving ? 'Adding...' : 'Add Field'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
