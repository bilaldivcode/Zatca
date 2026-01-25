'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

export default function SavedWorkflowsPage() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/workflows');
        const json = await res.json();
        if (res.ok) setWorkflows(json.workflows || []);
      } catch (err) {
        console.error('Load workflows', err);
      }
    };
    load();
  }, []);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Saved Workflows</h1>
        <Link href="/workflows/new" className="text-blue-600">Create New</Link>
      </div>

      <div className="space-y-3">
        {workflows.map(w => (
          <div key={w.id} className="p-3 border rounded flex items-center justify-between">
            <div>
              <div className="font-medium">{w.workflow_name}</div>
              <div className="text-sm text-gray-500">{w.description}</div>
            </div>
            <div className="flex gap-2">
              <Link href={`/workflows/${w.id}`} className="text-blue-600">Open</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
