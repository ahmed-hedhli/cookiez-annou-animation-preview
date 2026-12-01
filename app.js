const story = document.querySelector('.hero-story');
const hero = document.querySelector('.hero');
const video = document.getElementById('cookie-video');
const title = document.getElementById('hero-title');
const titleLines = [...title.querySelectorAll('.title-line')];
const tagline = document.querySelector('.hero-tagline');
const taglineLines = [...document.querySelectorAll('.hero-tagline span')];
const menu = document.getElementById('site-menu');
const menuButton = document.getElementById('menu-button');

const frameRate = 60;
let endScroll = 1;
let frameRequest = 0;
let finalShift = 150;

const clamp01 = value => Math.min(1, Math.max(0, value));
const smoothstep = value => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function updateCopy(progress) {
  title.style.opacity = '1';
  title.style.transform = 'none';
  titleLines.forEach((line, index) => {
    const reveal = index === 0 ? 1 : smoothstep((progress - (0.06 + index * 0.11)) / 0.10);
    line.style.opacity = String(reveal);
    line.style.transform = `translate3d(0, ${(12 * (1 - reveal)).toFixed(2)}px, 0)`;
  });
  tagline.style.transform = `translate3d(0, ${finalShift.toFixed(2)}px, 0)`;
  taglineLines.forEach((line, index) => {
    const reveal = smoothstep((progress - (0.49 + index * 0.10)) / 0.10);
    line.style.opacity = String(reveal);
    line.style.transform = `translate3d(0, ${(12 * (1 - reveal)).toFixed(2)}px, 0)`;
  });
}

function measure() {
  const stickyTop = Number.parseFloat(getComputedStyle(hero).top);
  const storyBottom = window.scrollY + story.getBoundingClientRect().bottom;
  endScroll = Math.max(1, storyBottom - hero.offsetHeight - stickyTop);
  finalShift = title.offsetTop + title.offsetHeight + (window.innerWidth < 700 ? 8 : 12) - tagline.offsetTop;
  queueFrame();
}

function seekFromScroll() {
  frameRequest = 0;
  const progress = clamp01(window.scrollY / endScroll);
  updateCopy(progress);
  if (!Number.isFinite(video.duration) || video.seeking) return;

  const lastFrame = Math.max(0, Math.round(video.duration * frameRate) - 1);
  const frame = Math.round(clamp01(progress / 0.82) * lastFrame);

  // Seek inside the target frame, including when scrolling back from the end.
  const time = frame === 0 ? 0 : (frame + 0.5) / frameRate;
  if (Math.abs(video.currentTime - time) >= 0.5 / frameRate) {
    video.currentTime = time;
  }
}

function queueFrame() {
  if (!frameRequest) frameRequest = requestAnimationFrame(seekFromScroll);
}

window.addEventListener('scroll', queueFrame, { passive: true });
window.addEventListener('resize', measure);
video.addEventListener('loadedmetadata', queueFrame);
video.addEventListener('seeked', queueFrame);
video.addEventListener('error', () => story.classList.add('is-unavailable'));

async function loadClip() {
  try {
    const response = await fetch(video.dataset.src);
    if (!response.ok) throw new Error('Cookie clip unavailable');
    // Buffer the short clip once so frame seeking works on basic static servers.
    video.src = URL.createObjectURL(await response.blob());
  } catch {
    story.classList.add('is-unavailable');
  }
}

const resizeObserver = new ResizeObserver(measure);
resizeObserver.observe(story);
resizeObserver.observe(hero);
measure();
document.fonts.ready.then(measure);
loadClip();

menuButton.addEventListener('click', () => {
  menu.hidden = !menu.hidden;
  menuButton.setAttribute('aria-expanded', String(!menu.hidden));
});
menu.addEventListener('click', event => {
  if (event.target.closest('a')) {
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.focus();
  }
});
