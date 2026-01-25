export function nextInvoiceNumberRandom(current: number) {
  const increment = Math.floor(Math.random() * 151) + 150; // 150-300
  return Number(current) + increment;
}

export function applyAutoFill(cellValues: Record<string, any>, rules: any) {
  const out = { ...(cellValues || {}) };
  if (!rules) return out;
  if (rules.customer_name) out.customer_name = out.customer_name || rules.customer_name;
  if (rules.customer_vat) out.customer_vat = out.customer_vat || rules.customer_vat;
  return out;
}

export function validateForm(cellValues: Record<string, any>, rules: any) {
  const errors: Record<string, string> = {};
  if (!rules) return { valid: true, errors };

  // validate invoice_date month
  if (cellValues.invoice_date) {
    const d = new Date(cellValues.invoice_date);
    if (isNaN(d.getTime())) {
      errors.invoice_date = 'Invalid date';
    } else if (rules.allowed_months && Array.isArray(rules.allowed_months) && rules.allowed_months.length > 0) {
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`;
      if (!rules.allowed_months.includes(month)) {
        errors.invoice_date = 'Date month not allowed';
      }
    }
  }

  // validate VAT
  const vat = cellValues.customer_vat || cellValues.vat;
  if (vat) {
    if (!/^\d{15}$/.test(String(vat))) errors.customer_vat = 'Customer VAT must be 15 digits';
  }

  // validate per-invoice amount
  const amountRaw = cellValues.total_amount ?? cellValues.total ?? null;
  const amount = amountRaw !== null ? Number(amountRaw) : null;
  if (amount !== null && rules.per_invoice_max !== null && rules.per_invoice_max !== undefined) {
    if (Number(amount) > Number(rules.per_invoice_max)) {
      errors.total_amount = 'Amount exceeds per-invoice limit';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
