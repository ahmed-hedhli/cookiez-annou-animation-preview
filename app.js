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
const storySteps = 3;
const stepDuration = 2500;
let endScroll = 1;
let frameRequest = 0;
let finalShift = 150;
let scrollTween = 0;
let gestureLockUntil = 0;
let settledStep = 0;
let stepsInitialized = false;
let touchStartY = null;
let touchHandled = false;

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
  if (!stepsInitialized) {
    settledStep = Math.round(clamp01(window.scrollY / endScroll) * storySteps);
    stepsInitialized = true;
  }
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

function animateToStep(step) {
  const from = window.scrollY;
  const to = endScroll * step / storySteps;
  const startedAt = performance.now();

  if (scrollTween) cancelAnimationFrame(scrollTween);
  const tick = now => {
    const progress = smoothstep((now - startedAt) / stepDuration);
    window.scrollTo(0, from + (to - from) * progress);
    if (progress < 1) {
      scrollTween = requestAnimationFrame(tick);
    } else {
      scrollTween = 0;
      settledStep = step;
      window.scrollTo(0, to);
    }
  };
  scrollTween = requestAnimationFrame(tick);
}

function advanceStory(direction, distance = 0) {
  if (story.classList.contains('is-unavailable')) return false;
  const position = window.scrollY;
  const nearStory = position <= endScroll + 2;

  // Consume momentum from the same gesture, including at the final step.
  if (nearStory && (scrollTween || performance.now() < gestureLockUntil)) return true;

  const enteringFromBelow = direction < 0 && position > endScroll && position + distance <= endScroll;
  const inStory = direction > 0
    ? position < endScroll - 2
    : (position > 2 && (nearStory || enteringFromBelow));
  if (!inStory) return false;

  const currentStep = Math.round(clamp01(position / endScroll) * storySteps);
  const nextStep = Math.min(storySteps, Math.max(0, currentStep + direction));
  if (nextStep === currentStep) return false;

  gestureLockUntil = performance.now() + stepDuration + 320;
  animateToStep(nextStep);
  return true;
}

function handleScroll() {
  if (!story.classList.contains('is-unavailable') && !scrollTween) {
    const focusedLink = document.activeElement instanceof Element
      && document.activeElement.matches('a[href^="#"]');
    if (!focusedLink) {
      const target = endScroll * settledStep / storySteps;
      const difference = window.scrollY - target;
      if (Math.abs(difference) > 6) {
        if (performance.now() < gestureLockUntil) {
          window.scrollTo(0, target);
        } else if ((difference > 0 && settledStep < storySteps)
          || (difference < 0 && settledStep > 0 && window.scrollY < endScroll - 2)) {
          window.scrollTo(0, target);
          advanceStory(Math.sign(difference));
        }
      }
    }
  }
  queueFrame();
}

window.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY) return;
  const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
  const distance = event.deltaY * scale;
  if (advanceStory(Math.sign(distance), distance)) event.preventDefault();
}, { passive: false });

window.addEventListener('touchstart', event => {
  if (event.touches.length !== 1) return;
  touchStartY = event.touches[0].clientY;
  touchHandled = false;
}, { passive: true });

window.addEventListener('touchmove', event => {
  if (touchStartY === null || event.touches.length !== 1) return;
  if (touchHandled) {
    event.preventDefault();
    return;
  }
  const distance = touchStartY - event.touches[0].clientY;
  if (Math.abs(distance) < 16) return;
  if (advanceStory(Math.sign(distance), distance)) {
    touchHandled = true;
    event.preventDefault();
  }
}, { passive: false });

window.addEventListener('touchend', () => { touchStartY = null; touchHandled = false; });
window.addEventListener('touchcancel', () => { touchStartY = null; touchHandled = false; });

window.addEventListener('keydown', event => {
  if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select, [contenteditable]')) return;
  if (event.key === 'Home' || event.key === 'End') {
    if (scrollTween) cancelAnimationFrame(scrollTween);
    scrollTween = 0;
    gestureLockUntil = 0;
    settledStep = event.key === 'Home' ? 0 : storySteps;
    return;
  }
  const direction = ['PageDown', 'ArrowDown', ' '].includes(event.key) ? 1
    : ['PageUp', 'ArrowUp'].includes(event.key) ? -1 : 0;
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.repeat) {
    if (window.scrollY <= endScroll + 2) event.preventDefault();
    return;
  }
  if (direction && advanceStory(direction, direction * window.innerHeight)) event.preventDefault();
});

document.addEventListener('click', event => {
  const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
  if (!link) return;
  if (scrollTween) cancelAnimationFrame(scrollTween);
  scrollTween = 0;
  gestureLockUntil = 0;
  settledStep = link.getAttribute('href') === '#cookies' ? storySteps : 0;
});

window.addEventListener('scroll', handleScroll, { passive: true });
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
