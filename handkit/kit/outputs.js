// Doors out of the kit. Every gesture event leaves as a "handkit:gesture" event on the page;
// two more doors can be opened in the settings (group "out").
//
//   window.addEventListener('handkit:gesture', (e) => { const g = e.detail; ... });

export function openDoors(kit, target = globalThis) {
  let channel = null;
  kit.on('gesture', (event) => {
    const message = { kit: 'handkit', type: 'gesture', ...event };
    try { target.dispatchEvent?.(new CustomEvent('handkit:gesture', { detail: event })); } catch { /* no page */ }
    if (kit.settings.get('out', 'channel')) {
      try { channel ||= new BroadcastChannel('handkit'); channel.postMessage(message); } catch { /* not offered here */ }
    } else if (channel) { channel.close(); channel = null; }
    if (kit.settings.get('out', 'parent') && target.parent && target.parent !== target) {
      try { target.parent.postMessage(message, '*'); } catch { /* no parent to hear */ }
    }
  });
}
