const { updated, interval } = document.body.dataset;
const start = Number(updated), every = Number(interval);
const span = (ms) => {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} hr${m % 60 && h < 6 ? ` ${m % 60} min` : ''}` : `${Math.floor(h / 24)} day${h < 48 ? '' : 's'}`;
};
function tick() {
  const now = Date.now();
  for (const t of document.querySelectorAll('time')) {
    const d = new Date(t.dateTime);
    t.textContent = `${span(now - d)} ago`;
    t.title = d.toLocaleString();
  }
  if (!start) return;
  const left = start + every - now;
  document.getElementById('status').textContent = left > 0 ? `Updated ${span(now - start)} ago, next in ${span(left)}` : 'New stories are ready. Reload to see them.';
  document.getElementById('progress').style.width = `${Math.min(100, ((now - start) / every) * 100)}%`;
}
tick();
setInterval(tick, 30000);
// Pick up the new edition when someone comes back to an old tab.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && start && Date.now() > start + every) location.reload();
});
// Publishers sometimes block or remove images.
for (const img of document.querySelectorAll('.pic img')) {
  const drop = () => img.parentElement.remove();
  if (img.complete && !img.naturalWidth && img.loading !== 'lazy') drop();
  else img.addEventListener('error', drop);
}
