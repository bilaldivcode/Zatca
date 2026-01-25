import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  // Dev-only debug logging endpoint
  try {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    try {
      console.log('== DEBUG LOG from client ==');
      console.log(JSON.stringify(body, null, 2));
      console.log('== END DEBUG LOG ==');
    } catch (e) {
      console.log('DEBUG: cannot stringify body', e);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Debug log error', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
