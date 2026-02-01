'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { showToast } from '@/lib/toast';

interface Invoice {
  id: number;
  invoice_name?: string;
  created_at?: string;
  // optional payload shapes returned from server for different invoice types
  invoice_data?: Record<string, any>;
  cell_values?: Record<string, any>;
  cell_values_json?: Record<string, any>;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  templateId: number;
  invoices: Invoice[];
  refreshInvoices: () => Promise<void>;
  workflowId?: number;
  onDeleteSuccess?: (id: number) => void;
}

export function InvoiceListSidebar({ isOpen, onClose, templateId, invoices, refreshInvoices, workflowId, onDeleteSuccess }: Props) {
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const toggle = (id: number) => setSelected((s) => ({ ...s, [id]: !s[id] }));

  const downloadInvoice = async (id: number) => {
    try {
      // Try to find invoice in the provided `invoices` prop (workflow invoices or invoice instances)
      const local = invoices.find((x: any) => x.id === id);
      let invoiceData: any = null;
      let invoiceName: string | undefined;
      if (local) {
        invoiceData = local.invoice_data || local.cell_values || local.cell_values_json || local.cell_values || null;
        invoiceName = local.invoice_name || invoiceName;
      }

      if (!invoiceData) {
        // Fallback to fetching invoice instance endpoint
        const res = await fetch(`/api/excel/invoice?invoiceId=${id}`);
        let respJson: any = null;
        if (res.ok) respJson = await res.json();
        const inv = respJson?.invoice || respJson || {};
        invoiceData = inv?.invoice_data || inv?.cell_values || {};
        invoiceName = inv?.invoice_name || invoiceName;
      }

      // Call export endpoint with the resolved invoice data
      const exportRes = await fetch('/api/excel/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, cellValues: invoiceData || {}, invoiceName: invoiceName || `invoice_${id}` }),
      });

      if (!exportRes.ok) throw new Error('Export failed');

      const blob = await exportRes.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceName || 'invoice'}_${id}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download invoice error', error);
      alert('Failed to download invoice');
    }
  };

  const downloadSelectedZip = async () => {
    try {
      const ids = Object.entries(selected).filter(([, v]) => v).map(([k]) => Number(k));
      if (ids.length === 0) {
        alert('Select at least one invoice');
        return;
      }
      const res = await fetch('/api/excel/export-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId, invoiceIds: ids }),
      });

      if (!res.ok) throw new Error('Zip export failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoices_${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download zip error', error);
      alert('Failed to download zip');
    }
  };

  const removeInvoice = async (id: number) => {
    if (!confirm('Remove this saved invoice?')) return;
    try {
      // Optimistically update parent/UI
      if (onDeleteSuccess) onDeleteSuccess(id);

      let res: Response;
      if (typeof (workflowId) === 'number' && workflowId > 0) {
        res = await fetch(`/api/workflows/${workflowId}/invoices`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceId: id }),
        });
      } else {
        res = await fetch('/api/excel/invoice', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceId: id }),
        });
      }

      if (!res.ok) throw new Error('Delete failed');
      await refreshInvoices();
      showToast('Saved invoice removed', 'success');
    } catch (error) {
      console.error('Delete invoice error', error);
      showToast('Failed to delete invoice', 'error');
      try { await refreshInvoices(); } catch {}
    }
  };

  return (
    <div className={`fixed right-0 top-0 h-full bg-white border-l border-gray-200 shadow-lg transition-all duration-300 z-50 ${isOpen ? 'w-80' : 'w-0'} overflow-hidden`}>
      <div className="h-full overflow-y-auto p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Saved Invoices</h3>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>

        {invoices.length === 0 ? (
          <p className="text-sm text-gray-500">No saved invoices yet for this template.</p>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div key={inv.id} className="p-2 border rounded flex items-center justify-between">
                <div>
                  <div className="font-medium">{inv.invoice_name}</div>
                  <div className="text-xs text-gray-500">{inv.created_at}</div>
                </div>
                <div className="flex gap-2 items-center">
                  <input type="checkbox" checked={!!selected[inv.id]} onChange={() => toggle(inv.id)} />
                  <Button size="sm" onClick={() => downloadInvoice(inv.id)}>Download</Button>
                      <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => removeInvoice(inv.id)}>Remove</Button>
                </div>
              </div>
            ))}

            <div className="flex gap-2 mt-4">
              <Button onClick={downloadSelectedZip} className="flex-1">Download Selected (ZIP)</Button>
              <Button onClick={refreshInvoices} variant="outline">Refresh</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
