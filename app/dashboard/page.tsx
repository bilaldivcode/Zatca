'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

export default function DashboardPage() {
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
      <h1 className="text-2xl font-semibold mb-4">Dashboard</h1>
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 border rounded">
          <h3 className="font-medium">Quick Actions</h3>
          <div className="mt-3 space-y-2">
            <Link className="text-blue-600" href="/workflows/new">Create New Workflow</Link>
            <Link className="text-blue-600" href="/workflows">Saved Workflows</Link>
          </div>
        </div>

        <div className="p-4 border rounded">
          <h3 className="font-medium">Recent Workflows</h3>
          <div className="mt-3 space-y-2">
            {workflows.slice(0,5).map(w => (
              <div key={w.id} className="flex items-center justify-between">
                <div>{w.workflow_name}</div>
                <Link className="text-sm text-blue-600" href={`/workflows/${w.id}`}>Open</Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
