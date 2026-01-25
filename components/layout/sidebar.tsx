'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);

  const items = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/workflows', label: 'Workflows' },
    { href: '/workflows/new', label: 'Create Workflow' },
    { href: '/templates', label: 'Templates' },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <aside className="w-full md:w-64 bg-white border-r border-gray-200 md:min-h-screen">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-col p-4">
        <div className="mb-6">
          <h2 className="text-lg font-semibold">ZATCA System</h2>
        </div>
        <nav className="space-y-2">
          {items.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className={`block px-3 py-2 rounded hover:bg-gray-100 ${isActive(it.href) ? 'bg-gray-100 font-semibold' : ''}`}
            >
              {it.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Mobile topbar */}
      <div className="md:hidden flex items-center justify-between p-3">
        <h2 className="text-lg font-semibold">ZATCA</h2>
        <button
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="p-2 rounded hover:bg-gray-100"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Mobile drawer overlay */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-white border-r border-gray-200 p-4">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold">ZATCA System</h2>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="p-2 rounded hover:bg-gray-100">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav className="space-y-2">
              {items.map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setOpen(false)}
                  className={`block px-3 py-2 rounded hover:bg-gray-100 ${isActive(it.href) ? 'bg-gray-100 font-semibold' : ''}`}
                >
                  {it.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex-1 bg-black bg-opacity-40" onClick={() => setOpen(false)} />
        </div>
      )}
    </aside>
  );
}
