const tiltKeys = new Set();
const mobileControls = document.createElement('div');
mobileControls.className = 'mobile-controls';
mobileControls.setAttribute('aria-label', 'Touch flight controls');
mobileControls.innerHTML = '<div class="throttle"><button data-code="KeyW" aria-label="Increase throttle">THR +</button><button data-code="KeyS" aria-label="Decrease throttle">THR −</button></div>' +
'<div class="steer"><button class="pitch-up" data-code="ArrowUp" aria-label="Pitch up">▲</button><button class="bank-left" data-code="ArrowLeft" aria-label="Bank left">◀</button><button class="pitch-down" data-code="ArrowDown" aria-label="Pitch down">▼</button><button class="bank-right" data-code="ArrowRight" aria-label="Bank right">▶</button></div>';
document.querySelector('.overlay').append(mobileControls);
const mobileHint = document.createElement('p');
mobileHint.className = 'mobile-hint';
mobileHint.textContent = 'Hold THR + / − for throttle. Hold ▲ / ▼ to pitch and ◀ / ▶ to bank. You can hold controls together.';
document.querySelector('.card').append(mobileHint);
const activePointers = new Map();
const sendMobileKey = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
const releasePointer = id => { const entry = activePointers.get(id); if (!entry) return; activePointers.delete(id); entry.button.classList.remove('pressed'); if (!tiltKeys.has(entry.code) && ![...activePointers.values()].some(item => item.code === entry.code)) sendMobileKey('keyup', entry.code); };
const releaseMobileKeys = () => { for (const id of [...activePointers.keys()]) releasePointer(id); };
mobileControls.querySelectorAll('button[data-code]').forEach(button => {
button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); const code = button.dataset.code; if (!tiltKeys.has(code) && ![...activePointers.values()].some(item => item.code === code)) sendMobileKey('keydown', code); activePointers.set(e.pointerId, { code, button }); button.classList.add('pressed'); });
button.addEventListener('pointerup', e => releasePointer(e.pointerId));
button.addEventListener('pointercancel', e => releasePointer(e.pointerId));
button.addEventListener('lostpointercapture', e => releasePointer(e.pointerId));
});
window.addEventListener('blur', releaseMobileKeys);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseMobileKeys(); });
['start', 'reset', 'approach'].forEach(id => document.getElementById(id).addEventListener('click', releaseMobileKeys));
window.addEventListener('pointerup', e => releasePointer(e.pointerId), true);
window.addEventListener('pointercancel', e => releasePointer(e.pointerId), true);
window.addEventListener('contextmenu', e => { if (matchMedia('(max-width: 700px), (pointer: coarse)').matches) e.preventDefault(); }, true);
const tiltButton = document.createElement('button');
tiltButton.type = 'button'; tiltButton.className = 'tilt-button'; tiltButton.textContent = 'TILT OFF'; tiltButton.setAttribute('aria-pressed', 'false');
tiltButton.setAttribute('aria-label', 'Toggle tilt controls'); document.querySelector('.actions').prepend(tiltButton);
mobileHint.textContent += ' Or tap TILT, hold your phone level to calibrate, then tilt to steer.';
let tiltEnabled = false, tiltNeutral = null, sensorTimer;
const touchHas = code => [...activePointers.values()].some(item => item.code === code);
const setTiltKeys = next => { for (const code of [...tiltKeys]) if (!next.has(code)) { tiltKeys.delete(code); if (!touchHas(code)) sendMobileKey('keyup', code); } for (const code of next) if (!tiltKeys.has(code)) { if (!touchHas(code)) sendMobileKey('keydown', code); tiltKeys.add(code); } };
const tiltAngles = e => { const angle = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) % 360; const b = e.beta, g = e.gamma; if (angle === 90 || angle === -270) return { roll: b, pitch: -g, angle }; if (angle === 270 || angle === -90) return { roll: -b, pitch: g, angle }; if (Math.abs(angle) === 180) return { roll: -g, pitch: -b, angle }; return { roll: g, pitch: b, angle }; };
const tiltDiff = (a, b) => ((a - b + 540) % 360) - 180;
const onTilt = e => { if (!tiltEnabled || e.beta == null || e.gamma == null) return; clearTimeout(sensorTimer); sensorTimer = setTimeout(() => setTiltKeys(new Set()), 750); const now = tiltAngles(e); if (!tiltNeutral || tiltNeutral.angle !== now.angle) { tiltNeutral = now; setTiltKeys(new Set()); tiltButton.textContent = 'TILT ON'; return; } const roll = tiltDiff(now.roll, tiltNeutral.roll), pitch = tiltDiff(now.pitch, tiltNeutral.pitch), next = new Set(); if (roll > 10) next.add('ArrowRight'); else if (roll < -10) next.add('ArrowLeft'); if (pitch > 10) next.add('ArrowUp'); else if (pitch < -10) next.add('ArrowDown'); setTiltKeys(next); };
const stopTilt = () => { tiltEnabled = false; tiltNeutral = null; clearTimeout(sensorTimer); setTiltKeys(new Set()); window.removeEventListener('deviceorientation', onTilt); tiltButton.textContent = 'TILT OFF'; tiltButton.setAttribute('aria-pressed', 'false'); };
tiltButton.addEventListener('click', async () => {
if (tiltEnabled) { stopTilt(); return; }
if (!window.isSecureContext || !window.DeviceOrientationEvent) { tiltButton.textContent = 'NO TILT'; return; }
try { if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') { tiltButton.textContent = 'NO TILT'; return; } } catch (_) { tiltButton.textContent = 'NO TILT'; return; }
tiltEnabled = true; tiltNeutral = null; tiltButton.textContent = 'HOLD LEVEL'; tiltButton.setAttribute('aria-pressed', 'true'); window.addEventListener('deviceorientation', onTilt);
sensorTimer = setTimeout(() => { if (!tiltNeutral) { stopTilt(); tiltButton.textContent = 'NO SENSOR'; } }, 5000);
});
window.addEventListener('blur', stopTilt);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopTilt(); });
window.addEventListener('orientationchange', () => { tiltNeutral = null; setTiltKeys(new Set()); });
['start', 'reset', 'approach'].forEach(id => document.getElementById(id).addEventListener('click', stopTilt));