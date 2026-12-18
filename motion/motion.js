// One canvas travels with the active artwork. All other sections use stills.
const scenes = [
    { element: document.querySelector('.sculpture'), name: 'hero' },
    { element: document.querySelector('.field'), name: 'field' },
    { element: document.querySelector('.folds'), name: 'folds' }
];
const toggle = document.querySelector('.motion-toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 680px)');
const contrast = matchMedia('(forced-colors: active)');
const limited = navigator.connection?.saveData || navigator.deviceMemory <= 4 ||
    navigator.hardwareConcurrency <= 4 || matchMedia('(pointer: coarse)').matches;
const preference = 'portfolio.pauseMotion';
let paused = reduced.matches;
try { paused ||= localStorage.getItem(preference) === 'true'; } catch { /* optional */ }

let gpu, current, loading = false, unavailable = false;
let frame = 0, last = 0, nextDraw = 0, x = 0, y = 0, targetX = 0, targetY = 0;
let samples = 0, duration = 0;

function label() {
    toggle.classList.toggle('stopped', paused);
    toggle.title = paused ? 'Play motion' : 'Pause motion';
    toggle.setAttribute('aria-label', toggle.title);
}

function cancel() {
    cancelAnimationFrame(frame);
    last = frame = nextDraw = 0;
    duration = samples = 0;
}

function size() {
    if (!current) return;
    const { element, name } = current;
    const w = element.clientWidth, h = element.clientHeight;
    if (!w || !h) return;
    // Protect fine highlights on the portrait, especially on high-DPI phones.
    const hero = name === 'hero';
    const pixels = hero ? (limited ? 1200000 : 3000000) : (limited ? 420000 : 1250000);
    const density = hero ? Math.max(devicePixelRatio, 1.5) : devicePixelRatio;
    const ratio = Math.min(density, hero ? 2.5 : limited ? 1.3 : 1.75, Math.sqrt(pixels / (w*h)));
    const minimum = hero ? Math.min(devicePixelRatio, 1.5) : .85;
    // The portrait stays centred on wide screens. Only the silk continues into the gutter.
    const gutter = hero && !compact.matches
        ? element.parentElement.getBoundingClientRect().right - document.querySelector('.profile-image').getBoundingClientRect().right
        : 0;
    gpu.configure(name, w, h, Math.min(ratio, Math.max(minimum, ratio * current.quality)),
        compact.matches, 1 - gutter / w);
    gpu.draw(current.time, x, y);
}

function tick(now) {
    const elapsed = now - last;
    frame = requestAnimationFrame(tick);
    // Keep a cumulative deadline so high-refresh displays do not round
    // the frame interval up to a whole extra refresh on every draw.
    const interval = 1000 / (limited || current.quality < .7 ? 30 : 60);
    if (now < nextDraw - 1) return;
    nextDraw = !last || now - nextDraw >= interval ? now + interval : nextDraw + interval;
    const delta = last ? Math.min(elapsed, 80) / 1000 : 0;
    last = now;
    const ease = 1 - Math.exp(-delta * 3.4);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    current.time += delta;
    gpu.draw(current.time, x, y);
    // Reduce fill rate only after sustained slow frames, never on a single hitch.
    duration += delta;
    if (++samples === 60) {
        if (duration > (limited ? 2.7 : 1.65) && current.quality > .65) {
            current.quality *= .8;
            size();
        }
        duration = samples = 0;
    }
}

function detach() {
    cancel();
    if (!current) return;
    current.element.classList.remove('live');
    gpu.canvas.remove();
    current = null;
}

function fallback() {
    detach();
    unavailable = true;
    toggle.hidden = true;
    gpu?.dispose();
    gpu = null;
}

async function sync() {
    toggle.hidden = unavailable || contrast.matches;
    if (unavailable || document.hidden || contrast.matches) {
        cancel();
        return;
    }
    let candidate = null;
    for (const scene of scenes) {
        if (scene.visibility > (candidate?.visibility || 0)) candidate = scene;
    }
    if (candidate !== current) detach();
    if (!candidate || paused) {
        cancel();
        return;
    }
    if (!gpu) {
        if (loading) return;
        loading = true;
        try {
            const { studio } = await import('./renderer.js?v=8');
            gpu = studio(limited);
            gpu.canvas.addEventListener('webglcontextlost', fallback, { once: true });
        } catch {
            fallback();
        } finally {
            loading = false;
        }
        sync();
        return;
    }
    if (!current) {
        current = candidate;
        x = y = targetX = targetY = 0;
        current.element.append(gpu.canvas);
        size();
        current.element.classList.add('live');
    }
    if (!frame) frame = requestAnimationFrame(tick);
}

const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
        const scene = scenes.find(item => item.element === entry.target);
        scene.visibility = entry.intersectionRatio;
    }
    sync();
}, { threshold: [0, .01, .25, .5, .75, 1] });
const bounds = new ResizeObserver(entries => {
    if (entries.some(entry => entry.target === current?.element)) size();
});

for (const scene of scenes) {
    scene.quality = 1;
    scene.time = scene.visibility = 0;
    visibility.observe(scene.element);
    bounds.observe(scene.element);
}
window.addEventListener('pointermove', event => {
    if (!frame || event.pointerType === 'touch') return;
    targetX = event.clientX / innerWidth * 2 - 1;
    targetY = 1 - event.clientY / innerHeight * 2;
}, { passive: true });
document.addEventListener('pointerleave', () => { targetX = targetY = 0; });
toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(preference, String(paused)); } catch { /* optional */ }
    label();
    sync();
});
reduced.addEventListener('change', () => {
    paused = reduced.matches;
    try { paused ||= localStorage.getItem(preference) === 'true'; } catch { /* optional */ }
    label();
    sync();
});
contrast.addEventListener('change', sync);
document.addEventListener('visibilitychange', sync);
window.addEventListener('pagehide', () => {
    detach();
    gpu?.dispose();
    gpu = null;
});
window.addEventListener('pageshow', sync);
label();
