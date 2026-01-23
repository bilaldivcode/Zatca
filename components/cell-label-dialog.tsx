'use client';

import React, { useState } from 'react';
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

interface CellLabelDialogProps {
  open: boolean;
  cellAddress: string;
  currentLabel?: string;
  onOpenChange: (open: boolean) => void;
  onSave: (labelName: string) => Promise<void>;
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
  const [labelName, setLabelName] = useState(currentLabel || '');
  const [isLoading, setIsLoading] = useState(false);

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

    setIsLoading(true);
    try {
      await onSave(labelName);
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
            <Label htmlFor="label">Label Name</Label>
            <Input
              id="label"
              placeholder="e.g., invoice_number"
              value={labelName}
              onChange={(e) => setLabelName(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-gray-500">
              Use snake_case or camelCase, starting with a letter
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
