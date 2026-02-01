"use client";

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  async function loadTemplates() {
    setLoading(true);
    try {
      const res = await fetch('/api/excel/templates');
      const json = await res.json();
      if (res.ok) setTemplates(json.templates || []);
    } catch (error) {
      console.error('Failed to load templates', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this template? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      // initial delete attempt
      let res = await fetch('/api/excel/templates', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: id }),
      });
      let json = await res.json().catch(() => ({}));
      if (res.status === 409 && json.inUse) {
        const proceed = confirm(`This template is used by ${json.refs} saved invoice(s). Delete anyway?`);
        if (!proceed) return;
        // send forced delete
        res = await fetch('/api/excel/templates', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateId: id, force: true }),
        });
        json = await res.json().catch(() => ({}));
      }

      if (!res.ok) throw new Error(json.error || 'Delete failed');
      setTemplates((t) => t.filter((x) => x.id !== id));
    } catch (error) {
      console.error('Failed to delete template', error);
      alert(error instanceof Error ? error.message : String(error) || 'Failed to delete template');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Templates</h1>
        <Link href="/">
          <Button size="sm">Upload Template</Button>
        </Link>
      </div>

      {loading ? (
        <p>Loading templates...</p>
      ) : templates.length === 0 ? (
        <p className="text-gray-500">No templates found.</p>
      ) : (
        <div className="space-y-3">
          {templates.map((t) => (
            <div key={t.id} className="p-3 border rounded flex items-center justify-between">
              <div>
                <div className="font-medium">{t.name}</div>
                <div className="text-sm text-gray-500">{t.sheet_name}</div>
              </div>
              <div className="flex gap-2">
                <Link href={`/templates/${t.id}`}>
                  <Button size="sm">Open</Button>
                </Link>
                <Button size="sm" variant="destructive" onClick={() => handleDelete(t.id)} disabled={deletingId === t.id}>
                  {deletingId === t.id ? 'Deleting...' : 'Delete'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
