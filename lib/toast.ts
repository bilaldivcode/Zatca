export function showToast(message: string, type: 'success' | 'error' | 'info' = 'success') {
  try {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const el = document.createElement('div');
    el.id = id;
    el.textContent = message;
    el.style.position = 'fixed';
    el.style.right = '20px';
    el.style.bottom = '20px';
    el.style.padding = '10px 14px';
    el.style.borderRadius = '8px';
    el.style.zIndex = '9999';
    el.style.color = '#fff';
    el.style.boxShadow = '0 4px 10px rgba(0,0,0,0.15)';
    el.style.fontFamily = 'sans-serif';
    el.style.fontSize = '14px';
    if (type === 'success') el.style.background = '#16a34a';
    else if (type === 'error') el.style.background = '#dc2626';
    else el.style.background = '#374151';
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 250ms';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 2500);
  } catch (e) {
    // fallback: alert
    try { alert(message); } catch {}
  }
}
