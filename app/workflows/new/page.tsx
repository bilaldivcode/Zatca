'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
// ExcelUpload removed: templates are uploaded via Templates page
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function NewWorkflowPage() {
  const router = useRouter();
  const [workflowName, setWorkflowName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerVat, setCustomerVat] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [perInvoiceMax, setPerInvoiceMax] = useState('');
  const [allowedMonths, setAllowedMonths] = useState('');
  const [startingInvoiceNumber, setStartingInvoiceNumber] = useState('1');
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // no upload handler here; templates are managed from the Templates page

  // load available templates to allow selecting existing ones
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const res = await fetch('/api/excel/templates');
        const json = await res.json();
        if (res.ok) setAvailableTemplates(json.templates || []);
      } catch (err) {
        console.error('Failed to load templates', err);
      }
    };
    loadTemplates();
  }, []);

  const handleCreate = async () => {
    if (!workflowName || !customerName) {
      alert('Please provide workflow name and customer name');
      return;
    }
    setIsSubmitting(true);
    try {
      const body = {
        workflowName,
        description: '',
        clientInfo: {
          customerName,
          customerVat,
          totalAmount: Number(totalAmount || 0),
          perInvoiceMax: Number(perInvoiceMax || 0),
          allowedMonths: allowedMonths.split(',').map(s => s.trim()).filter(Boolean),
          startingInvoiceNumber: Number(startingInvoiceNumber || 1),
        },
        templateId,
      };

      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create workflow');

      // navigate to workflow editor
      router.push(`/workflows/${json.workflowId}`);
    } catch (err) {
      console.error('Create workflow error', err);
      alert('Failed to create workflow');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold mb-4">Create New Workflow</h1>

      <div className="grid gap-4 max-w-2xl">
        <Input placeholder="Workflow Name" value={workflowName} onChange={(e:any)=>setWorkflowName(e.target.value)} />

        <h3 className="text-lg font-medium">Client Information</h3>
        <Input placeholder="Customer Name" value={customerName} onChange={(e:any)=>setCustomerName(e.target.value)} />
        <Input placeholder="Customer VAT (15 digits)" value={customerVat} onChange={(e:any)=>setCustomerVat(e.target.value)} />
        <Input placeholder="Total amount (including VAT)" value={totalAmount} onChange={(e:any)=>setTotalAmount(e.target.value)} />
        <Input placeholder="Per-invoice max" value={perInvoiceMax} onChange={(e:any)=>setPerInvoiceMax(e.target.value)} />
        <Input placeholder="Allowed months (comma separated, YYYY-MM)" value={allowedMonths} onChange={(e:any)=>setAllowedMonths(e.target.value)} />
        <Input placeholder="Starting invoice number" value={startingInvoiceNumber} onChange={(e:any)=>setStartingInvoiceNumber(e.target.value)} />

        <h3 className="text-lg font-medium">Template</h3>
        <p className="text-sm text-gray-500">Select an existing template from the list below.</p>
        {availableTemplates.length > 0 && (
          <div className="mt-4">
            <h4 className="font-medium">Or pick an existing template</h4>
            <div className="space-y-2 mt-2">
              {availableTemplates.map((t) => (
                <div key={t.id} className={`p-2 border rounded ${templateId===t.id ? 'bg-blue-50' : ''}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{t.name}</div>
                      <div className="text-sm text-gray-500">{t.sheet_name}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => setTemplateId(t.id)}>Select</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-4">
          <Button onClick={handleCreate} disabled={isSubmitting} className="bg-blue-600 hover:bg-blue-700">Create & Start</Button>
        </div>
      </div>
    </div>
  );
}
