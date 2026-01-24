'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChevronDown, ChevronUp, Plus, Edit2 } from 'lucide-react';

interface EditField {
  name: string;
  label: string;
  value: any;
  dataType: string;
  isManual: boolean;
  cellReference?: string;
}

interface EditSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  autoFields: EditField[];
  manualFields: EditField[];
  onFieldChange: (fieldName: string, value: any) => void;
  onAddManualField: () => void;
  onEditManualField: (fieldName: string) => void;
  onSave?: () => Promise<void>;
  isLoading?: boolean;
}

export function EditSidebar({
  isOpen,
  onToggle,
  autoFields,
  manualFields,
  onFieldChange,
  onAddManualField,
  onEditManualField,
  onSave,
  isLoading = false,
}: EditSidebarProps) {
  const [autoExpanded, setAutoExpanded] = useState(true);
  const [manualExpanded, setManualExpanded] = useState(true);

  const renderFieldInput = (field: EditField) => {
    switch (field.dataType) {
      case 'number':
        return (
          <input
            type="number"
            value={field.value || ''}
            onChange={(e) => onFieldChange(field.name, parseFloat(e.target.value) || 0)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isLoading}
          />
        );
      case 'text':
      case 'arabic_text':
        return (
          <input
            type="text"
            value={field.value || ''}
            onChange={(e) => onFieldChange(field.name, e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isLoading}
            dir={field.dataType === 'arabic_text' ? 'rtl' : 'ltr'}
          />
        );
      case 'formula':
        return (
          <div className="px-2 py-1 border border-gray-300 rounded bg-blue-50 text-sm text-blue-700">
            {field.value || 'Calculated'}
          </div>
        );
      case 'date':
        return (
          <input
            type="date"
            value={field.value || ''}
            onChange={(e) => onFieldChange(field.name, e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isLoading}
          />
        );
      case 'decimal':
        return (
          <input
            type="number"
            step="0.01"
            value={field.value || ''}
            onChange={(e) => onFieldChange(field.name, parseFloat(e.target.value) || 0)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isLoading}
          />
        );
      default:
        return (
          <input
            type="text"
            value={field.value || ''}
            onChange={(e) => onFieldChange(field.name, e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isLoading}
          />
        );
    }
  };

  return (
    <div
      className={`fixed right-0 top-0 h-full bg-white border-l border-gray-200 shadow-lg transition-all duration-300 z-40 ${
        isOpen ? 'w-96' : 'w-0'
      } overflow-hidden`}
    >
      <div className="h-full overflow-y-auto">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Edit Invoice Data</h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={onToggle}
              className="h-8 w-8 p-0"
            >
              <ChevronUp className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Auto Fields */}
        {autoFields.length > 0 && (
          <div className="border-b border-gray-200">
            <button
              onClick={() => setAutoExpanded(!autoExpanded)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <h3 className="font-medium text-sm">Standard Fields</h3>
              {autoExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {autoExpanded && (
              <div className="px-4 pb-4 space-y-3">
                {autoFields.map((field) => (
                  <div key={field.name} className="space-y-1">
                    <label className="text-xs font-medium text-gray-600">
                      {field.label}
                      {field.dataType === 'formula' && (
                        <span className="ml-2 inline-block bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-xs">
                          Auto
                        </span>
                      )}
                    </label>
                    {renderFieldInput(field)}
                    {field.cellReference && (
                      <p className="text-xs text-gray-400">{field.cellReference}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Manual Fields */}
        <div className="border-b border-gray-200">
          <button
            onClick={() => setManualExpanded(!manualExpanded)}
            className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
          >
            <h3 className="font-medium text-sm">Custom Fields</h3>
            {manualExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {manualExpanded && (
            <div className="px-4 pb-4 space-y-3">
              {manualFields.length === 0 ? (
                <p className="text-sm text-gray-500 py-2">No custom fields added yet</p>
              ) : (
                manualFields.map((field) => (
                  <div key={field.name} className="space-y-1 p-2 bg-gray-50 rounded border border-gray-200">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-gray-600">
                        {field.label}
                        <span className="ml-2 inline-block bg-purple-100 text-purple-800 px-2 py-0.5 rounded text-xs">
                          {field.dataType}
                        </span>
                      </label>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEditManualField(field.name)}
                        className="h-6 w-6 p-0"
                      >
                        <Edit2 className="h-3 w-3" />
                      </Button>
                    </div>
                    {renderFieldInput(field)}
                    {field.cellReference && (
                      <p className="text-xs text-gray-400">{field.cellReference}</p>
                    )}
                  </div>
                ))
              )}

              <Button
                onClick={onAddManualField}
                variant="outline"
                size="sm"
                className="w-full bg-transparent"
                disabled={isLoading}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Custom Field
              </Button>
            </div>
          )}
        </div>

        {/* Save Changes Button */}
        {onSave && (
          <div className="p-4 border-t border-gray-200">
            <Button
              onClick={onSave}
              disabled={isLoading}
              className="w-full bg-gray-800 hover:bg-gray-900"
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
