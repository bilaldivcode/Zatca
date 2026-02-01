'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

interface CellLabelDialogProps {
  open: boolean;
  cellAddress: string;
  // currentLabel may be a field name string (legacy) or an object from templateData.labels
  currentLabel?: any;
  onOpenChange: (open: boolean) => void;
  onSave: (labelName: string, displayLabel: string, dataType: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}

export function CellLabelDialog({
  open,
  cellAddress,
  currentLabel,
  onOpenChange,
  onSave,
  onDelete,
}: CellLabelDialogProps) {
  const [labelName, setLabelName] = useState('');
  const [displayLabel, setDisplayLabel] = useState('');
  const [dataType, setDataType] = useState('text');
  const [isLoading, setIsLoading] = useState(false);

  // Generate field name from cell address (e.g., A1 -> field_a1)
  const generateFieldNameFromCell = (address: string): string => {
    return `field_${address.toLowerCase()}`;
  };

  useEffect(() => {
    if (open) {
      const isString = typeof currentLabel === 'string';

      // If we received a full label object, prefer its fields. Otherwise fall back to legacy string behavior.
      if (isString) {
        setLabelName(currentLabel && currentLabel.length > 0 ? currentLabel : generateFieldNameFromCell(cellAddress));
        setDisplayLabel(currentLabel ? currentLabel.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : '');
      } else if (currentLabel && typeof currentLabel === 'object') {
        setLabelName(currentLabel.field_name || generateFieldNameFromCell(cellAddress));
        setDisplayLabel(currentLabel.display_label || '');
        setDataType((currentLabel.data_type_override as string) || (currentLabel.field_type as string) || 'text');
      } else {
        setLabelName(generateFieldNameFromCell(cellAddress));
        setDisplayLabel('');
      }

    }
  }, [open, cellAddress, currentLabel]);

  const handleSave = async () => {
    if (!labelName.trim()) {
      alert('Please enter a label name');
      return;
    }

    // Validate label name (no spaces, special chars)
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(labelName)) {
      alert('Label must start with letter or underscore and contain only letters, numbers, and underscores');
      return;
    }

    if (!displayLabel.trim()) {
      alert('Please enter a display label');
      return;
    }

    setIsLoading(true);
    try {
      await onSave(labelName, displayLabel, dataType);
      onOpenChange(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    if (!confirm('Are you sure you want to remove this label?')) return;

    setIsLoading(true);
    try {
      await onDelete();
      onOpenChange(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Label Cell {cellAddress}</DialogTitle>
          <DialogDescription>
            Assign a name to this cell for use in the edit form. Use valid identifiers (e.g.,
            invoice_number, customer_name)
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="label">Field Name (Internal)</Label>
            <Input
              id="label"
              placeholder="e.g., invoice_number"
              value={labelName}
              onChange={(e) => setLabelName(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-gray-500">
              Auto-generated from cell address by default. You may edit this value to a custom
              identifier (letters, numbers, and underscores). It will be saved and used across the system.
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="displayLabel">Display Label</Label>
            <Input
              id="displayLabel"
              placeholder="e.g., Invoice Number"
              value={displayLabel}
              onChange={(e) => setDisplayLabel(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-gray-500">
              This is how the field will appear in the form
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="dataType">Data Type</Label>
            <select
              id="dataType"
              value={dataType}
              onChange={(e) => setDataType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={isLoading}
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
        </div>

        <DialogFooter className="flex gap-2">
          {currentLabel && (
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isLoading}
              className="mr-auto"
            >
              Remove Label
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Label'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

