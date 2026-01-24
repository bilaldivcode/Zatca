import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const templateId = request.nextUrl.searchParams.get('templateId');

    if (!templateId) {
      return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
    }

    // Get all saved template configs for this template
    const configs = await pool.query(
      'SELECT * FROM saved_template_configs WHERE template_id = $1 ORDER BY updated_at DESC',
      [templateId]
    );

    return NextResponse.json({ configs: configs.rows });
  } catch (error) {
    console.error('Error fetching saved template configs:', error);
    return NextResponse.json({ error: 'Failed to fetch template configs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { templateId, configName, configDescription } = await request.json();

    if (!templateId || !configName) {
      return NextResponse.json({ error: 'Template ID and config name required' }, { status: 400 });
    }

    // Save template config
    const result = await pool.query(
      `INSERT INTO saved_template_configs (template_id, config_name, config_description)
       VALUES ($1, $2, $3)
       ON CONFLICT (template_id, config_name) DO UPDATE SET config_description = $3, updated_at = NOW()
       RETURNING id`,
      [templateId, configName, configDescription || '']
    );

    return NextResponse.json({
      success: true,
      configId: result.rows[0].id,
      message: 'Template config saved successfully',
    });
  } catch (error) {
    console.error('Error saving template config:', error);
    return NextResponse.json({ error: 'Failed to save template config' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const configId = request.nextUrl.searchParams.get('configId');

    if (!configId) {
      return NextResponse.json({ error: 'Config ID required' }, { status: 400 });
    }

    await pool.query('DELETE FROM saved_template_configs WHERE id = $1', [configId]);

    return NextResponse.json({
      success: true,
      message: 'Template config deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting template config:', error);
    return NextResponse.json({ error: 'Failed to delete template config' }, { status: 500 });
  }
}
