'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExcelUpload } from '@/components/excel-upload';
import { ExcelRenderer } from '@/components/excel-renderer';
import { CellLabelDialog } from '@/components/cell-label-dialog';
import { InvoiceEditForm } from '@/components/invoice-edit-form';
import { EditSidebar } from '@/components/edit-sidebar';
import { CustomFieldModal } from '@/components/custom-field-modal';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';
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

interface TemplateData {
  template: any;
  cells: any[];
  labels: any[];
}

export default function Page() {
  const [templateData, setTemplateData] = useState<TemplateData | null>(null);
  const [selectedCell, setSelectedCell] = useState<string | null>(null);
  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [selectedCellRow, setSelectedCellRow] = useState<number | null>(null);
  const [selectedCellCol, setSelectedCellCol] = useState<number | null>(null);
  const [invoiceName, setInvoiceName] = useState('');
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [invoiceData, setInvoiceData] = useState<Record<string, any>>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [customFieldModalOpen, setCustomFieldModalOpen] = useState(false);
  const [manualFields, setManualFields] = useState<any[]>([]);

  // Fetch template data when templateId changes
  const currentTemplateId = templateData?.template?.id;

  const handleUploadSuccess = async (data: any) => {
    // Validate and set default values for required fields
    if (!data.range) {
      console.error('[v0] Missing range in upload response:', data);
      data.range = { s: { r: 0, c: 0 }, e: { r: 100, c: 26 } };
    }

    // Create template object with all necessary metadata
    const templateObj = {
      id: data.templateId,
      name: data.fileName,
      sheetName: data.sheetName,
      range: data.range,
      mergedCells: Array.isArray(data.mergedCells) ? data.mergedCells : [],
      colWidths: Array.isArray(data.colWidths) ? data.colWidths : [],
      rowHeights: Array.isArray(data.rowHeights) ? data.rowHeights : [],
    };

    setTemplateData({
      template: templateObj,
      cells: Array.isArray(data.cellsData) ? data.cellsData : [],
      labels: [],
    });

    // Fetch the complete template data from server
    const response = await fetch(`/api/excel/template?id=${data.templateId}`);
    if (response.ok) {
      const fullData = await response.json();
      setTemplateData({
        template: {
          ...templateObj,
          // Merge with server data if needed
          ...fullData.template,
        },
        cells: Array.isArray(data.cellsData) ? data.cellsData : [],
        labels: Array.isArray(fullData.labels) ? fullData.labels : [],
      });
    }
  };

  const handleCellSelect = (address: string, row: number, col: number) => {
    setSelectedCell(address);
    setSelectedCellRow(row);
    setSelectedCellCol(col);
    setLabelDialogOpen(true);
  };

  const handleLabelSave = async (labelName: string) => {
    if (!selectedCell || !currentTemplateId) return;

    try {
      const response = await fetch('/api/excel/label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: currentTemplateId,
          cellReference: selectedCell,
          fieldName: labelName,
          action: 'add',
        }),
      });

      if (response.ok) {
        // Refresh template data
        const refreshResponse = await fetch(`/api/excel/template?id=${currentTemplateId}`);
        if (refreshResponse.ok) {
          const fullData = await refreshResponse.json();
          setTemplateData((prev) => ({
            template: fullData.template,
            cells: prev?.cells || [],
            labels: fullData.labels,
          }));
        }
      }
    } catch (error) {
      console.error('Error saving label:', error);
    }
  };

  const handleLabelDelete = async () => {
    if (!selectedCell || !currentTemplateId) return;

    try {
      const response = await fetch('/api/excel/label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: currentTemplateId,
          cellReference: selectedCell,
          action: 'delete',
        }),
      });

      if (response.ok) {
        // Refresh template data
        const refreshResponse = await fetch(`/api/excel/template?id=${currentTemplateId}`);
        if (refreshResponse.ok) {
          const fullData = await refreshResponse.json();
          setTemplateData((prev) => ({
            template: fullData.template,
            cells: prev?.cells || [],
            labels: fullData.labels,
          }));
        }
      }
    } catch (error) {
      console.error('Error deleting label:', error);
    }
  };

  const handleCreateInvoice = async () => {
    if (!invoiceName.trim() || !currentTemplateId) {
      alert('Please enter an invoice name');
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch('/api/excel/invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: currentTemplateId,
          invoiceName,
          cellValues: invoiceData,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert('Invoice created successfully! Invoice ID: ' + data.invoiceId);
        setInvoiceName('');
        setInvoiceDialogOpen(false);
      }
    } catch (error) {
      console.error('Error creating invoice:', error);
      alert('Failed to create invoice');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportInvoice = async () => {
    if (!currentTemplateId || (Object.keys(invoiceData).length === 0 && manualFields.length === 0)) {
      alert('Please fill in at least one field before exporting');
      return;
    }

    try {
      // Combine auto fields and manual fields data
      const allData = {
        ...invoiceData,
        ...Object.fromEntries(manualFields.map((f) => [f.name, f.value])),
      };

      const response = await fetch('/api/excel/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: currentTemplateId,
          invoiceName: invoiceName || 'invoice',
          cellValues: allData,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceName || 'invoice'}_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      alert('Invoice exported successfully!');
    } catch (error) {
      console.error('Error exporting invoice:', error);
      alert(`Failed to export invoice: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const getCurrentLabel = () => {
    if (!selectedCell || !templateData) return undefined;
    return templateData.labels.find((l: any) => l.cell_reference === selectedCell)?.field_name;
  };

  const handleAddManualField = async (fieldName: string, displayLabel: string, dataType: string, cellReference: string) => {
    const newField = {
      name: fieldName,
      label: displayLabel,
      dataType,
      cellReference,
      value: '',
      isManual: true,
    };
    setManualFields([...manualFields, newField]);
  };

  const autoFields = templateData?.labels?.map((label: any) => {
    const cellData = templateData.cells?.find((c: any) => c.address === label.cell_reference);
    return {
      name: label.field_name,
      label: label.field_name.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
      value: invoiceData[label.field_name] || '',
      dataType: cellData?.type || 'text',
      cellReference: label.cell_reference,
      isManual: false,
    };
  }) || [];

  const handleFieldChange = (fieldName: string, value: any) => {
    setInvoiceData((prev) => ({ ...prev, [fieldName]: value }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Excel Invoice Editor</h1>
          <p className="text-gray-600">
            Upload your invoice template, label cells, and create customizable invoices
          </p>
        </div>

        {!templateData ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <ExcelUpload onUploadSuccess={handleUploadSuccess} />
          </div>
        ) : (
          <div className="grid gap-8">
            <div className="flex items-center justify-between">
              <Button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                variant="outline"
                size="sm"
                className="gap-2"
              >
                <Menu className="h-4 w-4" />
                {sidebarOpen ? 'Hide' : 'Show'} Edit Panel
              </Button>
              <Button
                onClick={handleExportInvoice}
                className="gap-2"
              >
                Download Invoice
              </Button>
            </div>

            <div className="grid gap-8">
              {/* Template Preview - Full Width */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-semibold">Invoice Template</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTemplateData(null);
                      setSelectedCell(null);
                      setInvoiceData({});
                    }}
                  >
                    Upload New
                  </Button>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  Click on cells to label them for editing
                </p>
                {templateData && (
                  <ExcelRenderer
                    cells={templateData.cells}
                    labels={templateData.labels}
                    mergedCells={templateData.template.mergedCells || []}
                    colWidths={templateData.template.colWidths || []}
                    rowHeights={templateData.template.rowHeights || []}
                    range={templateData.template.range}
                    onCellSelect={handleCellSelect}
                    selectedCell={selectedCell || undefined}
                    invoiceData={invoiceData}
                  />
                )}
              </div>


            </div>
          </div>
        )}

        {/* Edit Sidebar */}
        {templateData && (
          <>
            <EditSidebar
              isOpen={sidebarOpen}
              onToggle={() => setSidebarOpen(!sidebarOpen)}
              autoFields={autoFields}
              manualFields={manualFields}
              onFieldChange={handleFieldChange}
              onAddManualField={() => setCustomFieldModalOpen(true)}
              onEditManualField={(fieldName) => {
                setCustomFieldModalOpen(true);
              }}
            />

            <CustomFieldModal
              isOpen={customFieldModalOpen}
              onClose={() => setCustomFieldModalOpen(false)}
              onSave={handleAddManualField}
              availableCells={templateData?.cells?.map((cell: any) => ({
                address: cell.address,
                value: cell.value,
              })) || []}
            />
          </>
        )}

        {/* Cell Label Dialog */}
        <CellLabelDialog
          open={labelDialogOpen}
          cellAddress={selectedCell || ''}
          currentLabel={getCurrentLabel()}
          onOpenChange={setLabelDialogOpen}
          onSave={handleLabelSave}
          onDelete={getCurrentLabel() ? handleLabelDelete : undefined}
        />

        {/* Create Invoice Dialog */}
        <Dialog open={invoiceDialogOpen} onOpenChange={setInvoiceDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Invoice</DialogTitle>
              <DialogDescription>Enter a name for this invoice instance</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="invoice-name">Invoice Name</Label>
                <Input
                  id="invoice-name"
                  placeholder="e.g., Invoice-2024-001"
                  value={invoiceName}
                  onChange={(e) => setInvoiceName(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setInvoiceDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button onClick={handleCreateInvoice} disabled={isSaving}>
                {isSaving ? 'Creating...' : 'Create Invoice'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
