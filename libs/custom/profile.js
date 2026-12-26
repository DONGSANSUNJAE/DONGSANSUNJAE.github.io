const menuButton = document.querySelector('.toggle');
const navigation = document.querySelector('#sections');
const bar = document.querySelector('.bar');
const links = Array.from(navigation.querySelectorAll('a'));
const targets = links.map(link => document.querySelector(link.hash));
menuButton.hidden = false;
bar.classList.add('enhanced');

function setMenu(open) {
  navigation.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.firstElementChild.className = open ? 'fa fa-times' : 'fa fa-bars';
}

menuButton.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menuButton.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
  }
});

let active;
function updateSection() {
  let current = 0;
  targets.forEach((target, index) => {
    if (target && target.getBoundingClientRect().top <= 126) current = index;
  });
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    current = links.length - 1;
  }
  if (active === current) return;
  links[active]?.removeAttribute('aria-current');
  links[current].setAttribute('aria-current', 'location');
  active = current;
}
if (targets.every(Boolean)) {
  updateSection();
  window.addEventListener('scroll', updateSection, {passive: true});
  window.addEventListener('resize', updateSection);
}

const copyButton = document.querySelector('.copy');
const copyResult = document.querySelector('.copy-result');
if (navigator.clipboard?.writeText && copyButton) {
  copyButton.hidden = false;
  let timeout;
  copyButton.addEventListener('click', async () => {
    const email = document.querySelector('.email');
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      copyResult.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(email);
      copyResult.textContent = 'Email selected';
    }
    clearTimeout(timeout);
    timeout = setTimeout(() => { copyResult.textContent = ''; }, 1800);
  });
}

// Each pickup starts from the same open pose. Reversing it puts the
// object down before the next instruction, even if the user clicks mid-move.
function setupVla(scene) {
  const find = selector => scene.querySelector(selector);
  const replay = find('.vla-command');
  const upper = find('.upper-arm');
  const elbow = find('.elbow');
  const forearm = find('.forearm');
  const wrist = find('.wrist');
  const left = find('.left-jaw');
  const right = find('.right-jaw');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cube = { item: find('.cube'), shadow: find('.cube-shadow'), x: 90, y: 206, raisedX: 119, name: 'orange cube' };
  const ball = { item: find('.ball'), shadow: find('.ball-shadow'), x: 191, y: 214, raisedX: 160, name: 'blue ball' };
  const duration = 2830;
  let current = cube;
  let next = cube;
  let time = 0;
  let returning = false;
  let last;
  let frame;

  // Solve for the two joint angles, keeping the gripper vertical.
  function pose(x, y, opening) {
    const dx = x - 305;
    const dy = y - 160;
    const distance = Math.hypot(dx, dy);
    const shoulderAngle = Math.atan2(dy, dx) +
      Math.acos((distance ** 2 + 128 ** 2 - 150 ** 2) / (2 * distance * 128));
    const ex = 305 + 128 * Math.cos(shoulderAngle);
    const ey = 160 + 128 * Math.sin(shoulderAngle);
    const forearmAngle = Math.atan2(y - ey, x - ex);
    const degrees = radians => radians * 180 / Math.PI;
    upper.setAttribute('transform', `translate(305 160) rotate(${degrees(shoulderAngle) + 180})`);
    elbow.setAttribute('transform', `translate(${ex} ${ey})`);
    forearm.setAttribute('transform', `rotate(${degrees(forearmAngle) - 180})`);
    wrist.setAttribute('transform', `translate(${x} ${y})`);
    left.setAttribute('transform', `translate(${-27 - opening} 0)`);
    right.setAttribute('transform', `translate(${27 + opening} 0) scale(-1 1)`);
  }

  function draw() {
    function ease(start, end) {
      const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
      return t * t * (3 - 2 * t);
    }
    const reach = ease(0, 1080);
    const close = ease(1150, 1510);
    const lift = ease(1640, duration);
    const x = current.x + (current.raisedX - current.x) * lift ** 2;
    const y = current.y - (current.y - 154) * lift;
    pose(x + (141 - current.x) * (1 - reach) ** 2,
         y - 70 - (current.y - 139) * (1 - reach), 10 * (1 - close));
    current.item.setAttribute('transform', `translate(${x} ${y})`);
    current.shadow.setAttribute('cx', x);
    current.shadow.setAttribute('opacity', .95 - .61 * lift);
    next.tracker.setAttribute('opacity', returning ? 1 : 1 - ease(460, 940));
  }

  function tick(now) {
    const delta = Math.max(0, now - last);
    last = Math.max(now, last);
    if (returning) {
      time = Math.max(0, time - delta * 2.4);
      draw();
      if (time === 0) {
        current = next;
        returning = false;
      }
    } else {
      time = Math.min(duration, time + delta);
      draw();
    }
    if (returning || time < duration) frame = requestAnimationFrame(tick);
  }

  function pick(target, delay = 0) {
    cancelAnimationFrame(frame);
    next.tracker.setAttribute('opacity', 0);
    next = target;
    find('.vla-object').textContent = target.name;
    replay.setAttribute('aria-label', `Replay the illustration. Pick up the ${target.name}.`);
    replay.disabled = reduced.matches;
    scene.classList.toggle('pick-ball', target === ball);
    if (reduced.matches) {
      time = 0;
      draw();
      current = next;
      returning = false;
      time = duration;
      draw();
      return;
    }
    returning = time > 0;
    if (!returning) current = next;
    last = performance.now() + delay;
    tick(last);
  }

  const svg = find('.vla-scene');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Vision-language-action illustration. Select the cube or ball to change the instruction.');
  for (const target of [cube, ball]) {
    target.tracker = target.item.querySelector('.tracker');
    target.item.setAttribute('tabindex', '0');
    target.item.setAttribute('role', 'button');
    target.item.setAttribute('aria-label', `Pick up the ${target.name}`);
    target.item.addEventListener('click', () => pick(target));
    target.item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) pick(target);
      }
    });
  }
  replay.addEventListener('click', () => pick(next));
  reduced.addEventListener('change', () => pick(next));
  pick(cube, 380);
}

const scene = document.querySelector('.vla');
if (scene) setupVla(scene);
