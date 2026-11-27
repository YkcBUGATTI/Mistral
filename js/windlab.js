/* ==========================================================================
   Bugatti W16 Mistral V2 · Silent Dark Wind-Tunnel & Physics Telemetry Stage
   Renders calibrated laminar airflow curves, V-windshield calm pocket, scoop
   intake flow, X-taillight ruby wake, and a floor-level 16-bar telemetry trace
   over 100vw official wind-tunnel photography — with zero car occlusion.
   ========================================================================== */

(function () {
  'use strict';

  const MODES = {
    idle: {
      gear: 'N',
      speed: 0,
      rpm: 750,
      power: 0,
      clearance: '115/116',
      dropPx: 0,
      papenburg: false
    },
    coastal: {
      gear: '3',
      speed: 142,
      rpm: 3400,
      power: 680,
      clearance: '115/116',
      dropPx: 0,
      papenburg: false
    },
    topspeed: {
      gear: '7',
      speed: 420,
      rpm: 6800,
      power: 1560,
      clearance: '80/89',
      dropPx: 4,
      papenburg: false
    },
    papenburg: {
      gear: '7',
      speed: 453.91,
      rpm: 7050,
      power: 1600,
      clearance: '80/89',
      dropPx: 4,
      papenburg: true
    }
  };

  function computeTelemetry(modeKey, rpmInput) {
    const cfg = MODES[modeKey] || MODES.coastal;
    const rpm = Math.max(750, Math.min(7050, Math.round(rpmInput)));
    const turboCount = rpm >= 3800 ? 4 : 2;

    if (modeKey === 'idle') {
      return {
        mode: modeKey,
        gear: 'N',
        speedStr: '000',
        speedNum: 0,
        rpm,
        power: 0,
        turboCount,
        clearance: cfg.clearance,
        dropPx: 0,
        papenburg: false
      };
    }

    let speed = cfg.speed;
    let gear = cfg.gear;
    let power = cfg.power;

    const minRpm = 1400;
    const norm = Math.max(0, Math.min(1, (rpm - minRpm) / (7050 - minRpm)));
    const maxCap = modeKey === 'papenburg' ? 453.91 : (modeKey === 'topspeed' ? 420 : 380);

    if (Math.abs(rpm - cfg.rpm) > 35) {
      speed = Math.round(norm * maxCap * 100) / 100;
      if (modeKey !== 'papenburg') speed = Math.round(speed);
      const gearBounds = [90, 150, 210, 275, 335, 395, maxCap + 1];
      gear = '7';
      for (let i = 0; i < gearBounds.length; i++) {
        if (speed <= gearBounds[i]) {
          gear = String(i + 1);
          break;
        }
      }
      const torqueFactor = rpm < 2250 ? 0.55 + 0.45 * ((rpm - 750) / 1500) : 1.0;
      power = Math.min(1600, Math.round(1600 * (rpm / 7050) * torqueFactor));
    }

    const speedStr = speed === 453.91
      ? '453.91'
      : String(Math.round(speed)).padStart(3, '0');

    return {
      mode: modeKey,
      gear,
      speedStr,
      speedNum: speed,
      rpm,
      power,
      turboCount,
      clearance: cfg.clearance,
      dropPx: rpm >= 4800 || cfg.dropPx > 0 ? 4 : 0,
      papenburg: cfg.papenburg && speed >= 430
    };
  }

  function initWindLab() {
    const section = document.getElementById('windlab');
    const canvas = document.getElementById('windlabCanvas');
    if (!section || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const hudSpeed = document.getElementById('hudSpeed');
    const hudGearRpm = document.getElementById('hudGearRpm');
    const hudTurbo = document.getElementById('hudTurbo');
    const hudClearance = document.getElementById('hudClearance');
    const modeBtns = Array.from(section.querySelectorAll('[data-mode]'));
    const revHoldBtn = document.getElementById('revHoldBtn');
    const rpmSlider = document.getElementById('rpmSlider');

    let currentMode = 'coastal';
    let currentRpm = 3400;
    let isRevving = false;
    let animId = null;
    let inView = false;
    let width = 0;
    let height = 0;

    const particles = Array.from({ length: 42 }, (_, i) => ({
      t: i / 42,
      lane: i % 6,
      speedOffset: 0.82 + (i % 5) * 0.11
    }));

    function resize() {
      const rect = section.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function syncSliderFill(val) {
      const pct = ((val - 750) / (7050 - 750)) * 100;
      rpmSlider.style.setProperty('--pct', pct.toFixed(1) + '%');
    }

    function applyState() {
      const t = computeTelemetry(currentMode, currentRpm);

      section.classList.toggle('is-papenburg', t.mode === 'papenburg');
      section.style.setProperty('--stance-y', `${t.dropPx}px`);

      hudSpeed.innerHTML = `${t.speedStr}<em>km/h</em>`;
      hudGearRpm.innerHTML = `${t.gear} · ${t.rpm.toLocaleString('en-US')}<em>rpm</em>`;
      hudTurbo.innerHTML = t.turboCount === 4
        ? (isEn ? `${t.power.toLocaleString('en-US')}<em>PS</em> · 4×` : `${t.power.toLocaleString('en-US')}<em>PS</em> · 四涡轮`)
        : (isEn ? `${t.power.toLocaleString('en-US')}<em>PS</em> · 2×` : `${t.power.toLocaleString('en-US')}<em>PS</em> · 双涡轮`);
      hudClearance.innerHTML = `${t.clearance}<em>mm</em>`;

      rpmSlider.value = String(t.rpm);
      syncSliderFill(t.rpm);
      return t;
    }

    function setMode(modeKey) {
      currentMode = modeKey;
      currentRpm = (MODES[modeKey] || MODES.coastal).rpm;
      modeBtns.forEach(btn => {
        const active = btn.getAttribute('data-mode') === modeKey;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      applyState();
    }

    // Map normalized 5000x3333 (3:2) image coordinates accurately under object-fit: cover + center 54%
    function mapImgPt(nx, ny, dropPx) {
      const imgRatio = 1.5;
      const boxRatio = width / Math.max(1, height);
      let drawW, drawH, offsetX, offsetY;
      if (boxRatio >= imgRatio) {
        drawW = width;
        drawH = width / imgRatio;
        offsetX = 0;
        offsetY = -(drawH - height) * 0.54 + dropPx;
      } else {
        drawH = height;
        drawW = height * imgRatio;
        offsetX = -(drawW - width) * 0.50;
        offsetY = dropPx;
      }
      return [offsetX + nx * drawW, offsetY + ny * drawH];
    }

    function streamY(u, lane, dropPx) {
      // Car faces RIGHT in 03_BUGATTI_W16_Mistral_Wind_Tunnel.jpg
      // u = 0 ahead of nose (nx=0.92), u = 1 behind tail (nx=0.10)
      const nx = 0.92 - u * 0.82;
      let ny = 0.59 - lane * 0.024;
      if (u > 0.22 && u < 0.78) {
        const arch = Math.sin(((u - 0.22) / 0.56) * Math.PI);
        ny -= arch * (lane < 3 ? 0.145 : 0.185);
      }
      return mapImgPt(nx, ny, dropPx);
    }

    function renderFrame(now) {
      if (!width || !height) resize();
      ctx.clearRect(0, 0, width, height);

      const t = computeTelemetry(currentMode, currentRpm);
      const isPapenburg = t.mode === 'papenburg';
      const accent = isPapenburg ? '#E8720C' : '#C89B62';
      const accentSoft = isPapenburg ? 'rgba(232,114,12,' : 'rgba(200,155,98,';
      const rpmNorm = (t.rpm - 750) / (7050 - 750);
      const flowSpeed = Math.max(0.04, t.speedNum / 454);

      // 1. Laminar Wind-Tunnel Streamlines arching cleanly over nose, visor & scoops
      for (let lane = 0; lane < 6; lane++) {
        ctx.beginPath();
        for (let step = 0; step <= 32; step++) {
          const u = step / 32;
          const [x, y] = streamY(u, lane, t.dropPx);
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `${accentSoft}${(0.10 + flowSpeed * 0.34).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // 2. Flowing Airflow Packets + Ruby Heat Extraction behind X-Taillight
      particles.forEach((p, idx) => {
        const adv = reducedMotion ? 0 : (now * 0.00048 * (0.35 + flowSpeed * 2.5) * p.speedOffset);
        const u = (p.t + adv) % 1;
        const lane = idx % 6;
        const [x, y] = streamY(u, lane, t.dropPx);
        const isTailWake = u > 0.75;
        ctx.fillStyle = isTailWake
          ? `rgba(200, 40, 40, ${(0.28 + rpmNorm * 0.52).toFixed(3)})`
          : accent;
        ctx.fillRect(x - 6, y - 0.8, 12, 1.5);
      });

      // 3. Subtle 16-Cylinder Harmonic Trace along the dark floor line (below car tires)
      const floorPt = mapImgPt(0.5, 0.675, 0);
      const traceY = Math.min(height - 190, floorPt[1]);
      if (traceY > height * 0.50) {
        const bars = 16;
        const span = Math.min(360, width * 0.28);
        const startX = width * 0.5 - span * 0.5;
        for (let i = 0; i < bars; i++) {
          const x = startX + (i / (bars - 1)) * span;
          const phase = (reducedMotion ? 0 : now * (0.006 + rpmNorm * 0.02)) + i * 0.55;
          const amp = (0.35 + 0.65 * Math.abs(Math.sin(phase))) * (3 + rpmNorm * 10);
          ctx.fillStyle = `${accentSoft}${(0.24 + rpmNorm * 0.52).toFixed(3)})`;
          ctx.fillRect(x - 1, traceY - amp * 0.5, 2, amp);
        }
      }

      if (inView && !reducedMotion) {
        animId = requestAnimationFrame(renderFrame);
      } else {
        animId = null;
      }
    }

    function startAnim() {
      if (reducedMotion) {
        renderFrame(performance.now());
        return;
      }
      if (!animId && inView) {
        animId = requestAnimationFrame(renderFrame);
      }
    }

    function stopAnim() {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    }

    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        setMode(btn.getAttribute('data-mode'));
        if (reducedMotion) renderFrame(performance.now());
      });
    });

    rpmSlider.addEventListener('input', () => {
      currentRpm = Number(rpmSlider.value);
      applyState();
      if (reducedMotion) renderFrame(performance.now());
    });

    let revRaf = null;
    function stepRev() {
      if (!isRevving) return;
      currentRpm = Math.min(7050, currentRpm + 140);
      applyState();
      if (reducedMotion) renderFrame(performance.now());
      revRaf = requestAnimationFrame(stepRev);
    }

    function startRev() {
      isRevving = true;
      revHoldBtn.classList.add('is-revving');
      if (!revRaf) revRaf = requestAnimationFrame(stepRev);
    }

    function endRev() {
      if (!isRevving) return;
      isRevving = false;
      revHoldBtn.classList.remove('is-revving');
      if (revRaf) {
        cancelAnimationFrame(revRaf);
        revRaf = null;
      }
    }

    revHoldBtn.addEventListener('pointerdown', startRev);
    window.addEventListener('pointerup', endRev);
    window.addEventListener('pointercancel', endRev);

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          inView = true;
          resize();
          startAnim();
        } else {
          inView = false;
          stopAnim();
        }
      });
    }, { threshold: 0.12 });

    io.observe(section);
    window.addEventListener('resize', resize, { passive: true });
    setMode('coastal');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWindLab);
  } else {
    initWindLab();
  }
})();
