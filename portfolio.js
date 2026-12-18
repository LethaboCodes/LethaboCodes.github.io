const nav = document.querySelector('nav');
const menu = nav.querySelector('button[aria-controls]');
const links = [...nav.querySelectorAll('a')];
const targets = links.map(link => document.querySelector(link.hash));
const mobile = matchMedia('(max-width: 760px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Close' : 'Menu';
    if (open) nav.scrollIntoView({ block: 'start' });
}

menu.hidden = false;
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
mobile.addEventListener('change', () => setMenu(false));
document.addEventListener('click', event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(event.target)) setMenu(false);
});
nav.addEventListener('focusout', event => {
    if (menu.getAttribute('aria-expanded') === 'true' && !nav.contains(event.relatedTarget)) setMenu(false);
});
nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
    }
});

// The final sections can share a viewport. Honour a direct jump to either one.
function updateSection() {
    const threshold = nav.offsetHeight + 12;
    let index = targets.findLastIndex(target => target.getBoundingClientRect().top <= threshold);
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        const requested = links.findIndex(link => link.hash === location.hash);
        index = requested > 0 && targets[requested].getBoundingClientRect().top >= threshold - 14
            ? requested : links.length - 1;
    }
    links.forEach((link, i) => {
        if (link.hasAttribute('aria-current') === (i === index)) return;
        if (i === index) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    });
}

window.addEventListener('scroll', updateSection, { passive: true });
window.addEventListener('hashchange', updateSection);
new ResizeObserver(updateSection).observe(document.body);
updateSection();

const projects = document.getElementById('project-list');
const controls = document.querySelector('.projects-navigation [role="group"]');
const [previous, next] = controls.querySelectorAll('button');

function updateControls() {
    const remaining = projects.scrollWidth - projects.clientWidth - projects.scrollLeft;
    controls.hidden = projects.scrollWidth <= projects.clientWidth + 1;
    const focused = document.activeElement;
    previous.disabled = projects.scrollLeft <= 1;
    next.disabled = remaining <= 1;
    if (focused === next && next.disabled) previous.focus({ preventScroll: true });
    if (focused === previous && previous.disabled) next.focus({ preventScroll: true });
}

function moveProject(direction) {
    const [first, second] = projects.children;
    const step = second.offsetLeft - first.offsetLeft;
    projects.scrollBy({ left: direction * step, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) moveProject(Number(button.dataset.direction));
});
projects.addEventListener('keydown', event => {
    if (event.target !== projects || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    moveProject(event.key === 'ArrowRight' ? 1 : -1);
});
projects.addEventListener('scroll', updateControls, { passive: true });
new ResizeObserver(updateControls).observe(projects);
updateControls();

async function updateLatestCommitDate() {
    try {
        const response = await fetch('https://api.github.com/repos/LethaboCodes/LethaboCodes.github.io/commits?per_page=1');
        if (!response.ok) return;
        const [latest] = await response.json();
        const date = new Date(latest.commit.committer.date);
        document.getElementById('last-updated-date').textContent =
            'Updated ' + date.toLocaleDateString('en-ZA', { dateStyle: 'long' });
    } catch {
        // The portfolio remains usable offline or when GitHub rate limits requests.
    }
}
updateLatestCommitDate();
