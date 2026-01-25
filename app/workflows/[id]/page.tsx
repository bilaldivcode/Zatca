'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ExcelRenderer } from '@/components/excel-renderer';
import { InvoiceListSidebar } from '@/components/invoice-list-sidebar';
import { InvoiceEditForm } from '@/components/invoice-edit-form';
import { Button } from '@/components/ui/button';
import { showToast } from '@/lib/toast';

export default function WorkflowEditorPage() {
  const params = useParams();
  const id = params?.id;
  const [workflow, setWorkflow] = useState<any>(null);
  const [rules, setRules] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [templateData, setTemplateData] = useState<any>(null);
  const [savedInvoices, setSavedInvoices] = useState<any[]>([]);
  const [invoicesOpen, setInvoicesOpen] = useState(false);
  const [currentFormData, setCurrentFormData] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const wfRes = await fetch(`/api/workflows/${id}`);
        const wfJson = await wfRes.json();
        if (wfRes.ok) {
          setWorkflow(wfJson.workflow);
          setRules(wfJson.rules);
        }

        const tRes = await fetch(`/api/excel/templates?workflowId=${id}`);
        const tJson = await tRes.json();
        if (tRes.ok) {
          setTemplates(tJson.templates || []);
          if (tJson.templates && tJson.templates.length > 0) {
            setSelectedTemplateId(tJson.templates[0].id);
          }
        }
        // load saved invoices and initialize form with last saved invoice if present
        const invs = await refreshSavedInvoices();
        if (invs && invs.length > 0) {
          const first = invs[0];
          const vals = first.cell_values || first.invoice_data || first.cell_values_json || {};
          // only initialize if currentFormData is empty to avoid overwriting edits
          if (!currentFormData || Object.keys(currentFormData).length === 0) {
            setCurrentFormData((prev) => {
              try {
                return JSON.stringify(prev || {}) === JSON.stringify(vals || {}) ? prev : (vals || {});
              } catch {
                return vals || {};
              }
            });
          }
        }
      } catch (err) {
        console.error('Load workflow error', err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id]);

  const refreshSavedInvoices = async () => {
    if (!id) return [];
    try {
      const res = await fetch(`/api/workflows/${id}/invoices`);
      const json = await res.json();
      const arr = (res.ok ? (json.invoices || json || []) : []);
      setSavedInvoices(arr);
      return arr;
    } catch (err) {
      console.error('Failed to load saved invoices', err);
      return [];
    }
  };

  useEffect(() => {
    if (!selectedTemplateId) return;
    const loadTemplate = async () => {
      try {
        const res = await fetch(`/api/excel/template?id=${selectedTemplateId}`);
        const json = await res.json();
        if (res.ok) setTemplateData(json);
      } catch (err) {
        console.error('Failed to load template', err);
      }
    };
    loadTemplate();
  }, [selectedTemplateId]);

  const handleSaveInvoice = async (data: Record<string, any>) => {
    if (!id) return false;
    try {
      const body = {
        templateId: selectedTemplateId,
        invoice_date: data.invoice_date || new Date().toISOString(),
        invoice_number: data.invoice_number ? Number(data.invoice_number) : null,
        cell_values: data,
      };
      const res = await fetch(`/api/workflows/${id}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        console.error('Save invoice error', json.error || 'Failed to save invoice');
        alert(json.error || 'Failed to save invoice');
        return false;
      }

      // optimistic update: update rules.current_invoice_number
      if (rules) {
        const nextNum = body.invoice_number ? Number(body.invoice_number) : null;
        if (Number.isInteger(nextNum)) {
          setRules((r: any) => ({ ...(r || {}), current_invoice_number: nextNum }));
        }
      }

      alert('Invoice saved successfully');
      return true;
    } catch (err) {
      console.error('Save invoice error', err);
      alert('Failed to save invoice');
      return false;
    }
  };

  const handleCreateNextInvoice = async () => {
    if (!id) return;
    try {
      // Save current invoice first; if save fails, stop
      const saved = await handleSaveInvoice(currentFormData || {});
      if (!saved) return;
      // ask server to reserve next invoice number (deterministic increment)
      const res = await fetch(`/api/workflows/${id}/next-number`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deterministic: true, minInc: 150, maxInc: 300 }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error('Failed to reserve next number', json.error || json);
        alert('Failed to reserve next invoice number');
        return;
      }

      const nextNumber = Number(json.nextInvoiceNumber ?? json.nextInvoiceNumber ?? null);
      if (!Number.isInteger(nextNumber)) {
        console.error('Invalid next number from server', json);
        alert('Invalid next invoice number received');
        return;
      }

      // prepare new form with invoice_number set to reserved number
      const nextValues = {
        ...currentFormData,
        invoice_number: nextNumber,
      };

      // optimistic update: update local rules and form so UI doesn't flicker
      setRules((r:any)=>({...(r||{}), current_invoice_number: nextNumber}));
      setCurrentFormData((prev) => {
        try {
          return JSON.stringify(prev || {}) === JSON.stringify(nextValues || {}) ? prev : nextValues;
        } catch {
          return nextValues;
        }
      });
    } catch (err) {
      console.error('Create next invoice error', err);
      alert('Failed to create next invoice');
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold mb-4">Workflow Editor</h1>

      {!workflow ? (
        <p>Loading...</p>
      ) : (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-1 space-y-4">
            <div>
              <h2 className="font-medium">Workflow</h2>
              <div className="text-sm text-gray-600">{workflow.workflow_name}</div>
            </div>
            <div>
              <h3 className="font-medium">Client Info</h3>
              <div className="text-sm text-gray-600">{rules?.customer_name}</div>
              <div className="text-sm text-gray-600">VAT: {rules?.customer_vat}</div>
            </div>

            <div>
              <h3 className="font-medium">Templates</h3>
                <div className="flex items-center gap-2 mb-2">
                  <button className="px-3 py-1 rounded bg-gray-100" onClick={async ()=>{ await refreshSavedInvoices(); setInvoicesOpen(true); }}>Saved Files</button>
                </div>
                <div className="space-y-2">
                {templates.map((t) => (
                  <div key={t.id} className={`p-2 border rounded ${selectedTemplateId===t.id?'bg-blue-50':''}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{t.name}</div>
                        <div className="text-xs text-gray-500">{t.sheet_name}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setSelectedTemplateId(t.id)}>Use</Button>
                        <Button size="sm" variant="outline" onClick={async ()=>{
                          try {
                            const res = await fetch('/api/excel/templates/associate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ templateId: t.id, workflowId: id }) });
                            if (!res.ok) throw new Error('Failed');
                            alert('Template associated to workflow');
                          } catch (err) { console.error(err); alert('Failed to associate template'); }
                        }}>Associate</Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-span-2 space-y-4">
            {!templateData ? (
              <p>Select a template to begin editing.</p>
            ) : (
              <>
                <ExcelRenderer
                  cells={templateData.cells || []}
                  labels={templateData.labels || []}
                  mergedCells={templateData.template?.mergedCells || []}
                  colWidths={templateData.template?.colWidths || []}
                  rowHeights={templateData.template?.rowHeights || []}
                  range={templateData.template?.range}
                  onCellSelect={() => {}}
                  invoiceData={currentFormData}
                />

                <div className="flex items-center justify-end gap-2 mb-3">
                  <Button size="sm" onClick={handleCreateNextInvoice} className="bg-green-600 hover:bg-green-700">Create Next Invoice</Button>
                </div>
                <InvoiceEditForm
                  labels={templateData.labels || []}
                  cellsData={templateData.cells || []}
                  // Do not live-update invoice preview; only apply on Save
                  onSave={async (d) => {
                    try {
                      // send debug log to server (dev-only) so terminal shows mapping
                      try {
                        await fetch('/api/debug/log', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ source: 'workflow-save-local', workflowId: id, data: d }),
                        });
                      } catch (e) {
                        /* ignore logging failures */
                      }

                      setCurrentFormData((prev) => {
                        try {
                          return JSON.stringify(prev || {}) === JSON.stringify(d || {}) ? prev : d;
                        } catch {
                          return d;
                        }
                      });
                      showToast('Form updated (local only)', 'info');
                      return true;
                    } catch (err) {
                      console.error('Local save error', err);
                      showToast('Failed to update form', 'error');
                      return false;
                    }
                  }}
                  initialValues={currentFormData}
                  workflowRules={rules}
                />
                <InvoiceListSidebar
                  isOpen={invoicesOpen}
                  onClose={() => setInvoicesOpen(false)}
                  templateId={selectedTemplateId || 0}
                  invoices={savedInvoices}
                  refreshInvoices={refreshSavedInvoices}
                  workflowId={Number(id)}
                  onDeleteSuccess={(did)=>setSavedInvoices((s)=>s.filter(x=>x.id!==did))}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
