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
