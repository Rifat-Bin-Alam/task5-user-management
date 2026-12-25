document.addEventListener('DOMContentLoaded', () => {
  // Initialize Bootstrap tooltips without animation
  document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => {
    new bootstrap.Tooltip(el, { animation: false });
  });

  const selectAll = document.getElementById('selectAll');
  const rowCheckboxes = Array.from(document.querySelectorAll('.user-checkbox'));
  const btnBlock = document.getElementById('btnBlock');
  const btnUnblock = document.getElementById('btnUnblock');
  const btnDelete = document.getElementById('btnDelete');

  function updateToolbarState() {
    const selectedCount = rowCheckboxes.filter((cb) => cb.checked).length;
    const hasSelection = selectedCount > 0;

    if (btnBlock) btnBlock.disabled = !hasSelection;
    if (btnUnblock) btnUnblock.disabled = !hasSelection;
    if (btnDelete) btnDelete.disabled = !hasSelection;

    if (selectAll) {
      selectAll.checked = rowCheckboxes.length > 0 && selectedCount === rowCheckboxes.length;
      selectAll.indeterminate = selectedCount > 0 && selectedCount < rowCheckboxes.length;
    }
  }

  if (selectAll) {
    selectAll.addEventListener('change', () => {
      rowCheckboxes.forEach((cb) => {
        cb.checked = selectAll.checked;
      });
      updateToolbarState();
    });
  }

  rowCheckboxes.forEach((cb) => {
    cb.addEventListener('change', updateToolbarState);
  });

  updateToolbarState();

  // Format ISO timestamps as readable relative times with exact date in tooltip
  function formatRelativeTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Never';

    const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSeconds < 60) return 'less than a minute ago';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;

    return date.toLocaleDateString();
  }

  document.querySelectorAll('.last-login-time').forEach((el) => {
    const iso = el.dataset.timestamp;
    if (!iso) return;

    const date = new Date(iso);
    el.textContent = formatRelativeTime(iso);
    el.setAttribute('title', date.toLocaleString());
    new bootstrap.Tooltip(el, { animation: false });
  });
});
