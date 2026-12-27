(() => {
  "use strict";

  const track = document.getElementById("horizontal-track");
  const panels = Array.from(document.querySelectorAll(".panel"));
  const navPills = Array.from(document.querySelectorAll(".nav-pill"));
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const progressFill = document.getElementById("progress-fill");
  const bgMusic = document.getElementById("bg-music");
  const collageMusic = document.getElementById("collage-music");
  const wishesLayer = document.getElementById("wishes-layer");
  const page2PaperSheet = document.getElementById("page2-paper-sheet");
  const paperCreaseOverlay = document.getElementById("paper-crease-overlay");
  const paperBallShadow = document.getElementById("paper-ball-shadow");
  const paperDisplaceMap = document.getElementById("paper-displace-map");
  const page2CardTrigger = document.getElementById("page2-card-trigger");
  const page2TapBtn = document.getElementById("page2-tap-btn");

  const diaryLockBox = document.getElementById("diary-lock-box");
  const diaryLockForm = document.getElementById("diary-lock-form");
  const diaryPasswordInput = document.getElementById("diary-password");
  const togglePassBtn = document.getElementById("toggle-pass-btn");
  const diaryFeedback = document.getElementById("diary-feedback");
  const diaryUnlockedState = document.getElementById("diary-unlocked-state");

  const DIARY_PASSCODE = "ERIDANUS";
  let isDiaryUnlocked = false;
  let isCrumpling = false;
  let isRecordingVlog = false;
  let activeIndex = 0;

  /* ========================================================================
     0. Dual-Track Website Soundtrack
        - Theme track plays on Slides 1-3 and 7-8
        - Slides 4-6 play YouTube clip (15s to 1m09s) and pause theme track
     ======================================================================== */
  const COLLAGE_START_SEC = 15;
  const COLLAGE_END_SEC = 69;
  let musicFadeId = null;
  let currentAudioMode = "none";
  let audioUnlockedByUser = false;

  function fadeAudioVolume(audioEl, targetVol, durationMs = 900) {
    if (!audioEl) return;
    if (musicFadeId) {
      cancelAnimationFrame(musicFadeId);
      musicFadeId = null;
    }
    const startVol = audioEl.volume;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / durationMs);
      audioEl.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * t));
      if (t < 1) {
        musicFadeId = requestAnimationFrame(step);
      } else {
        musicFadeId = null;
      }
    }

    musicFadeId = requestAnimationFrame(step);
  }

  function playCollageSegment() {
    if (!collageMusic) return;
    if (bgMusic && !bgMusic.paused) {
      bgMusic.pause();
    }

    const startFrom15 = () => {
      try {
        if (collageMusic.currentTime < COLLAGE_START_SEC || collageMusic.currentTime >= COLLAGE_END_SEC) {
          collageMusic.currentTime = COLLAGE_START_SEC;
        }
      } catch {
        // Ignore seek errors before metadata loads
      }
      collageMusic.volume = 0;
      const p = collageMusic.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          audioUnlockedByUser = true;
          fadeAudioVolume(collageMusic, 0.62, 850);
        }).catch(() => {});
      }
    };

    if (collageMusic.readyState >= 1) {
      startFrom15();
    } else {
      collageMusic.addEventListener("loadedmetadata", startFrom15, { once: true });
      collageMusic.load();
    }
  }

  function playThemeTrack() {
    if (!bgMusic) return;
    if (collageMusic && !collageMusic.paused) {
      collageMusic.pause();
      try {
        collageMusic.currentTime = COLLAGE_START_SEC;
      } catch {
        // Ignore seek reset errors
      }
    }
    if (!bgMusic.paused) return;

    bgMusic.volume = 0;
    const p = bgMusic.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        audioUnlockedByUser = true;
        fadeAudioVolume(bgMusic, 0.58, 1100);
      }).catch(() => {});
    }
  }

  if (collageMusic) {
    collageMusic.addEventListener("timeupdate", () => {
      if (activeIndex >= 3 && activeIndex <= 6) {
        if (collageMusic.currentTime >= COLLAGE_END_SEC) {
          collageMusic.currentTime = COLLAGE_START_SEC;
        }
      }
    });
  }

  function syncAudioToSlide(slideIndex) {
    if (isRecordingVlog) return;
    const desiredMode = slideIndex >= 3 && slideIndex <= 6 ? "collage" : "theme";
    if (desiredMode === currentAudioMode) {
      if (desiredMode === "theme" && bgMusic && bgMusic.paused && audioUnlockedByUser) {
        playThemeTrack();
      } else if (desiredMode === "collage" && collageMusic && collageMusic.paused && audioUnlockedByUser) {
        playCollageSegment();
      }
      return;
    }

    currentAudioMode = desiredMode;
    if (desiredMode === "collage") {
      playCollageSegment();
    } else {
      playThemeTrack();
    }
  }

  function startMusic() {
    syncAudioToSlide(activeIndex);
  }

  startMusic();

  const armFirstInteraction = () => {
    audioUnlockedByUser = true;
    syncAudioToSlide(activeIndex);
    const activeEl = currentAudioMode === "collage" ? collageMusic : bgMusic;
    if (activeEl && !activeEl.paused) {
      window.removeEventListener("pointerdown", armFirstInteraction);
      window.removeEventListener("keydown", armFirstInteraction);
    }
  };
  window.addEventListener("pointerdown", armFirstInteraction, { passive: true });
  window.addEventListener("keydown", armFirstInteraction, { passive: true });

  /* ========================================================================
     1. Seamless Animated Background Canvas (given gingham + blue bows image)
     ======================================================================== */
  const canvas = document.getElementById("bg-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const bgFallback = document.querySelector(".bg-fallback");

  const bgImage = new Image();
  bgImage.src = "assets/bg-ribbons.jpg";

  let seamlessPattern = null;
  let patternW = 720;
  let patternH = 1280;

  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;

  // Soft floating highlight motes above the moving gingham canvas
  const motes = Array.from({ length: 18 }, (_, i) => ({
    xFrac: (i * 0.137) % 1,
    yFrac: (i * 0.293) % 1,
    r: 2 + (i % 3) * 1.4,
    speed: 0.012 + (i % 4) * 0.004,
    phase: i * 1.3,
  }));

  function createMirroredPattern(img, tileW) {
    const tileH = Math.max(1, Math.round(tileW * (img.naturalHeight / img.naturalWidth)));

    const offscreen = document.createElement("canvas");
    offscreen.width = tileW * 2;
    offscreen.height = tileH * 2;
    const octx = offscreen.getContext("2d");

    // 2x2 mirrored tile eliminates all edge seams horizontally & vertically
    octx.drawImage(img, 0, 0, tileW, tileH);

    octx.save();
    octx.translate(tileW * 2, 0);
    octx.scale(-1, 1);
    octx.drawImage(img, 0, 0, tileW, tileH);
    octx.restore();

    octx.save();
    octx.translate(0, tileH * 2);
    octx.scale(1, -1);
    octx.drawImage(img, 0, 0, tileW, tileH);
    octx.restore();

    octx.save();
    octx.translate(tileW * 2, tileH * 2);
    octx.scale(-1, -1);
    octx.drawImage(img, 0, 0, tileW, tileH);
    octx.restore();

    return {
      pattern: ctx.createPattern(offscreen, "repeat"),
      width: offscreen.width,
      height: offscreen.height,
    };
  }

  let lastCanvasW = 0;
  let lastCanvasH = 0;

  function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (isRecordingVlog && Math.abs(vw - lastCanvasW) < 4) {
      return;
    }
    lastCanvasW = vw;
    lastCanvasH = vh;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  bgImage.addEventListener("load", () => {
    const built = createMirroredPattern(bgImage, 360);
    seamlessPattern = built.pattern;
    patternW = built.width;
    patternH = built.height;
    if (bgFallback) {
      bgFallback.style.opacity = "0";
    }
  });

  window.addEventListener("pointermove", (e) => {
    const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
    pointerTargetX = nx * 24;
    pointerTargetY = ny * 16;
  });

  let lastTime = performance.now();
  let lastBgDraw = 0;
  let elapsed = 0;

  function renderBackground(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    elapsed += dt;

    // While recording video on mobile/desktop, throttle background redraws so video stays lag-free
    if (isRecordingVlog && now - lastBgDraw < 140) {
      requestAnimationFrame(renderBackground);
      return;
    }
    lastBgDraw = now;

    // Smooth pointer easing
    pointerX += (pointerTargetX - pointerX) * 0.06;
    pointerY += (pointerTargetY - pointerY) * 0.06;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (seamlessPattern) {
      // Continuous horizontal glide + gentle breeze sway + horizontal scroll parallax
      const parallaxX = -(track.scrollLeft * 0.28);
      const driftX = elapsed * 26;
      const driftY = elapsed * 9 + Math.sin(elapsed * 0.55) * 22;

      const offsetX = (((driftX + parallaxX - pointerX) % patternW) + patternW) % patternW - patternW;
      const offsetY = (((driftY - pointerY) % patternH) + patternH) % patternH - patternH;

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.fillStyle = seamlessPattern;
      ctx.fillRect(-offsetX, -offsetY, vw, vh);
      ctx.restore();

      // Gentle warm cream shimmer motes floating horizontally
      ctx.save();
      for (const mote of motes) {
        const mx = ((mote.xFrac + elapsed * mote.speed) % 1.1) * vw - vw * 0.05;
        const my =
          mote.yFrac * vh + Math.sin(elapsed * 1.1 + mote.phase) * 18;
        const alpha = 0.25 + 0.2 * Math.sin(elapsed * 1.8 + mote.phase);

        ctx.beginPath();
        ctx.arc(mx, my, mote.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 253, 240, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
      ctx.restore();
    }

    requestAnimationFrame(renderBackground);
  }

  requestAnimationFrame(renderBackground);

  /* ========================================================================
     2. Diary Key Lock & Horizontal Navigation
     ======================================================================== */
  function promptLockedDiary(message) {
    if (diaryFeedback) {
      diaryFeedback.classList.remove("is-success");
      diaryFeedback.textContent = message;
    }
    if (diaryLockBox) {
      diaryLockBox.classList.remove("is-shaking");
      void diaryLockBox.offsetWidth;
      diaryLockBox.classList.add("is-shaking");
    }
    if (diaryPasswordInput) {
      diaryPasswordInput.focus();
    }
  }

  function unlockDiary() {
    if (isDiaryUnlocked) return;
    isDiaryUnlocked = true;
    startMusic();

    if (diaryFeedback) {
      diaryFeedback.classList.add("is-success");
      diaryFeedback.textContent = "Unlocked ♥";
    }
    if (diaryLockBox) {
      diaryLockBox.classList.add("is-unlocking", "is-unlocked");
    }

    const rect = diaryLockBox ? diaryLockBox.getBoundingClientRect() : null;
    if (rect) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + 36;
      for (let i = 0; i < 6; i += 1) {
        setTimeout(() => {
          spawnRibbonBow(
            cx + (Math.random() - 0.5) * 140,
            cy + (Math.random() - 0.5) * 30
          );
        }, i * 70);
      }
    }

    setTimeout(() => {
      document.body.classList.remove("is-diary-locked");
      if (diaryLockForm) diaryLockForm.hidden = true;
      if (diaryUnlockedState) diaryUnlockedState.hidden = false;
      goToPanel(1, 1050);
    }, 780);
  }

  if (togglePassBtn && diaryPasswordInput) {
    togglePassBtn.addEventListener("click", () => {
      const isHidden = diaryPasswordInput.type === "password";
      diaryPasswordInput.type = isHidden ? "text" : "password";
      togglePassBtn.textContent = isHidden ? "Hide" : "Show";
      diaryPasswordInput.focus();
    });
  }

  if (diaryLockForm && diaryPasswordInput) {
    diaryLockForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const entered = diaryPasswordInput.value.trim();
      if (entered.toUpperCase() === DIARY_PASSCODE) {
        unlockDiary();
      } else {
        diaryPasswordInput.select();
        promptLockedDiary("TRY AGAIN, GENIUS!!");
      }
    });
  }

  let scrollAnimId = null;

  function cancelScrollAnim() {
    if (scrollAnimId) {
      cancelAnimationFrame(scrollAnimId);
      scrollAnimId = null;
      track.style.scrollSnapType = "";
      track.style.scrollBehavior = "";
    }
  }

  function smoothScrollTo(targetLeft, durationMs = 820) {
    cancelScrollAnim();

    const startLeft = track.scrollLeft;
    const distance = targetLeft - startLeft;
    if (Math.abs(distance) < 1) return;

    const prevSnap = track.style.scrollSnapType;
    const prevBehavior = track.style.scrollBehavior;
    track.style.scrollSnapType = "none";
    track.style.scrollBehavior = "auto";

    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / durationMs);
      // Smooth cubic ease-in-out
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      track.scrollLeft = startLeft + distance * eased;

      if (t < 1) {
        scrollAnimId = requestAnimationFrame(step);
      } else {
        scrollAnimId = null;
        track.style.scrollSnapType = prevSnap;
        track.style.scrollBehavior = prevBehavior;
      }
    }

    scrollAnimId = requestAnimationFrame(step);
  }

  function goToPanel(index, durationMs = 820) {
    if (isCrumpling) return;

    const clamped = Math.max(0, Math.min(panels.length - 1, index));
    if (!isDiaryUnlocked && clamped > 0) {
      promptLockedDiary("Enter the password first to peek inside.");
      return;
    }

    if (activeIndex === 1 && clamped === 2) {
      triggerCrumpleTransition();
      return;
    }

    const target = panels[clamped];
    if (!target) return;

    const targetLeft = Math.max(
      0,
      target.offsetLeft - (window.innerWidth - target.offsetWidth) / 2
    );

    smoothScrollTo(targetLeft, durationMs);
  }

  /* ========================================================================
     2B. Smooth 60fps 3D Crumpled Paper Transition (Page 2 -> Page 3)
     ======================================================================== */
  function buildVoronoiCreaseTexture() {
    if (!paperCreaseOverlay) return;

    const size = 220;
    const tex = document.createElement("canvas");
    tex.width = size;
    tex.height = size;
    const tctx = tex.getContext("2d");
    const img = tctx.createImageData(size, size);
    const data = img.data;

    // 26 deterministic facet seeds across the sheet
    const seeds = Array.from({ length: 26 }, (_, i) => {
      const a = Math.sin(i * 12.9898) * 43758.5453;
      const b = Math.sin(i * 78.233 + 1.7) * 24634.6345;
      return {
        x: (a - Math.floor(a)) * size,
        y: (b - Math.floor(b)) * size,
        tilt: ((i % 5) - 2) * 0.14,
      };
    });

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let d1 = 1e9;
        let d2 = 1e9;
        let s1 = seeds[0];
        let s2 = seeds[1];

        for (let k = 0; k < seeds.length; k += 1) {
          const s = seeds[k];
          const dx = x - s.x;
          const dy = y - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            s2 = s1;
            d1 = dist;
            s1 = s;
          } else if (dist < d2) {
            d2 = dist;
            s2 = s;
          }
        }

        // Sharp ridge crease along Voronoi facet boundaries
        const ridgeDist = d2 - d1;
        const dirX = x - s1.x;
        const dirY = y - s1.y;
        const dirLen = Math.hypot(dirX, dirY) || 1;
        const facetLight = (-0.58 * (dirX / dirLen) - 0.65 * (dirY / dirLen)) * 0.18 + s1.tilt;

        // Crease valley shadow + crisp fold highlight
        const valley = ridgeDist < 7 ? (1 - ridgeDist / 7) * 0.34 : 0;
        const highlight = ridgeDist >= 7 && ridgeDist < 12 ? (1 - (ridgeDist - 7) / 5) * 0.12 : 0;

        let shade = 242 + facetLight * 130 - valley * 145 + highlight * 40;
        shade = Math.max(105, Math.min(255, Math.round(shade)));

        const idx = (y * size + x) * 4;
        data[idx] = shade;
        data[idx + 1] = Math.max(95, shade - 4);
        data[idx + 2] = Math.max(90, shade - 10);
        data[idx + 3] = 255;
      }
    }

    tctx.putImageData(img, 0, 0);
    paperCreaseOverlay.style.backgroundImage = `url("${tex.toDataURL("image/png")}")`;
  }

  buildVoronoiCreaseTexture();

  function playPaperCrumpleSound() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const actx = new AudioCtx();
      const duration = 0.72;
      const sampleCount = Math.floor(actx.sampleRate * duration);
      const buffer = actx.createBuffer(1, sampleCount, actx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = (Math.random() * 2 - 1) * 0.65;
      }

      const source = actx.createBufferSource();
      source.buffer = buffer;

      const bandpass = actx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.setValueAtTime(1750, actx.currentTime);
      bandpass.frequency.linearRampToValueAtTime(2800, actx.currentTime + 0.36);
      bandpass.frequency.linearRampToValueAtTime(1400, actx.currentTime + duration);
      bandpass.Q.value = 1.25;

      const gain = actx.createGain();
      const now = actx.currentTime;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.07);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.22);
      gain.gain.linearRampToValueAtTime(0.105, now + 0.38);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.54);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      source.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(actx.destination);
      source.start(now);
      source.stop(now + duration);
      source.onended = () => {
        actx.close().catch(() => {});
      };
    } catch {
      // Ignore if audio context is unavailable
    }
  }

  function triggerCrumpleTransition() {
    if (isCrumpling || !page2PaperSheet || !panels[2]) return;
    isCrumpling = true;
    cancelScrollAnim();

    document.body.classList.add("is-crumpling");
    page2PaperSheet.style.filter = "url(#paper-crumple-filter)";
    playPaperCrumpleSound();

    const DURATION = 740;
    const startTime = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / DURATION);

      // Smooth multi-stage curves: fold & crinkle -> squeeze to tight ball -> disappear
      const crinkleAmt = 1 - Math.pow(1 - Math.min(1, t / 0.65), 2.4);
      const squeezeT = Math.max(0, Math.min(1, (t - 0.08) / 0.72));
      const squeeze = squeezeT < 0.5 ? 4 * squeezeT * squeezeT * squeezeT : 1 - Math.pow(-2 * squeezeT + 2, 3) / 2;
      const vanishT = Math.max(0, (t - 0.8) / 0.2);

      const scale = (1 - 0.84 * squeeze) * (1 - 0.82 * vanishT * vanishT);
      const opacity = t > 0.84 ? Math.max(0, 1 - (t - 0.84) / 0.16) : 1;

      const rotX = 18 * Math.sin(t * Math.PI * 0.9) + 12 * squeeze;
      const rotY = -20 * Math.sin(t * Math.PI * 1.1) + 18 * squeeze;
      const rotZ = -22 * squeeze - 26 * vanishT * vanishT;

      if (paperDisplaceMap) {
        paperDisplaceMap.setAttribute("scale", String(Math.round(crinkleAmt * 46)));
      }

      if (paperCreaseOverlay) {
        paperCreaseOverlay.style.opacity = String(Math.min(0.95, crinkleAmt * 1.05).toFixed(3));
      }

      if (page2CardTrigger) {
        const radius = 16 + squeeze * 180;
        page2CardTrigger.style.borderRadius = `${Math.round(radius)}px`;
        page2CardTrigger.style.boxShadow = `inset 0 0 ${Math.round(28 * crinkleAmt)}px rgba(42, 58, 78, ${(0.34 * crinkleAmt).toFixed(2)}), 0 18px 34px rgba(42, 58, 78, 0.24)`;
      }

      if (paperBallShadow) {
        const shOp = Math.sin(Math.min(1, t / 0.88) * Math.PI) * 0.85;
        const shScale = Math.max(0.22, 1.15 - squeeze * 0.75 - vanishT * 0.25);
        paperBallShadow.style.opacity = shOp.toFixed(3);
        paperBallShadow.style.transform = `translate(-50%, -48%) scale(${shScale.toFixed(3)})`;
      }

      page2PaperSheet.style.opacity = opacity.toFixed(3);
      page2PaperSheet.style.transform =
        `perspective(920px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        // Reset Page 2 sheet cleanly in the background
        page2PaperSheet.style.filter = "";
        page2PaperSheet.style.transform = "";
        page2PaperSheet.style.opacity = "";
        if (paperDisplaceMap) paperDisplaceMap.setAttribute("scale", "0");
        if (paperCreaseOverlay) paperCreaseOverlay.style.opacity = "0";
        if (page2CardTrigger) {
          page2CardTrigger.style.borderRadius = "";
          page2CardTrigger.style.boxShadow = "";
        }
        if (paperBallShadow) {
          paperBallShadow.style.opacity = "0";
          paperBallShadow.style.transform = "translate(-50%, -50%) scale(0.2)";
        }

        // Reveal Page 3 right after the crumple completes
        const page3 = panels[2];
        page3.classList.add("is-crumple-preparing");

        const targetLeft = Math.max(
          0,
          page3.offsetLeft - (window.innerWidth - page3.offsetWidth) / 2
        );

        const prevSnap = track.style.scrollSnapType;
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollSnapType = "none";
        track.style.scrollBehavior = "auto";
        track.scrollLeft = targetLeft;
        updateProgressAndActive();

        document.body.classList.remove("is-crumpling");

        requestAnimationFrame(() => {
          page3.classList.remove("is-crumple-preparing");
          track.style.scrollSnapType = prevSnap;
          track.style.scrollBehavior = prevBehavior;
          isCrumpling = false;
        });
      }
    }

    requestAnimationFrame(frame);
  }

  if (page2TapBtn) {
    page2TapBtn.addEventListener("click", triggerCrumpleTransition);
  }

  if (page2CardTrigger) {
    page2CardTrigger.addEventListener("click", triggerCrumpleTransition);
  }

  function updateProgressAndActive() {
    if (!isDiaryUnlocked && track.scrollLeft > 0) {
      track.scrollLeft = 0;
    }

    const maxScroll = Math.max(track.scrollWidth - track.clientWidth, 1);
    const ratio = Math.min(1, Math.max(0, track.scrollLeft / maxScroll));

    // Keep minimum ribbon fill visible at Cover
    const fillPercent = 12 + ratio * 88;
    progressFill.style.width = `${fillPercent.toFixed(1)}%`;

    const viewCenter = track.scrollLeft + track.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;

    panels.forEach((panel, idx) => {
      const panelCenter = panel.offsetLeft + panel.offsetWidth / 2;
      const dist = Math.abs(viewCenter - panelCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    activeIndex = closestIdx;

    panels.forEach((panel, idx) => {
      panel.classList.toggle("is-panel-active", idx === activeIndex);
    });

    navPills.forEach((pill, idx) => {
      pill.classList.toggle("is-active", idx === activeIndex);
    });

    prevBtn.disabled = activeIndex === 0;
    nextBtn.disabled = activeIndex === panels.length - 1;
    nextBtn.textContent = activeIndex === 1 ? "Tap" : "Next →";

    syncAudioToSlide(activeIndex);
  }

  track.addEventListener("scroll", updateProgressAndActive, { passive: true });
  window.addEventListener("resize", updateProgressAndActive);
  updateProgressAndActive();

  // Map vertical mouse wheel to horizontal scrolling cleanly
  track.addEventListener(
    "wheel",
    (e) => {
      if (!isDiaryUnlocked || isCrumpling) return;

      // On Page 2 scrolling forward, trigger the crumpled paper transition instead of sliding
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (activeIndex === 1 && delta > 24) {
        e.preventDefault();
        triggerCrumpleTransition();
        return;
      }

      // Allow vertical scrolling inside a taller card if needed
      const scrollableCard = e.target.closest(".stationery-card");
      if (
        scrollableCard &&
        scrollableCard.scrollHeight > scrollableCard.clientHeight + 2
      ) {
        const atTop = scrollableCard.scrollTop <= 0 && e.deltaY < 0;
        const atBottom =
          scrollableCard.scrollTop + scrollableCard.clientHeight >=
            scrollableCard.scrollHeight - 1 && e.deltaY > 0;
        if (!atTop && !atBottom) return;
      }

      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        cancelScrollAnim();
        e.preventDefault();
        track.scrollLeft += e.deltaY * 1.15;
      }
    },
    { passive: false }
  );

  // Click-and-drag horizontal panning (mouse/pen only; let mobile touch scroll natively)
  let isDragging = false;
  let dragStartX = 0;
  let dragScrollStart = 0;

  track.addEventListener("pointerdown", (e) => {
    if (!isDiaryUnlocked || isCrumpling) return;
    if (e.pointerType === "touch") return;
    if (e.button !== 0) return;
    if (e.target.closest("button, a, input, textarea")) return;

    cancelScrollAnim();
    isDragging = true;
    dragStartX = e.clientX;
    dragScrollStart = track.scrollLeft;
    track.classList.add("is-dragging");
  });

  // Mobile swipe left on Page 2 triggers the crumpled paper transition
  let touchStartX = 0;
  let touchStartY = 0;
  track.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  track.addEventListener(
    "touchend",
    (e) => {
      if (!isDiaryUnlocked || isCrumpling || activeIndex !== 1) return;
      if (!e.changedTouches || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (dx < -48 && Math.abs(dx) > Math.abs(dy)) {
        triggerCrumpleTransition();
      }
    },
    { passive: true }
  );

  window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    if (activeIndex === 1 && dx < -45) {
      isDragging = false;
      track.classList.remove("is-dragging");
      triggerCrumpleTransition();
      return;
    }
    track.scrollLeft = dragScrollStart - dx * 1.2;
  });

  window.addEventListener("pointerup", () => {
    if (!isDragging) return;
    isDragging = false;
    track.classList.remove("is-dragging");
  });

  // Keyboard arrow shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea")) return;

    if (e.key === "ArrowRight" || e.key === "PageDown") {
      e.preventDefault();
      goToPanel(activeIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      goToPanel(activeIndex - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      goToPanel(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goToPanel(panels.length - 1);
    }
  });

  // Button & pill navigation
  navPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      goToPanel(Number(pill.dataset.index));
    });
  });

  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      goToPanel(Number(btn.dataset.goto));
    });
  });

  const brandMark = document.querySelector(".brand-mark");
  if (brandMark) {
    brandMark.addEventListener("click", (e) => {
      e.preventDefault();
      goToPanel(0);
    });
  }

  prevBtn.addEventListener("click", () => goToPanel(activeIndex - 1));
  nextBtn.addEventListener("click", () => goToPanel(activeIndex + 1));

  /* ========================================================================
     3. Floating Blue Ribbon Particles
     ======================================================================== */
  function spawnRibbonBow(originX, originY) {
    if (!wishesLayer) return;
    const el = document.createElement("div");
    el.className = "floating-wish";
    el.style.left = `${originX}px`;
    el.style.top = `${originY}px`;
    el.style.setProperty("--dx", `${(Math.random() - 0.35) * 320}px`);
    el.style.setProperty("--dy", `${-160 - Math.random() * 240}px`);
    el.style.setProperty("--rot", `${(Math.random() - 0.5) * 50}deg`);
    el.style.setProperty("--dur", `${(3.2 + Math.random() * 1.8).toFixed(2)}s`);

    el.innerHTML = `
      <svg viewBox="0 0 64 40" width="44" height="28" class="bow-svg">
        <path d="M32 20 C22 8, 8 10, 12 20 C16 28, 26 24, 32 20 Z" />
        <path d="M32 20 C42 8, 56 10, 52 20 C48 28, 38 24, 32 20 Z" />
        <path d="M31 22 C26 28, 22 34, 18 37" />
        <path d="M33 22 C38 28, 42 34, 46 37" />
        <circle cx="32" cy="20" r="3.2" class="bow-knot" />
      </svg>
    `;

    wishesLayer.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  /* ========================================================================
     5. Page 5 — Happy Birthday Crown Photo Booth (with BY RIDDY & Save)
     ======================================================================== */
  const boothViewfinder = document.getElementById("booth-viewfinder");
  const boothVideo = document.getElementById("booth-video");
  const boothUploadImg = document.getElementById("booth-upload-img");
  const boothCapturedCanvas = document.getElementById("booth-captured-canvas");
  const boothCrownOverlay = document.getElementById("booth-crown-overlay");
  const boothFxLayer = document.getElementById("booth-fx-layer");
  const filterChips = Array.from(document.querySelectorAll(".filter-chip"));
  const boothIdleMsg = document.getElementById("booth-idle-msg");
  const boothFlash = document.getElementById("booth-flash");
  const boothStartBtn = document.getElementById("booth-start-btn");
  const boothCaptureBtn = document.getElementById("booth-capture-btn");
  const boothRetakeBtn = document.getElementById("booth-retake-btn");
  const boothSaveBtn = document.getElementById("booth-save-btn");
  const boothUploadBtn = document.getElementById("booth-upload-btn");
  const boothFileInput = document.getElementById("booth-file-input");
  const boothStatus = document.getElementById("booth-status");
  const crownYRange = document.getElementById("crown-y-range");
  const crownScaleRange = document.getElementById("crown-scale-range");

  let boothStream = null;
  let boothSourceMode = "none"; // "camera" | "upload" | "captured"
  let activeBoothFilter = "royal";
  let hasUnsavedPhoto = false;

  function applyBoothFilter(filterName) {
    activeBoothFilter = filterName;
    if (boothViewfinder) {
      boothViewfinder.classList.remove("tone-royal", "tone-ribbon", "tone-golden");
      boothViewfinder.classList.add(`tone-${filterName}`);
    }
    if (boothFxLayer) {
      boothFxLayer.classList.remove("filter-royal", "filter-ribbon", "filter-golden");
      boothFxLayer.classList.add(`filter-${filterName}`);
    }
    filterChips.forEach((c) => {
      c.classList.toggle("is-selected", c.dataset.filter === filterName);
    });
  }

  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      applyBoothFilter(chip.dataset.filter || "royal");
    });
  });
  applyBoothFilter("royal");

  function updateCrownOverlayVars() {
    if (!boothViewfinder || !crownYRange || !crownScaleRange) return;
    boothViewfinder.style.setProperty("--crown-top", `${crownYRange.value}%`);
    boothViewfinder.style.setProperty("--crown-scale", (Number(crownScaleRange.value) / 100).toFixed(2));
  }

  if (crownYRange && crownScaleRange) {
    crownYRange.addEventListener("input", updateCrownOverlayVars);
    crownScaleRange.addEventListener("input", updateCrownOverlayVars);
    updateCrownOverlayVars();
  }

  function renderCrownToCanvas(ctxTarget, viewW, viewH) {
    const svgEl = boothCrownOverlay ? boothCrownOverlay.querySelector("svg") : null;
    if (!svgEl) return Promise.resolve();

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = crownScaleRange ? Number(crownScaleRange.value) / 100 : 1;
        const topPct = crownYRange ? Number(crownYRange.value) / 100 : 0.08;
        const drawW = viewW * 0.46 * scale;
        const drawH = drawW * (120 / 260);
        const drawX = (viewW - drawW) / 2;
        const drawY = viewH * topPct;
        ctxTarget.drawImage(img, drawX, drawY, drawW, drawH);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      img.src = url;
    });
  }

  function drawCoverImage(ctxTarget, media, mediaW, mediaH, targetW, targetH, mirrorX) {
    const mediaRatio = mediaW / mediaH;
    const targetRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = mediaW;
    let sh = mediaH;

    if (mediaRatio > targetRatio) {
      sw = mediaH * targetRatio;
      sx = (mediaW - sw) / 2;
    } else {
      sh = mediaW / targetRatio;
      sy = (mediaH - sh) / 2;
    }

    ctxTarget.save();
    if (mirrorX) {
      ctxTarget.translate(targetW, 0);
      ctxTarget.scale(-1, 1);
    }
    ctxTarget.drawImage(media, sx, sy, sw, sh, 0, 0, targetW, targetH);
    ctxTarget.restore();
  }

  async function startBoothCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (boothStatus) {
        boothStatus.textContent = "Camera unavailable in this browser—use Upload Photo instead.";
      }
      return;
    }

    try {
      if (boothStream) {
        boothStream.getTracks().forEach((tr) => tr.stop());
      }
      if (vlogStream) {
        vlogStream.getTracks().forEach((tr) => tr.stop());
        vlogStream = null;
      }
      boothStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      });

      boothVideo.srcObject = boothStream;
      boothVideo.hidden = false;
      boothUploadImg.hidden = true;
      boothCapturedCanvas.hidden = true;
      if (boothCrownOverlay) boothCrownOverlay.hidden = false;
      if (boothFxLayer) boothFxLayer.hidden = false;
      if (boothIdleMsg) boothIdleMsg.hidden = true;

      boothSourceMode = "camera";
      boothStartBtn.hidden = true;
      boothCaptureBtn.hidden = false;
      boothRetakeBtn.hidden = true;
      boothSaveBtn.hidden = true;
      if (boothStatus) boothStatus.textContent = "Adjust the crown above your head, then click Picture!";
    } catch {
      if (boothStatus) {
        boothStatus.textContent = "Camera access declined—you can still use Upload Photo!";
      }
    }
  }

  function renderFilterFxToCanvas(ctxTarget, viewW, viewH) {
    // 1. Soft atmospheric wash
    if (activeBoothFilter === "golden") {
      const grad = ctxTarget.createRadialGradient(viewW * 0.3, viewH * 0.25, 20, viewW * 0.5, viewH * 0.5, viewW * 0.75);
      grad.addColorStop(0, "rgba(255, 234, 150, 0.25)");
      grad.addColorStop(1, "rgba(255, 240, 190, 0.04)");
      ctxTarget.fillStyle = grad;
      ctxTarget.fillRect(0, 0, viewW, viewH);
    } else if (activeBoothFilter === "ribbon") {
      const grad = ctxTarget.createRadialGradient(viewW * 0.7, viewH * 0.2, 20, viewW * 0.5, viewH * 0.5, viewW * 0.75);
      grad.addColorStop(0, "rgba(168, 200, 232, 0.26)");
      grad.addColorStop(1, "rgba(168, 200, 232, 0)");
      ctxTarget.fillStyle = grad;
      ctxTarget.fillRect(0, 0, viewW, viewH);
    }

    // 2. Subtle cream inner frame
    ctxTarget.strokeStyle =
      activeBoothFilter === "golden"
        ? "rgba(248, 224, 140, 0.55)"
        : activeBoothFilter === "ribbon"
        ? "rgba(168, 200, 232, 0.65)"
        : "rgba(255, 253, 244, 0.38)";
    ctxTarget.lineWidth = 10;
    ctxTarget.strokeRect(5, 5, viewW - 10, viewH - 10);

    // 3. Sparkles
    const sparkles = [
      { x: 0.1, y: 0.16, ch: "✦", size: 32, color: "#fff8c8" },
      { x: 0.88, y: 0.22, ch: "✧", size: 28, color: "#fff8c8" },
      { x: 0.14, y: 0.82, ch: "✦", size: 30, color: "#fff8c8" },
      { x: 0.86, y: 0.84, ch: "♥", size: 26, color: "#dbeafa" },
      { x: 0.07, y: 0.5, ch: "✧", size: 22, color: "#fff8c8" },
    ];
    ctxTarget.save();
    ctxTarget.textAlign = "center";
    ctxTarget.textBaseline = "middle";
    ctxTarget.shadowColor = "rgba(240, 199, 94, 0.85)";
    ctxTarget.shadowBlur = 10;
    sparkles.forEach((sp) => {
      ctxTarget.fillStyle = sp.color;
      ctxTarget.font = `${sp.size}px Georgia, serif`;
      ctxTarget.fillText(sp.ch, viewW * sp.x, viewH * sp.y);
    });
    ctxTarget.restore();

    // 4. Corner bows for Ribbon Glow
    if (activeBoothFilter === "ribbon") {
      const drawCornerBow = (cx, cy, rot) => {
        ctxTarget.save();
        ctxTarget.translate(cx, cy);
        ctxTarget.rotate(rot);
        ctxTarget.fillStyle = "rgba(160, 196, 232, 0.6)";
        ctxTarget.strokeStyle = "#46688e";
        ctxTarget.lineWidth = 2.6;
        ctxTarget.beginPath();
        ctxTarget.moveTo(0, 0);
        ctxTarget.bezierCurveTo(-16, -18, -36, -14, -30, 0);
        ctxTarget.bezierCurveTo(-24, 12, -10, 6, 0, 0);
        ctxTarget.bezierCurveTo(16, -18, 36, -14, 30, 0);
        ctxTarget.bezierCurveTo(24, 12, 10, 6, 0, 0);
        ctxTarget.fill();
        ctxTarget.stroke();
        ctxTarget.beginPath();
        ctxTarget.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctxTarget.fillStyle = "#6e93bc";
        ctxTarget.fill();
        ctxTarget.restore();
      };
      drawCornerBow(56, 38, -0.2);
      drawCornerBow(viewW - 56, 38, 0.2);
    }

    // 5. Date stamp
    ctxTarget.save();
    ctxTarget.fillStyle = "rgba(255, 253, 244, 0.82)";
    ctxTarget.strokeStyle = "rgba(110, 147, 188, 0.45)";
    ctxTarget.lineWidth = 1.5;
    ctxTarget.beginPath();
    ctxTarget.roundRect(viewW - 144, viewH - 42, 124, 26, 13);
    ctxTarget.fill();
    ctxTarget.stroke();
    ctxTarget.fillStyle = "#46688e";
    ctxTarget.font = '600 13px "Playfair Display", Georgia, serif';
    ctxTarget.textAlign = "center";
    ctxTarget.textBaseline = "middle";
    ctxTarget.fillText("04.01.2027", viewW - 82, viewH - 28);
    ctxTarget.restore();
  }

  async function captureBoothPicture() {
    const outW = 960;
    const outH = 960;
    boothCapturedCanvas.width = outW;
    boothCapturedCanvas.height = outH;
    const bctx = boothCapturedCanvas.getContext("2d");

    bctx.save();
    if (activeBoothFilter === "golden") {
      bctx.filter = "sepia(0.18) saturate(1.2) brightness(1.05) contrast(1.04)";
    } else if (activeBoothFilter === "ribbon") {
      bctx.filter = "saturate(1.06) brightness(1.06) hue-rotate(-4deg)";
    } else {
      bctx.filter = "contrast(1.04) saturate(1.08) brightness(1.03)";
    }

    if (boothSourceMode === "camera" && boothVideo && boothVideo.videoWidth > 0) {
      drawCoverImage(bctx, boothVideo, boothVideo.videoWidth, boothVideo.videoHeight, outW, outH, true);
    } else if (boothSourceMode === "upload" && boothUploadImg && boothUploadImg.naturalWidth > 0) {
      drawCoverImage(bctx, boothUploadImg, boothUploadImg.naturalWidth, boothUploadImg.naturalHeight, outW, outH, false);
    } else {
      bctx.restore();
      return;
    }
    bctx.restore();

    renderFilterFxToCanvas(bctx, outW, outH);
    await renderCrownToCanvas(bctx, outW, outH);

    if (boothFlash) {
      boothFlash.classList.remove("is-flashing");
      void boothFlash.offsetWidth;
      boothFlash.classList.add("is-flashing");
    }

    boothVideo.hidden = true;
    boothUploadImg.hidden = true;
    boothCapturedCanvas.hidden = false;
    if (boothCrownOverlay) boothCrownOverlay.hidden = true;
    if (boothFxLayer) boothFxLayer.hidden = true;
    if (boothIdleMsg) boothIdleMsg.hidden = true;

    hasUnsavedPhoto = true;
    boothSourceMode = "captured";
    boothCaptureBtn.hidden = true;
    boothStartBtn.hidden = true;
    boothRetakeBtn.hidden = false;
    boothSaveBtn.hidden = false;
    if (boothStatus) boothStatus.textContent = "Unsaved photo! Click Save Picture or it will be erased.";
  }

  if (boothStartBtn) {
    boothStartBtn.addEventListener("click", startBoothCamera);
  }

  if (boothCaptureBtn) {
    boothCaptureBtn.addEventListener("click", captureBoothPicture);
  }

  if (boothRetakeBtn) {
    boothRetakeBtn.addEventListener("click", () => {
      hasUnsavedPhoto = false;
      if (boothStream) {
        boothVideo.hidden = false;
        boothCapturedCanvas.hidden = true;
        if (boothCrownOverlay) boothCrownOverlay.hidden = false;
        if (boothFxLayer) boothFxLayer.hidden = false;
        boothSourceMode = "camera";
        boothCaptureBtn.hidden = false;
        boothRetakeBtn.hidden = true;
        boothSaveBtn.hidden = true;
        if (boothStatus) boothStatus.textContent = "Ready for another pose!";
      } else if (boothUploadImg && boothUploadImg.getAttribute("src")) {
        boothUploadImg.hidden = false;
        boothCapturedCanvas.hidden = true;
        if (boothCrownOverlay) boothCrownOverlay.hidden = false;
        if (boothFxLayer) boothFxLayer.hidden = false;
        boothSourceMode = "upload";
        boothCaptureBtn.hidden = false;
        boothRetakeBtn.hidden = true;
        boothSaveBtn.hidden = true;
        if (boothStatus) boothStatus.textContent = "Adjust the filter & crown, then click Picture!";
      } else {
        startBoothCamera();
      }
    });
  }

  if (boothUploadBtn && boothFileInput) {
    boothUploadBtn.addEventListener("click", () => {
      boothFileInput.value = "";
      boothFileInput.click();
    });

    boothFileInput.addEventListener("change", () => {
      const file = boothFileInput.files && boothFileInput.files[0];
      if (!file) return;

      if (boothStream) {
        boothStream.getTracks().forEach((tr) => tr.stop());
        boothStream = null;
      }

      const url = URL.createObjectURL(file);
      boothUploadImg.onload = () => {
        URL.revokeObjectURL(url);
      };
      boothUploadImg.src = url;
      boothUploadImg.hidden = false;
      boothVideo.hidden = true;
      boothCapturedCanvas.hidden = true;
      if (boothCrownOverlay) boothCrownOverlay.hidden = false;
      if (boothFxLayer) boothFxLayer.hidden = false;
      if (boothIdleMsg) boothIdleMsg.hidden = true;

      boothSourceMode = "upload";
      boothStartBtn.hidden = false;
      boothCaptureBtn.hidden = false;
      boothRetakeBtn.hidden = true;
      boothSaveBtn.hidden = true;
      if (boothStatus) boothStatus.textContent = "Position the crown, then click Picture & Save!";
    });
  }

  if (boothSaveBtn) {
    boothSaveBtn.addEventListener("click", () => {
      if (!boothCapturedCanvas || boothCapturedCanvas.hidden) return;

      // Composite full 1:1 Polaroid keepsake with BY RIDDY credit
      const printW = 1040;
      const printH = 1140;
      const printCanvas = document.createElement("canvas");
      printCanvas.width = printW;
      printCanvas.height = printH;
      const pctx = printCanvas.getContext("2d");

      pctx.fillStyle = "#fffefb";
      pctx.fillRect(0, 0, printW, printH);
      pctx.strokeStyle = "rgba(110, 147, 188, 0.45)";
      pctx.lineWidth = 4;
      pctx.strokeRect(2, 2, printW - 4, printH - 4);

      pctx.drawImage(boothCapturedCanvas, 40, 40, 960, 960);

      pctx.fillStyle = "#25303d";
      pctx.font = '400 54px "Pinyon Script", Georgia, cursive';
      pctx.textBaseline = "middle";
      pctx.textAlign = "left";
      pctx.fillText("Happy Birthday, Zohra!", 48, 1068);

      pctx.fillStyle = "#46688e";
      pctx.font = '700 22px "Playfair Display", Georgia, serif';
      pctx.textAlign = "right";
      pctx.fillText("BY RIDDY", printW - 48, 1070);

      const link = document.createElement("a");
      link.download = "happy-birthday-zohra-by-riddy.png";
      link.href = printCanvas.toDataURL("image/png");
      link.click();

      hasUnsavedPhoto = false;
      if (boothStatus) boothStatus.textContent = "Saved safely ♥ Check your downloads!";
    });
  }

  /* ========================================================================
     6. Page 6 — Interactive Birthday Cake (Blow Candles & Cut Cake)
     ======================================================================== */
  const cakeStage = document.getElementById("cake-stage");
  const cakePrompt = document.getElementById("cake-prompt");
  const cakeStatus = document.getElementById("cake-status");
  const blowCandlesBtn = document.getElementById("blow-candles-btn");
  const micBlowBtn = document.getElementById("mic-blow-btn");
  const cutCakeBtn = document.getElementById("cut-cake-btn");
  const resetCakeBtn = document.getElementById("reset-cake-btn");

  let cakeState = "lit"; // "lit" | "blown" | "cut"
  let micStream = null;
  let micMonitorRaf = null;
  let micAudioCtx = null;

  function stopMicMonitor() {
    if (micMonitorRaf) {
      cancelAnimationFrame(micMonitorRaf);
      micMonitorRaf = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((tr) => tr.stop());
      micStream = null;
    }
    if (micAudioCtx) {
      micAudioCtx.close().catch(() => {});
      micAudioCtx = null;
    }
  }

  function celebrateCakeBows() {
    if (!cakeStage) return;
    const rect = cakeStage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let i = 0; i < 8; i += 1) {
      setTimeout(() => {
        spawnRibbonBow(
          cx + (Math.random() - 0.5) * 200,
          cy + (Math.random() - 0.5) * 60
        );
      }, i * 70);
    }
  }

  function blowOutCandles() {
    if (cakeState !== "lit" || !cakeStage) return;
    cakeState = "blown";
    stopMicMonitor();
    cakeStage.classList.add("is-blown");

    if (cakePrompt) cakePrompt.textContent = "Candles blown! Now cut the birthday cake ♥";
    if (cakeStatus) cakeStatus.textContent = "Make a silent wish, Zohra...";
    if (blowCandlesBtn) blowCandlesBtn.hidden = true;
    if (micBlowBtn) micBlowBtn.hidden = true;
    if (cutCakeBtn) cutCakeBtn.hidden = false;
    if (resetCakeBtn) resetCakeBtn.hidden = false;
    celebrateCakeBows();
  }

  function cutTheCake() {
    if (cakeState !== "blown" || !cakeStage) return;
    cakeState = "cutting";
    cakeStage.classList.add("is-cutting");
    if (cutCakeBtn) cutCakeBtn.disabled = true;

    setTimeout(() => {
      cakeState = "cut";
      cakeStage.classList.remove("is-cutting");
      cakeStage.classList.add("is-cut");
      if (cutCakeBtn) {
        cutCakeBtn.hidden = true;
        cutCakeBtn.disabled = false;
      }
      if (cakePrompt) cakePrompt.textContent = "Happy Birthday, Zohra! A slice just for you 🍰";
      if (cakeStatus) cakeStatus.textContent = "May this year be as sweet as every slice!";
      celebrateCakeBows();
    }, 440);
  }

  if (blowCandlesBtn) {
    blowCandlesBtn.addEventListener("click", blowOutCandles);
  }

  if (cutCakeBtn) {
    cutCakeBtn.addEventListener("click", cutTheCake);
  }

  if (cakeStage) {
    cakeStage.addEventListener("click", () => {
      if (cakeState === "lit") {
        blowOutCandles();
      } else if (cakeState === "blown") {
        cutTheCake();
      }
    });
  }

  if (resetCakeBtn) {
    resetCakeBtn.addEventListener("click", () => {
      cakeState = "lit";
      stopMicMonitor();
      cakeStage.classList.remove("is-blown", "is-cutting", "is-cut");
      if (cakePrompt) cakePrompt.textContent = "First, blow out the birthday candles!";
      if (cakeStatus) cakeStatus.textContent = "";
      if (blowCandlesBtn) blowCandlesBtn.hidden = false;
      if (micBlowBtn) micBlowBtn.hidden = false;
      if (cutCakeBtn) cutCakeBtn.hidden = true;
      if (resetCakeBtn) resetCakeBtn.hidden = true;
    });
  }

  if (micBlowBtn) {
    micBlowBtn.addEventListener("click", async () => {
      if (cakeState !== "lit") return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !AudioCtx) {
        if (cakeStatus) cakeStatus.textContent = "Mic unavailable—click Blow Candles instead!";
        return;
      }

      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micAudioCtx = new AudioCtx();
        const source = micAudioCtx.createMediaStreamSource(micStream);
        const analyser = micAudioCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const buf = new Uint8Array(analyser.fftSize);
        if (cakeStatus) cakeStatus.textContent = "Listening... blow gently into your mic!";

        const checkBlow = () => {
          if (cakeState !== "lit") {
            stopMicMonitor();
            return;
          }
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i += 1) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / buf.length);
          if (rms > 0.12) {
            blowOutCandles();
            return;
          }
          micMonitorRaf = requestAnimationFrame(checkBlow);
        };
        micMonitorRaf = requestAnimationFrame(checkBlow);
      } catch {
        if (cakeStatus) cakeStatus.textContent = "Mic access denied—click Blow Candles instead!";
      }
    });
  }

  /* ========================================================================
     7. Page 7 — Self-Recording Video Studio with Pop-Up Game Filter
     ======================================================================== */
  const vlogLiveVideo = document.getElementById("vlog-live-video");
  const vlogPlaybackVideo = document.getElementById("vlog-playback-video");
  const vlogFilterHud = document.getElementById("vlog-filter-hud");
  const vlogAgeStep = document.getElementById("vlog-age-step");
  const vlogIdleMsg = document.getElementById("vlog-idle-msg");
  const vlogRecBadge = document.getElementById("vlog-rec-badge");
  const vlogTimerEl = document.getElementById("vlog-timer");
  const vlogCamBtn = document.getElementById("vlog-cam-btn");
  const vlogRecordBtn = document.getElementById("vlog-record-btn");
  const vlogStopBtn = document.getElementById("vlog-stop-btn");
  const vlogRetakeBtn = document.getElementById("vlog-retake-btn");
  const vlogSaveBtn = document.getElementById("vlog-save-btn");
  const vlogPreviewFilterBtn = document.getElementById("vlog-preview-filter-btn");
  const vlogStatus = document.getElementById("vlog-status");

  const ageDisplay = document.getElementById("age-display");
  const ageMinusBtn = document.getElementById("age-minus-btn");
  const agePlusBtn = document.getElementById("age-plus-btn");
  const ageConfirmBtn = document.getElementById("age-confirm-btn");
  const ageChangeBtn = document.getElementById("age-change-btn");
  const popupAgePill = document.getElementById("popup-age-pill");
  const ageFact = document.getElementById("age-fact");
  const numberGameBox = document.getElementById("number-game-box");
  const gameTabs = Array.from(document.querySelectorAll(".game-tab"));
  const gameHuntPanel = document.getElementById("game-hunt-panel");
  const gameMindPanel = document.getElementById("game-mind-panel");

  const huntMaxAge = document.getElementById("hunt-max-age");
  const huntPrompt = document.getElementById("hunt-prompt");
  const huntGuessInput = document.getElementById("hunt-guess-input");
  const huntGuessBtn = document.getElementById("hunt-guess-btn");
  const huntResetBtn = document.getElementById("hunt-reset-btn");
  const huntFeedback = document.getElementById("hunt-feedback");

  const mindStepText = document.getElementById("mind-step-text");
  const mindNextBtn = document.getElementById("mind-next-btn");
  const mindResetBtn = document.getElementById("mind-reset-btn");
  const mindFeedback = document.getElementById("mind-feedback");

  let vlogStream = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordedBlobUrl = null;
  let recordedExt = "webm";
  let vlogTimerId = null;
  let vlogStartMs = 0;
  let hasUnsavedVideo = false;
  let vlogCompositeRaf = null;

  let selectedAge = 21;
  let isAgeLockedInFilter = false;
  let activeGameMode = "hunt";
  let secretTarget = 7;
  let huntAttempts = 0;
  let mindStep = 0;

  function formatSec(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  const vlogGamePopup = document.getElementById("vlog-game-popup");
  if (vlogGamePopup) {
    vlogGamePopup.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
    vlogGamePopup.addEventListener("pointerdown", (e) => e.stopPropagation());
  }

  function showFilterPopup(popped) {
    if (!vlogFilterHud) return;
    vlogFilterHud.hidden = false;
    if (popped) {
      requestAnimationFrame(() => {
        vlogFilterHud.classList.add("is-popped");
      });
    } else {
      vlogFilterHud.classList.remove("is-popped");
    }
  }

  function drawWrappedCenteredText(vctx, text, cx, startY, maxWidth, lineHeight, maxLines = 2) {
    const clean = (text || "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    const words = clean.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (vctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
        if (lines.length >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line && lines.length < maxLines) {
      lines.push(line);
    }
    lines.forEach((ln, idx) => {
      vctx.fillText(ln, cx, startY + idx * lineHeight);
    });
  }

  function drawVlogFilterComposite(vctx, w, h) {
    // Frame border
    vctx.strokeStyle = "rgba(255, 253, 244, 0.5)";
    vctx.lineWidth = 8;
    vctx.strokeRect(4, 4, w - 8, h - 8);

    // Top filter pills
    const drawPill = (text, x, y, alignRight) => {
      vctx.save();
      vctx.font = '700 14px "Playfair Display", Georgia, serif';
      const tw = vctx.measureText(text).width + 24;
      const px = alignRight ? x - tw : x;
      vctx.fillStyle = "rgba(255, 253, 244, 0.9)";
      vctx.strokeStyle = "rgba(110, 147, 188, 0.45)";
      vctx.lineWidth = 1.5;
      vctx.beginPath();
      vctx.roundRect(px, y, tw, 28, 14);
      vctx.fill();
      vctx.stroke();
      vctx.fillStyle = "#46688e";
      vctx.textAlign = "center";
      vctx.textBaseline = "middle";
      vctx.fillText(text, px + tw / 2, y + 14);
      vctx.restore();
    };

    drawPill("✦ Birthday Filter · 04.01.2027", 18, 16, false);
    drawPill("BY RIDDY", w - 18, 16, true);

    // Bottom popped-up Game Filter HUD card
    if (vlogFilterHud && vlogFilterHud.classList.contains("is-popped")) {
      const cardW = Math.min(580, w - 48);
      const cardH = 148;
      const cx = (w - cardW) / 2;
      const cy = h - cardH - 18;

      vctx.save();
      vctx.fillStyle = "rgba(255, 253, 244, 0.94)";
      vctx.strokeStyle = "rgba(110, 147, 188, 0.6)";
      vctx.lineWidth = 2;
      vctx.beginPath();
      vctx.roundRect(cx, cy, cardW, cardH, 16);
      vctx.fill();
      vctx.stroke();

      vctx.textAlign = "center";
      vctx.textBaseline = "middle";

      if (!isAgeLockedInFilter) {
        vctx.fillStyle = "#25303d";
        vctx.font = '700 20px "Playfair Display", Georgia, serif';
        vctx.fillText("Choose Your Birthday Age", w / 2, cy + 30);

        vctx.fillStyle = "#46688e";
        vctx.font = '700 38px "Playfair Display", Georgia, serif';
        vctx.fillText(String(selectedAge), w / 2, cy + 78);

        vctx.fillStyle = "#6c7a89";
        vctx.font = 'italic 15px Georgia, serif';
        drawWrappedCenteredText(vctx, ageFact ? ageFact.textContent : "Pick your age!", w / 2, cy + 122, cardW - 36, 18, 1);
      } else if (activeGameMode === "hunt") {
        vctx.fillStyle = "#46688e";
        vctx.font = '700 16px "Playfair Display", Georgia, serif';
        vctx.fillText(`Age ${selectedAge} · Lucky Number Hunt (1–${selectedAge})`, w / 2, cy + 28);

        vctx.fillStyle = "#25303d";
        vctx.font = '17px "EB Garamond", Georgia, serif';
        drawWrappedCenteredText(vctx, huntPrompt ? huntPrompt.textContent : "", w / 2, cy + 62, cardW - 36, 20, 2);

        vctx.fillStyle = "#46688e";
        vctx.font = 'italic 16px Georgia, serif';
        drawWrappedCenteredText(vctx, huntFeedback ? huntFeedback.textContent : "", w / 2, cy + 114, cardW - 36, 18, 1);
      } else {
        vctx.fillStyle = "#46688e";
        vctx.font = '700 16px "Playfair Display", Georgia, serif';
        vctx.fillText(`Age ${selectedAge} · Birthday Mind Reader`, w / 2, cy + 28);

        vctx.fillStyle = "#25303d";
        vctx.font = '17px "EB Garamond", Georgia, serif';
        drawWrappedCenteredText(vctx, mindStepText ? mindStepText.textContent : "", w / 2, cy + 60, cardW - 36, 21, 2);

        vctx.fillStyle = "#46688e";
        vctx.font = 'italic 16px Georgia, serif';
        drawWrappedCenteredText(vctx, mindFeedback ? mindFeedback.textContent : "", w / 2, cy + 118, cardW - 36, 18, 1);
      }
      vctx.restore();
    }
  }

  async function startVlogCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (vlogStatus) vlogStatus.textContent = "Camera recording is not supported in this browser.";
      return;
    }

    try {
      if (boothStream) {
        boothStream.getTracks().forEach((tr) => tr.stop());
        boothStream = null;
      }
      if (vlogStream) {
        vlogStream.getTracks().forEach((tr) => tr.stop());
      }
      try {
        vlogStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
          audio: true,
        });
      } catch {
        vlogStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
      }

      vlogLiveVideo.srcObject = vlogStream;
      vlogLiveVideo.hidden = false;
      vlogPlaybackVideo.hidden = true;
      if (vlogIdleMsg) vlogIdleMsg.hidden = true;
      showFilterPopup(false);

      vlogCamBtn.hidden = true;
      vlogRecordBtn.hidden = false;
      if (vlogPreviewFilterBtn) vlogPreviewFilterBtn.hidden = false;
      vlogStopBtn.hidden = true;
      vlogRetakeBtn.hidden = true;
      vlogSaveBtn.hidden = true;
      if (vlogStatus) vlogStatus.textContent = "Ready! Hit Start Recording to pop up the Game Filter.";
    } catch {
      if (vlogStatus) vlogStatus.textContent = "Camera permission denied—enable camera to record.";
    }
  }

  function startVlogRecording() {
    if (!vlogStream || typeof MediaRecorder === "undefined") {
      if (vlogStatus) vlogStatus.textContent = "Video recording is unavailable in this browser.";
      return;
    }

    // Pop up the Age & Number Game filter directly onto the video screen!
    showFilterPopup(true);

    // Build 1:1 30fps composite canvas stream (video + popping game filter + mic audio)
    const VLOG_SIZE = 720;
    const compCanvas = document.createElement("canvas");
    compCanvas.width = VLOG_SIZE;
    compCanvas.height = VLOG_SIZE;
    const compCtx = compCanvas.getContext("2d", { alpha: false });

    const renderCompositeFrame = () => {
      if (vlogLiveVideo && vlogLiveVideo.readyState >= 2 && vlogLiveVideo.videoWidth > 0) {
        drawCoverImage(compCtx, vlogLiveVideo, vlogLiveVideo.videoWidth, vlogLiveVideo.videoHeight, VLOG_SIZE, VLOG_SIZE, true);
      } else {
        compCtx.fillStyle = "#fdf7dc";
        compCtx.fillRect(0, 0, VLOG_SIZE, VLOG_SIZE);
      }
      drawVlogFilterComposite(compCtx, VLOG_SIZE, VLOG_SIZE);
    };

    renderCompositeFrame();
    let lastCompositeMs = performance.now();
    const drawLoop = (now) => {
      if (!isRecordingVlog) return;
      if (now - lastCompositeMs >= 32) {
        lastCompositeMs = now;
        renderCompositeFrame();
      }
      vlogCompositeRaf = requestAnimationFrame(drawLoop);
    };

    let streamToRecord = vlogStream;
    if (typeof compCanvas.captureStream === "function") {
      const vidStream = compCanvas.captureStream(30);
      const tracks = [...vidStream.getVideoTracks(), ...vlogStream.getAudioTracks()];
      streamToRecord = new MediaStream(tracks);
    }

    recordedChunks = [];
    const candidates = [
      { mime: "video/webm;codecs=vp8,opus", ext: "webm" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm", ext: "webm" },
      { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
    ];
    let chosen = { mime: "", ext: "webm" };
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mime)) {
        chosen = c;
        break;
      }
    }

    recordedExt = chosen.ext;
    try {
      const recOpts = chosen.mime
        ? { mimeType: chosen.mime, videoBitsPerSecond: 1500000 }
        : { videoBitsPerSecond: 1500000 };
      mediaRecorder = new MediaRecorder(streamToRecord, recOpts);
    } catch {
      mediaRecorder = chosen.mime
        ? new MediaRecorder(streamToRecord, { mimeType: chosen.mime })
        : new MediaRecorder(streamToRecord);
    }

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        recordedChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = () => {
      isRecordingVlog = false;
      if (vlogCompositeRaf) {
        cancelAnimationFrame(vlogCompositeRaf);
        vlogCompositeRaf = null;
      }
      clearInterval(vlogTimerId);
      if (vlogRecBadge) vlogRecBadge.hidden = true;
      if (vlogFilterHud) vlogFilterHud.hidden = true;

      syncAudioToSlide(activeIndex);

      if (recordedChunks.length === 0) return;
      const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "video/webm" });
      if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
      recordedBlobUrl = URL.createObjectURL(blob);

      vlogPlaybackVideo.src = recordedBlobUrl;
      vlogPlaybackVideo.hidden = false;
      vlogLiveVideo.hidden = true;

      hasUnsavedVideo = true;
      vlogStopBtn.hidden = true;
      vlogRecordBtn.hidden = true;
      if (vlogPreviewFilterBtn) vlogPreviewFilterBtn.hidden = true;
      vlogRetakeBtn.hidden = false;
      vlogSaveBtn.hidden = false;
      if (vlogStatus) vlogStatus.textContent = "Unsaved video! Click Save Video or it will be erased.";
    };

    isRecordingVlog = true;
    if (bgMusic && !bgMusic.paused) bgMusic.pause();
    if (collageMusic && !collageMusic.paused) collageMusic.pause();

    vlogCompositeRaf = requestAnimationFrame(drawLoop);
    mediaRecorder.start(500);
    vlogStartMs = Date.now();
    if (vlogTimerEl) vlogTimerEl.textContent = "00:00";
    if (vlogRecBadge) vlogRecBadge.hidden = false;
    vlogTimerId = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - vlogStartMs) / 1000);
      if (vlogTimerEl) vlogTimerEl.textContent = formatSec(elapsedSec);
    }, 300);

    vlogRecordBtn.hidden = true;
    if (vlogPreviewFilterBtn) vlogPreviewFilterBtn.hidden = true;
    vlogStopBtn.hidden = false;
    vlogRetakeBtn.hidden = true;
    vlogSaveBtn.hidden = true;
    if (vlogStatus) vlogStatus.textContent = "Recording! Play the popped-up game filter on screen.";
  }

  if (vlogCamBtn) vlogCamBtn.addEventListener("click", startVlogCamera);
  if (vlogRecordBtn) vlogRecordBtn.addEventListener("click", startVlogRecording);

  if (vlogPreviewFilterBtn) {
    vlogPreviewFilterBtn.addEventListener("click", () => {
      if (!vlogFilterHud) return;
      const isPopped = vlogFilterHud.classList.contains("is-popped");
      showFilterPopup(!isPopped);
      vlogPreviewFilterBtn.textContent = isPopped ? "Preview Filter" : "Hide Filter";
    });
  }

  if (vlogStopBtn) {
    vlogStopBtn.addEventListener("click", () => {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    });
  }

  if (vlogRetakeBtn) {
    vlogRetakeBtn.addEventListener("click", () => {
      hasUnsavedVideo = false;
      if (vlogStream) {
        vlogLiveVideo.hidden = false;
        vlogPlaybackVideo.hidden = true;
        showFilterPopup(false);
        vlogRecordBtn.hidden = false;
        if (vlogPreviewFilterBtn) {
          vlogPreviewFilterBtn.hidden = false;
          vlogPreviewFilterBtn.textContent = "Preview Filter";
        }
        vlogRetakeBtn.hidden = true;
        vlogSaveBtn.hidden = true;
        if (vlogStatus) vlogStatus.textContent = "Ready to record again!";
      } else {
        startVlogCamera();
      }
    });
  }

  if (vlogSaveBtn) {
    vlogSaveBtn.addEventListener("click", () => {
      if (!recordedBlobUrl) return;
      const a = document.createElement("a");
      a.href = recordedBlobUrl;
      a.download = `zohra-birthday-video.${recordedExt}`;
      a.click();
      hasUnsavedVideo = false;
      if (vlogStatus) vlogStatus.textContent = "Video saved safely ♥ Check your downloads!";
    });
  }

  function updateAgeUI() {
    if (ageDisplay) ageDisplay.textContent = String(selectedAge);
  }

  function startNewHuntGame() {
    secretTarget = Math.floor(Math.random() * selectedAge) + 1;
    huntAttempts = 0;
    if (huntMaxAge) huntMaxAge.textContent = String(selectedAge);
    if (huntGuessInput) {
      huntGuessInput.max = String(selectedAge);
      huntGuessInput.value = "";
      huntGuessInput.disabled = false;
    }
    if (huntGuessBtn) huntGuessBtn.hidden = false;
    if (huntResetBtn) huntResetBtn.hidden = true;
    if (huntFeedback) huntFeedback.textContent = `5 tries to find the secret heart number!`;
  }

  if (ageMinusBtn) {
    ageMinusBtn.addEventListener("click", () => {
      selectedAge = Math.max(12, selectedAge - 1);
      updateAgeUI();
    });
  }

  if (agePlusBtn) {
    agePlusBtn.addEventListener("click", () => {
      selectedAge = Math.min(60, selectedAge + 1);
      updateAgeUI();
    });
  }

  if (ageConfirmBtn) {
    ageConfirmBtn.addEventListener("click", () => {
      isAgeLockedInFilter = true;
      if (vlogAgeStep) vlogAgeStep.hidden = true;
      if (numberGameBox) numberGameBox.hidden = false;
      if (popupAgePill) popupAgePill.textContent = `Age ${selectedAge}`;
      const days = (selectedAge * 365).toLocaleString();
      if (ageFact) {
        ageFact.textContent = `${selectedAge} wonderful years (~${days} days)! ♥`;
      }
      startNewHuntGame();
    });
  }

  if (ageChangeBtn) {
    ageChangeBtn.addEventListener("click", () => {
      isAgeLockedInFilter = false;
      if (vlogAgeStep) vlogAgeStep.hidden = false;
      if (numberGameBox) numberGameBox.hidden = true;
    });
  }

  gameTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeGameMode = tab.dataset.game || "hunt";
      gameTabs.forEach((t) => t.classList.toggle("is-selected", t === tab));
      if (gameHuntPanel) gameHuntPanel.hidden = activeGameMode !== "hunt";
      if (gameMindPanel) gameMindPanel.hidden = activeGameMode !== "mind";
    });
  });

  if (huntGuessBtn && huntGuessInput) {
    const submitHuntGuess = () => {
      const g = Number(huntGuessInput.value);
      if (!Number.isInteger(g) || g < 1 || g > selectedAge) {
        if (huntFeedback) huntFeedback.textContent = `Pick 1–${selectedAge}.`;
        return;
      }

      huntAttempts += 1;
      if (g === secretTarget) {
        if (huntFeedback) {
          huntFeedback.textContent = `Spot on! ${secretTarget} in ${huntAttempts} ${huntAttempts === 1 ? "try" : "tries"}! ♥`;
        }
        huntGuessInput.disabled = true;
        huntGuessBtn.hidden = true;
        if (huntResetBtn) huntResetBtn.hidden = false;
        celebrateCakeBows();
      } else if (huntAttempts >= 5) {
        if (huntFeedback) {
          huntFeedback.textContent = `Out of tries! Lucky number was ${secretTarget}.`;
        }
        huntGuessInput.disabled = true;
        huntGuessBtn.hidden = true;
        if (huntResetBtn) huntResetBtn.hidden = false;
      } else {
        const diff = Math.abs(g - secretTarget);
        const dir = g < secretTarget ? "Too low ↑" : "Too high ↓";
        const warmth = diff <= 2 ? "So close!" : diff <= 5 ? "Warm!" : "Try again!";
        if (huntFeedback) {
          huntFeedback.textContent = `${dir} (${warmth}) · ${5 - huntAttempts} left`;
        }
        huntGuessInput.select();
      }
    };

    huntGuessBtn.addEventListener("click", submitHuntGuess);
    huntGuessInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitHuntGuess();
      }
    });
  }

  if (huntResetBtn) {
    huntResetBtn.addEventListener("click", startNewHuntGame);
  }

  // Mind Reader Number Trick (always lands on 4 — matching 04.01.2027!)
  const MIND_STEPS = [
    "Think of any whole number from <strong>1 to 9</strong> in your head. Ready?",
    "Step 1: Multiply your secret number by <strong>2</strong>.",
    "Step 2: Add <strong>8</strong> to your result.",
    "Step 3: Divide that total by <strong>2</strong>.",
    "Step 4: Subtract your <strong>original number</strong> from it.",
  ];

  function renderMindStep() {
    if (!mindStepText) return;
    if (mindStep < MIND_STEPS.length) {
      mindStepText.innerHTML = MIND_STEPS[mindStep];
      if (mindNextBtn) {
        mindNextBtn.hidden = false;
        mindNextBtn.textContent = mindStep === MIND_STEPS.length - 1 ? "Read My Mind! ✨" : "Next Step →";
      }
      if (mindResetBtn) mindResetBtn.hidden = true;
      if (mindFeedback) mindFeedback.textContent = "";
    } else {
      mindStepText.innerHTML = `Your number is <strong>4</strong> — just like <strong>04.01</strong>! ♥`;
      if (mindNextBtn) mindNextBtn.hidden = true;
      if (mindResetBtn) mindResetBtn.hidden = false;
      if (mindFeedback) mindFeedback.textContent = "Magic! Did I get it right?";
      celebrateCakeBows();
    }
  }

  if (mindNextBtn) {
    mindNextBtn.addEventListener("click", () => {
      mindStep += 1;
      renderMindStep();
    });
  }

  if (mindResetBtn) {
    mindResetBtn.addEventListener("click", () => {
      mindStep = 0;
      renderMindStep();
    });
  }

  /* ========================================================================
     8. Page 8 — Zohra's Thoughts (Must Save or Erased + Caution)
     ======================================================================== */
  const NOTE_STORAGE_KEY = "zohra_birthday_thoughts_v1";
  const zohraNoteInput = document.getElementById("zohra-note-input");
  const saveNoteBtn = document.getElementById("save-note-btn");
  const downloadNoteBtn = document.getElementById("download-note-btn");
  const noteSaveBadge = document.getElementById("note-save-badge");
  const noteFeedback = document.getElementById("note-feedback");
  const moodChips = Array.from(document.querySelectorAll("#thoughts-page .mood-chip"));

  let isNoteDirty = false;

  if (zohraNoteInput) {
    try {
      const saved = localStorage.getItem(NOTE_STORAGE_KEY);
      if (saved) {
        zohraNoteInput.value = saved;
        if (noteSaveBadge) noteSaveBadge.textContent = "Saved ♥";
        if (noteFeedback) noteFeedback.textContent = "Previously saved note loaded.";
      }
    } catch {
      // Ignore storage errors
    }

    const markDirty = () => {
      isNoteDirty = true;
      if (noteSaveBadge) noteSaveBadge.textContent = "Unsaved!";
      if (noteFeedback) {
        noteFeedback.classList.add("is-unsaved");
        noteFeedback.textContent = "Unsaved changes—click Save My Note or your words will be erased!";
      }
    };

    zohraNoteInput.addEventListener("input", markDirty);

    moodChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chip.classList.toggle("is-selected");
        const tag = chip.dataset.mood;
        if (tag && !zohraNoteInput.value.includes(tag)) {
          zohraNoteInput.value = zohraNoteInput.value.trim()
            ? `${zohraNoteInput.value.trim()}\n${tag}`
            : tag;
          markDirty();
        }
      });
    });

    if (saveNoteBtn) {
      saveNoteBtn.addEventListener("click", () => {
        const text = zohraNoteInput.value.trim();
        if (!text) {
          if (noteFeedback) {
            noteFeedback.classList.add("is-unsaved");
            noteFeedback.textContent = "Write a few words first before saving!";
          }
          zohraNoteInput.focus();
          return;
        }

        try {
          localStorage.setItem(NOTE_STORAGE_KEY, zohraNoteInput.value);
          isNoteDirty = false;
          if (noteSaveBadge) noteSaveBadge.textContent = "Saved ♥";
          if (noteFeedback) {
            noteFeedback.classList.remove("is-unsaved");
            noteFeedback.textContent = "Saved safely! Your note will stay here ♥";
          }
        } catch {
          if (noteFeedback) {
            noteFeedback.classList.add("is-unsaved");
            noteFeedback.textContent = "Could not save in browser storage—please click Download Copy (.txt)!";
          }
        }
      });
    }

    if (downloadNoteBtn) {
      downloadNoteBtn.addEventListener("click", () => {
        const text = zohraNoteInput.value.trim();
        if (!text) {
          if (noteFeedback) {
            noteFeedback.classList.add("is-unsaved");
            noteFeedback.textContent = "Write something first before downloading!";
          }
          return;
        }

        const blob = new Blob(
          [`Zohra's Note (04.01.2027)\n-------------------------\n${zohraNoteInput.value}\n`],
          { type: "text/plain;charset=utf-8" }
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "zohra-note-for-riddy.txt";
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    window.addEventListener("beforeunload", (e) => {
      const unsavedNote = isNoteDirty && zohraNoteInput.value.trim().length > 0;
      if (unsavedNote || hasUnsavedPhoto || hasUnsavedVideo) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }
})();
