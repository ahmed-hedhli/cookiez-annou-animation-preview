const story = document.querySelector('.hero-story');
const hero = document.querySelector('.hero');
const video = document.getElementById('cookie-video');
const reverseVideo = document.getElementById('cookie-reverse');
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
let activeVideo = video;
let transitionId = 0;
let transitionPending = false;
let reversePrefetchStarted = false;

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

function renderFromScroll() {
  frameRequest = 0;
  updateCopy(clamp01(window.scrollY / endScroll));
}

function queueFrame() {
  if (!frameRequest) frameRequest = requestAnimationFrame(renderFromScroll);
}

function chapterTime(step, lastFrame) {
  return lastFrame * clamp01((step / storySteps) / 0.82);
}

function waitForMedia(media, eventName) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout);
      media.removeEventListener(eventName, onReady);
      media.removeEventListener('error', onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error(`${media.id} could not load`)); };
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(`${media.id} timed out waiting for ${eventName}`));
    }, 12000);
    media.addEventListener(eventName, onReady);
    media.addEventListener('error', onError);
  });
}

async function positionClip(media, time) {
  if (media.readyState < 1) await waitForMedia(media, 'loadedmetadata');
  if (Math.abs(media.currentTime - time) > 1 / 120) {
    const seeked = waitForMedia(media, 'seeked');
    media.currentTime = time;
    await seeked;
  }
  if (media.readyState < 2) await waitForMedia(media, 'loadeddata');
}

function showClip(media) {
  if (activeVideo === media) return;
  activeVideo.classList.remove('is-active');
  media.classList.add('is-active');
  activeVideo = media;
}

function animateToStep(step, media, stopTime, token) {
  const from = window.scrollY;
  const to = endScroll * step / storySteps;
  const startedAt = performance.now();

  if (scrollTween) cancelAnimationFrame(scrollTween);
  const tick = now => {
    if (token !== transitionId) return;
    const progress = smoothstep((now - startedAt) / stepDuration);
    window.scrollTo(0, from + (to - from) * progress);
    if (media && !media.paused && media.currentTime >= stopTime - 1 / frameRate) media.pause();
    if (progress < 1) {
      scrollTween = requestAnimationFrame(tick);
    } else {
      scrollTween = 0;
      settledStep = step;
      window.scrollTo(0, to);
      if (media) {
        media.pause();
        if (Math.abs(media.currentTime - stopTime) > 1 / 120) media.currentTime = stopTime;
      } else if (video.readyState >= 1) {
        video.currentTime = chapterTime(step, video.duration - 1 / frameRate);
        showClip(video);
      }
    }
  };
  scrollTween = requestAnimationFrame(tick);
}

async function playStep(fromStep, toStep) {
  const token = ++transitionId;
  transitionPending = true;
  gestureLockUntil = Infinity;
  const forward = toStep > fromStep;
  const media = forward ? video : reverseVideo;
  activeVideo.pause();

  try {
    if (video.readyState < 1) await waitForMedia(video, 'loadedmetadata');
    if (media.readyState < 1) await waitForMedia(media, 'loadedmetadata');
    const lastFrame = Math.min(video.duration, media.duration) - 1 / frameRate;
    const startTime = forward ? chapterTime(fromStep, lastFrame) : lastFrame - chapterTime(fromStep, lastFrame);
    const stopTime = forward ? chapterTime(toStep, lastFrame) : lastFrame - chapterTime(toStep, lastFrame);
    await positionClip(media, startTime);
    if (token !== transitionId) return;

    showClip(media);
    media.playbackRate = Math.max(0.65, Math.abs(stopTime - startTime) / (stepDuration / 1000));
    await media.play();
    if (token !== transitionId) { media.pause(); return; }

    if (forward && !reversePrefetchStarted) {
      reversePrefetchStarted = true;
      reverseVideo.preload = 'auto';
      reverseVideo.load();
    }
    transitionPending = false;
    gestureLockUntil = performance.now() + stepDuration + 320;
    animateToStep(toStep, media, stopTime, token);
  } catch (error) {
    if (token !== transitionId) return;
    console.warn('Cookie clip playback was unavailable:', error);
    transitionPending = false;
    gestureLockUntil = performance.now() + stepDuration + 320;
    animateToStep(toStep, null, 0, token);
  }
}

function cancelStep(step) {
  transitionId += 1;
  transitionPending = false;
  if (scrollTween) cancelAnimationFrame(scrollTween);
  scrollTween = 0;
  gestureLockUntil = 0;
  settledStep = step;
  video.pause();
  reverseVideo.pause();
  showClip(video);
  if (video.readyState >= 1) video.currentTime = chapterTime(step, video.duration - 1 / frameRate);
  queueFrame();
}

function advanceStory(direction, distance = 0) {
  if (story.classList.contains('is-unavailable')) return false;
  const position = window.scrollY;
  const nearStory = position <= endScroll + 2;

  // Consume momentum from the same gesture, including at the final step.
  if (nearStory && (transitionPending || scrollTween || performance.now() < gestureLockUntil)) return true;

  const enteringFromBelow = direction < 0 && position > endScroll && position + distance <= endScroll;
  const inStory = direction > 0
    ? position < endScroll - 2
    : (position > 2 && (nearStory || enteringFromBelow));
  if (!inStory) return false;

  const currentStep = Math.round(clamp01(position / endScroll) * storySteps);
  const nextStep = Math.min(storySteps, Math.max(0, currentStep + direction));
  if (nextStep === currentStep) return false;

  playStep(currentStep, nextStep);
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
    cancelStep(event.key === 'Home' ? 0 : storySteps);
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
  cancelStep(link.getAttribute('href') === '#cookies' ? storySteps : 0);
});

window.addEventListener('scroll', handleScroll, { passive: true });
window.addEventListener('resize', measure);
video.addEventListener('loadedmetadata', () => {
  if (settledStep) video.currentTime = chapterTime(settledStep, video.duration - 1 / frameRate);
  queueFrame();
});
video.addEventListener('error', () => story.classList.add('is-unavailable'));

const resizeObserver = new ResizeObserver(measure);
resizeObserver.observe(story);
resizeObserver.observe(hero);
measure();
document.fonts.ready.then(measure);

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
