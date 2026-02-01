'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExcelUpload } from '@/components/excel-upload';
import { ExcelRenderer } from '@/components/excel-renderer';
import { CellLabelDialog } from '@/components/cell-label-dialog';
import { InvoiceEditForm } from '@/components/invoice-edit-form';
import { EditSidebar } from '@/components/edit-sidebar';
import { CustomFieldModal } from '@/components/custom-field-modal';
import { ProfessionalFormEditor } from '@/components/professional-form-editor';
import { Button } from '@/components/ui/button';
import { Menu, Save, Folder } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { InvoiceListSidebar } from '@/components/invoice-list-sidebar';
import { Label } from '@/components/ui/label';

interface TemplateData {
  template: any;
  cells: any[];
  labels: any[];
}

interface SavedTemplate {
  id: number;
  config_name: string;
  config_description: string;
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [customFieldModalOpen, setCustomFieldModalOpen] = useState(false);
  const [manualFields, setManualFields] = useState<any[]>([]);
  const [showProfessionalForm, setShowProfessionalForm] = useState(true);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [saveTemplateDialogOpen, setSaveTemplateDialogOpen] = useState(false);
  const [templateConfigName, setTemplateConfigName] = useState('');
  const [templateConfigDescription, setTemplateConfigDescription] = useState('');
  
  // Pending uploaded file (base64) until user explicitly saves template
  const [pendingFileBase64, setPendingFileBase64] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);
  const [invoiceListOpen, setInvoiceListOpen] = useState(false);
  const [savedInvoices, setSavedInvoices] = useState<any[]>([]);

  // Fetch template data when templateId changes
  const currentTemplateId = templateData?.template?.id;

  // Load saved templates when template is loaded
  useEffect(() => {
    if (currentTemplateId) {
      loadSavedTemplates();
    }
  }, [currentTemplateId]);

  const loadSavedTemplates = async () => {
    if (!currentTemplateId) return;
    try {
      const response = await fetch(`/api/excel/template-config?templateId=${currentTemplateId}`);
      if (response.ok) {
        const data = await response.json();
        setSavedTemplates(data.configs);
      }
    } catch (error) {
      console.error('Error loading saved templates:', error);
    }
  };

  const loadSavedInvoices = async () => {
    if (!currentTemplateId) return;
    try {
      const res = await fetch(`/api/excel/invoice?templateId=${currentTemplateId}`);
      if (res.ok) {
        const data = await res.json();
        setSavedInvoices(data.invoices || []);
      }
    } catch (err) {
      console.error('Error loading invoices', err);
    }
  };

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

    // Initially set with upload response data (NOT persisted yet)
    setTemplateData({
      template: { ...templateObj, id: data.templateId || null },
      cells: Array.isArray(data.cellsData) ? data.cellsData : [],
      labels: [],
    });

    // Store pending file bytes so the template is not persisted until user saves
    if (data.fileBase64) {
      setPendingFileBase64(data.fileBase64);
    }
    if (data.fileName) {
      setPendingFileName(data.fileName);
    }
  };

  const handleCellSelect = (address: string, row: number, col: number) => {
    // Prevent labeling cells that contain formulas

    const cellObj = templateData?.cells?.find((c: any) => c.address === address);
    if (cellObj && cellObj.formula) {
      alert('This cell contains a formula and cannot be labeled.');
      return;
    }

    setSelectedCell(address);
    setSelectedCellRow(row);
    setSelectedCellCol(col);
    setLabelDialogOpen(true);
  };

  const handleLabelSave = async (labelName: string, displayLabel: string, dataType: string) => {
    if (!selectedCell) return;

    // Build label object
    const newLabel = {
      cell_reference: selectedCell,
      field_name: labelName,
      display_label: displayLabel || labelName,
      data_type_override: dataType || 'text',
    };

    // If template persisted, save via API; otherwise store locally until Save Template
    if (currentTemplateId) {
      try {
        const response = await fetch('/api/excel/label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: currentTemplateId,
            cellReference: selectedCell,
            fieldName: labelName,
            displayLabel: displayLabel,
            dataType: dataType,
            action: 'add',
          }),
        });

        if (response.ok) {
          // Refresh template data from server to get canonical labels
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
    } else {
      // Local label: add to templateData.labels so professional form updates immediately
      setTemplateData((prev) => {
        if (!prev) return prev;
        const existing = prev.labels || [];
        // Replace existing label for the same cell_reference or field_name, otherwise append
        const filtered = existing.filter((l: any) => {
          return String(l.cell_reference).replace(/\$/g, '').toUpperCase() !== String(newLabel.cell_reference).replace(/\$/g, '').toUpperCase() &&
                 String(l.field_name).toUpperCase() !== String(newLabel.field_name).toUpperCase();
        });
        return { ...prev, labels: [...filtered, newLabel] };
      });
    }

    // Close label dialog
    setLabelDialogOpen(false);
  };

  const handleLabelDelete = async () => {
    if (!selectedCell) return;

    if (currentTemplateId) {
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
            setTemplateData((prev) => ({ template: fullData.template, cells: prev?.cells || [], labels: fullData.labels }));
          }
        }
      } catch (error) {
        console.error('Error deleting label:', error);
      }
    } else {
      // Remove local-only label
      setTemplateData((prev) => {
        if (!prev) return prev;
        const filtered = (prev.labels || []).filter((l: any) => String(l.cell_reference).replace(/\$/g, '').toUpperCase() !== String(selectedCell).replace(/\$/g, '').toUpperCase());
        return { ...prev, labels: filtered };
      });
    }

    setLabelDialogOpen(false);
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

  // Apply form values to the template and recalculate formula cells
  const handleApplyValues = async (cellValues: Record<string, any>) => {
    if (!currentTemplateId && !pendingFileBase64) {
      alert('No template selected');
      return;
    }
    setIsSaving(true);
    try {
      const body: any = { cellValues };
      if (currentTemplateId) body.templateId = currentTemplateId;
      else {
        body.fileBase64 = pendingFileBase64;
        body.fileName = pendingFileName;
        body.labels = templateData?.labels || [];
      }

      const res = await fetch('/api/excel/apply-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        // update templateData cells and template metadata
        setTemplateData((prev) => ({
          template: {
            ...(prev?.template || {}),
            range: data.range || prev?.template?.range,
            mergedCells: data.mergedCells || prev?.template?.mergedCells,
            colWidths: data.colWidths || prev?.template?.colWidths,
            rowHeights: data.rowHeights || prev?.template?.rowHeights,
          },
          cells: data.cells || prev?.cells || [],
          labels: prev?.labels || [],
        }));
        // Update local invoiceData so downloads include the applied values
        try {
          const newInvoiceData = { ...invoiceData };
          const updatedCells = Array.isArray(data.cells) ? data.cells : [];
          (templateData?.labels || []).forEach((label: any) => {
            const match = updatedCells.find((c: any) => String(c.address).replace(/\$/g, '').toUpperCase() === String(label.cell_reference).replace(/\$/g, '').toUpperCase());
            if (match) {
              newInvoiceData[label.field_name] = match.value;
            }
          });
          setInvoiceData(newInvoiceData);
        } catch (err) {
          console.error('Error syncing invoiceData after apply-values:', err);
        }

        alert('Values applied and formulas recalculated');
      } else {
        const err = await res.json();
        console.error('Apply values error', err);
        alert('Failed to apply values');
      }
    } catch (error) {
      console.error('Error applying values:', error);
      alert('Error applying values');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditField = (fieldName: string) => {
    // Open label dialog for the cell corresponding to this field
    const label = templateData?.labels?.find((l: any) => l.field_name === fieldName);
    if (!label) return;
    setSelectedCell(label.cell_reference);
    setLabelDialogOpen(true);
  };

  const handleRemoveField = async (fieldName: string) => {
    const label = templateData?.labels?.find((l: any) => l.field_name === fieldName);
    if (!label) return;

    // If template is persisted, call API to delete and refresh; otherwise remove local label
    if (currentTemplateId) {
      try {
        const response = await fetch('/api/excel/label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: currentTemplateId,
            cellReference: label.cell_reference,
            action: 'delete',
          }),
        });
        if (response.ok) {
          const refreshResponse = await fetch(`/api/excel/template?id=${currentTemplateId}`);
          if (refreshResponse.ok) {
            const fullData = await refreshResponse.json();
            setTemplateData((prev) => ({ template: fullData.template, cells: prev?.cells || [], labels: fullData.labels }));
          }
        }
      } catch (error) {
        console.error('Error removing field:', error);
      }
    } else {
      // Remove local-only label and clear any invoice data entry for it
      setTemplateData((prev) => {
        if (!prev) return prev;
        const filtered = (prev.labels || []).filter((l: any) => l.field_name !== fieldName);
        return { ...prev, labels: filtered };
      });
      setInvoiceData((prev) => {
        const copy = { ...(prev || {}) };
        delete copy[fieldName];
        return copy;
      });
    }
  };

  const handleSaveTemplateConfig = async () => {
    if (!templateConfigName.trim()) {
      alert('Please enter a template configuration name');
      return;
    }

    setIsSaving(true);
    try {
      let templateId = currentTemplateId;

      // If template isn't persisted yet, persist the uploaded bytes first
      if (!templateId) {
        if (!pendingFileBase64 || !pendingFileName) {
          alert('No uploaded template to save. Please upload a template first.');
          setIsSaving(false);
          return;
        }

        // Persist the file - upload?save=true accepts JSON base64 body
        const persistRes = await fetch('/api/excel/upload?save=true', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileBase64: pendingFileBase64, fileName: pendingFileName }),
        });

        if (!persistRes.ok) {
          const err = await persistRes.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to save template file');
        }

        const persistData = await persistRes.json();
        templateId = persistData.templateId;

        // update local template id so subsequent actions use the persisted id
        setTemplateData((prev) => prev ? ({ ...prev, template: { ...(prev.template || {}), id: templateId } }) : prev);
      }

      // Now save the template configuration using the persisted template id
      const response = await fetch('/api/excel/template-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          configName: templateConfigName,
          configDescription: templateConfigDescription,
        }),
      });

      if (response.ok) {
        alert('Template configuration saved successfully!');
        setTemplateConfigName('');
        setTemplateConfigDescription('');
        setSaveTemplateDialogOpen(false);
        await loadSavedTemplates();
        // clear pending file since it's now saved
        setPendingFileBase64(null);
        setPendingFileName(null);
        // Persist any pending labels that were created locally while template was unsaved
        try {
          const localLabels = templateData?.labels || [];
          if (localLabels.length > 0) {
            const payload = localLabels.map((lbl: any) => ({
              cell_reference: lbl.cell_reference || lbl.cellReference,
              field_name: lbl.field_name || lbl.fieldName || lbl.field_name,
              display_label: lbl.display_label || lbl.displayLabel || lbl.display_label,
              data_type_override: lbl.data_type_override || lbl.dataType || 'text',
            }));

            await fetch('/api/excel/labels', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ templateId, labels: payload }),
            });
          }
        } catch (err) {
          console.warn('Failed to persist local labels', err);
        }

        // Also save the current form configuration with the template so forms persist together
        try {
          const formResp = await fetch('/api/excel/form-template', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              templateId,
              formName: `${templateConfigName} Form`,
              formDescription: templateConfigDescription || '',
              labeledFieldsConfig: allLabeledFields,
            }),
          });
          if (!formResp.ok) {
            console.warn('Failed to save associated form configuration');
          }
        } catch (err) {
          console.warn('Error saving associated form config', err);
        }
        // Refresh template data from server to load persisted labels
        try {
          const refreshed = await fetch(`/api/excel/template?id=${templateId}`);
          if (refreshed.ok) {
            const fullData = await refreshed.json();
            setTemplateData((prev) => ({ template: fullData.template, cells: prev?.cells || [], labels: fullData.labels }));
          }
        } catch (err) {
          console.warn('Failed to refresh template after save', err);
        }
      } else {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save template configuration');
      }
    } catch (error) {
      console.error('Error saving template config:', error);
      alert('Failed to save template configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportInvoice = async () => {
    if (!currentTemplateId) {
      alert('No template loaded. Please upload a template first.');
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
    // Return the full label object so callers can access display_label and field_name
    return templateData.labels.find((l: any) => l.cell_reference === selectedCell);
  };

  const handleAddManualField = async (fieldName: string, displayLabel: string, dataType: string, cellReference: string) => {
    const newField = {
      name: fieldName,
      label: displayLabel,
      dataType,
      cellReference,
      value: invoiceData[fieldName] || '',
      isManual: true,
    };
    setManualFields([...manualFields, newField]);
  };

  // ALL fields from labeled cells (for sidebar and data management)
  const allLabeledFields = templateData?.labels?.map((label: any) => {
    const cellData = templateData.cells?.find((c: any) => c.address === label.cell_reference);
    return {
      name: label.field_name,
      label: label.display_label || label.field_name.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
      value: invoiceData[label.field_name] || '',
      dataType: label.data_type_override || cellData?.type || 'text',
      cellReference: label.cell_reference,
      isManual: false,
    };
  }) || [];

  // ONLY labeled fields for professional form (not all Excel cells)
  const professionalFormFields = allLabeledFields;

  // ALL Excel cells for quick edit sidebar (standard fields view)
  const autoFields = templateData?.cells?.map((cell: any) => {
    const label = templateData.labels?.find((l: any) => l.cell_reference === cell.address);
    return {
      name: label?.field_name || `cell_${cell.address}`,
      label: label?.display_label || cell.address,
      value: invoiceData[label?.field_name || `cell_${cell.address}`] || cell.value || '',
      dataType: label?.data_type_override || cell.type || 'text',
      cellReference: cell.address,
      isManual: false,
    };
  }) || [];

  // Form saving removed: form configurations will be saved with template on Save Template

  const handleFieldChange = (fieldName: string, value: any) => {
    setInvoiceData((prev) => ({ ...prev, [fieldName]: value }));
  };

  const handleSaveInvoiceData = async () => {
    if (!currentTemplateId) {
      alert('No template selected');
      return;
    }

    setIsSaving(true);
    try {
      // Optionally save an invoice record if invoiceName provided
      if (invoiceName && invoiceName.trim()) {
        await fetch('/api/excel/invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: currentTemplateId,
            invoiceName,
            cellValues: invoiceData,
          }),
        });
        setInvoiceName('');
      }

      // Apply values and recalculate formulas, then update rendered template
      const applyRes = await fetch('/api/excel/apply-values', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: currentTemplateId, cellValues: invoiceData }),
      });

      if (applyRes.ok) {
        const updated = await applyRes.json();
        setTemplateData((prev) => ({
          template: {
            ...(prev?.template || {}),
            mergedCells: updated.mergedCells || prev?.template?.mergedCells || [],
            colWidths: updated.colWidths || prev?.template?.colWidths || [],
            rowHeights: updated.rowHeights || prev?.template?.rowHeights || [],
            range: updated.range || prev?.template?.range,
          },
          cells: Array.isArray(updated.cells) ? updated.cells : prev?.cells || [],
          labels: prev?.labels || [],
        }));

        // update invoiceData with recalculated values for formula fields
        const newInvoiceData = { ...invoiceData };
        if (Array.isArray(updated.cells)) {
          updated.cells.forEach((c: any) => {
            if (c.formula) {
              const label = templateData?.labels?.find((l: any) => l.cell_reference === c.address);
              if (label) {
                newInvoiceData[label.field_name] = c.value;
              }
            }
          });
        }
        setInvoiceData(newInvoiceData);
      } else {
        alert('Failed to apply values');
      }
    } catch (error) {
      console.error('Error saving invoice:', error);
      alert('Error saving invoice data');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Excel Invoice Template Maker</h1>
          <p className="text-gray-600">
            Upload an invoice template, label cells, and build the form configuration. Save the template to persist and use it in workflows.
          </p>
        </div>

        {!templateData ? (
          <div className="bg-white rounded-lg shadow-sm p-8">
            <ExcelUpload onUploadSuccess={handleUploadSuccess} />
          </div>
        ) : (
          <div className="grid gap-6">
            {/* Top Action Bar */}
            <div className="bg-white rounded-lg shadow-sm p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowProfessionalForm(!showProfessionalForm)}
                  variant={showProfessionalForm ? 'default' : 'outline'}
                  size="sm"
                  className="gap-2"
                >
                  📋 Professional Form
                </Button>
                <Button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  variant={sidebarOpen ? 'default' : 'outline'}
                  size="sm"
                  className="gap-2"
                >
                  <Menu className="h-4 w-4" />
                  Quick Edit
                </Button>
              </div>
              <div className="flex gap-2">
                <div className="flex items-center gap-3">
                  {pendingFileBase64 && !currentTemplateId && (
                    <div className="text-sm text-yellow-700 bg-yellow-100 px-3 py-1 rounded-md">
                      Unsaved template — Save to persist
                    </div>
                  )}
                  <Button
                    onClick={() => setSaveTemplateDialogOpen(true)}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    Save Template
                  </Button>
                </div>
                <Button
                  onClick={handleExportInvoice}
                  size="sm"
                  className="gap-2"
                >
                  Download Invoice
                </Button>
              </div>
            </div>

            {/* Professional Form View */}
            {showProfessionalForm && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold mb-2">Invoice Data Form</h2>
                    <p className="text-sm text-gray-600">
                      {professionalFormFields.length === 0
                        ? 'Create the invoice template form to edit the invoice template data. When you create the form by clicking on the Excel sheet cell and add label for the fields, those fields will make the professional form based on the data type dynamically.'
                        : 'Update invoice information using the fields below'}
                    </p>
                  </div>
                  {/* professional form actions removed per workflow requirements */}
                </div>

                {professionalFormFields.length > 0 ? (
                  <InvoiceEditForm
                      labels={professionalFormFields.map((f) => ({
                        field_name: f.name,
                        cell_reference: f.cellReference,
                        display_label: f.label,
                        data_type_override: f.dataType,
                      }))}
                    cellsData={templateData?.cells || []}
                    onSave={async (data) => {
                      // data keys are field names -> values
                      await handleApplyValues(data);
                    }}
                    onEditField={handleEditField}
                    onRemoveField={handleRemoveField}
                    initialValues={invoiceData}
                    isLoading={isSaving}
                  />
                ) : (
                  <div className="py-12 text-center">
                    <p className="text-gray-500 mb-4">
                      No labeled fields created yet.
                    </p>
                    <p className="text-sm text-gray-400">
                      Click on cells in the template below to add field labels and they will appear here.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Invoice List Sidebar */}
            {templateData && (
              <>
                <InvoiceListSidebar
                  isOpen={invoiceListOpen}
                  onClose={() => setInvoiceListOpen(false)}
                  templateId={templateData.template.id}
                  invoices={savedInvoices}
                  refreshInvoices={loadSavedInvoices}
                />
              </>
            )}

            {/* Template Preview */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Invoice Template</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Click on cells to add or edit field labels
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setTemplateData(null);
                    setSelectedCell(null);
                    setInvoiceData({});
                  }}
                >
                  Upload New Template
                </Button>
              </div>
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
              onSave={handleSaveInvoiceData}
              isLoading={isSaving}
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

        {/* Save Template Configuration Dialog */}
        <Dialog open={saveTemplateDialogOpen} onOpenChange={setSaveTemplateDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Save Template Configuration</DialogTitle>
              <DialogDescription>
                Save this invoice template with its current field configuration for future use
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="config-name">Configuration Name</Label>
                <Input
                  id="config-name"
                  placeholder="e.g., Standard Invoice 2024"
                  value={templateConfigName}
                  onChange={(e) => setTemplateConfigName(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="config-description">Description (Optional)</Label>
                <Input
                  id="config-description"
                  placeholder="Add a brief description of this template"
                  value={templateConfigDescription}
                  onChange={(e) => setTemplateConfigDescription(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSaveTemplateDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveTemplateConfig} disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save Template'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Save Form removed: form configs are saved as part of the template save flow */}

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
