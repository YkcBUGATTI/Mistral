/* ==========================================================================
   Bugatti W16 Mistral V2 · Main Orchestrator
   Preloader, Header Scroll State, Deferred Video IO, Pointer-Drag 360° Orbit,
   Diagonal Wind-Shear Stage, Sketch Light-Table, Sur Mesure Tabs, Specs Filter.
   ========================================================================== */

(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');

  /* ------------------------------------------------------------------------
     1. Minimal Entrance Preloader
     ------------------------------------------------------------------------ */
  function initPreloader() {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;
    if (reducedMotion) {
      preloader.remove();
      return;
    }
    requestAnimationFrame(() => preloader.classList.add('is-sweeping'));
    const done = () => {
      preloader.classList.add('is-done');
      setTimeout(() => preloader.remove(), 600);
    };
    preloader.addEventListener('click', done, { once: true });
    setTimeout(done, 460);
  }

  /* ------------------------------------------------------------------------
     2. Minimal Floating Header Scroll Backdrop
     ------------------------------------------------------------------------ */
  function initHeader() {
    const header = document.getElementById('siteHeader');
    if (!header) return;
    let ticking = false;
    function updateHeader() {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    }
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          updateHeader();
          ticking = false;
        });
      }
    }, { passive: true });
    updateHeader();
  }

  /* ------------------------------------------------------------------------
     3. Fullscreen Index Overlay & 4K Lightbox
     ------------------------------------------------------------------------ */
  function initOverlays() {
    const menuBtn = document.getElementById('menuBtn');
    const closeMenuBtn = document.getElementById('closeMenuBtn');
    const overlay = document.getElementById('indexOverlay');
    const navLinks = overlay ? Array.from(overlay.querySelectorAll('a[href^="#"]')) : [];

    function setMenu(open) {
      if (!overlay) return;
      if (open) {
        overlay.hidden = false;
        requestAnimationFrame(() => overlay.classList.add('is-open'));
        document.body.style.overflow = 'hidden';
      } else {
        overlay.classList.remove('is-open');
        document.body.style.overflow = '';
        setTimeout(() => {
          if (!overlay.classList.contains('is-open')) overlay.hidden = true;
        }, 360);
      }
      if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    if (menuBtn && overlay) {
      menuBtn.addEventListener('click', () => setMenu(true));
      if (closeMenuBtn) closeMenuBtn.addEventListener('click', () => setMenu(false));
      overlay.addEventListener('click', e => {
        if (e.target === overlay) setMenu(false);
      });
      navLinks.forEach(a => a.addEventListener('click', () => setMenu(false)));
    }

    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lightboxImg');
    const lbCap = document.getElementById('lightboxCap');
    const lbClose = document.getElementById('lightboxClose');

    function openLightbox(src, alt, cap) {
      if (!lightbox || !lbImg) return;
      lbImg.src = src;
      lbImg.alt = alt || '';
      if (lbCap) lbCap.textContent = cap || '';
      lightbox.hidden = false;
      requestAnimationFrame(() => lightbox.classList.add('is-open'));
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
      setTimeout(() => {
        if (!lightbox.classList.contains('is-open')) lightbox.hidden = true;
      }, 320);
    }

    document.addEventListener('click', e => {
      const trigger = e.target.closest ? e.target.closest('[data-lightbox]') : null;
      if (!trigger) return;
      const src = trigger.getAttribute('data-lightbox-src');
      if (!src) return;
      openLightbox(
        src,
        trigger.getAttribute('data-lightbox-alt') || '',
        trigger.getAttribute('data-lightbox-cap') || ''
      );
    });

    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', e => {
        if (e.target === lightbox) closeLightbox();
      });
    }

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeLightbox();
        setMenu(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Scroll-Lit Manifesto, GPU Reveals & Clamped Parallax (No Count-Up!)
     ------------------------------------------------------------------------ */
  function initScrollChoreography() {
    const lines = Array.from(document.querySelectorAll('.manifesto__line'));
    const reveals = Array.from(document.querySelectorAll('.reveal-fade'));
    const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));

    if (reducedMotion) {
      lines.forEach(l => l.classList.add('is-lit'));
      reveals.forEach(el => el.classList.add('is-in'));
      return;
    }

    if (lines.length) {
      const lineIO = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) entry.target.classList.add('is-lit');
        });
      }, { threshold: 0.45 });
      lines.forEach(l => lineIO.observe(l));
    }

    if (reveals.length) {
      const revIO = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      reveals.forEach(el => revIO.observe(el));
    }

    if (parallaxEls.length) {
      let pxTicking = false;
      function updateParallax() {
        const vh = window.innerHeight || 900;
        parallaxEls.forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -120 || r.top > vh + 120) return;
          const centerOffset = ((r.top + r.height * 0.5) - vh * 0.5) / vh;
          const clamped = Math.max(-14, Math.min(14, centerOffset * -24));
          el.style.setProperty('--px-y', `${clamped.toFixed(2)}px`);
        });
      }
      window.addEventListener('scroll', () => {
        if (!pxTicking) {
          pxTicking = true;
          requestAnimationFrame(() => {
            updateParallax();
            pxTicking = false;
          });
        }
      }, { passive: true });
      updateParallax();
    }
  }

  /* ------------------------------------------------------------------------
     5. Deferred Video Playback (Avoids Chrome Range/networkidle Backpressure)
     ------------------------------------------------------------------------ */
  function initDeferredVideos() {
    if (reducedMotion) return;
    const videos = Array.from(document.querySelectorAll('video'));
    if (!videos.length) return;

    function register() {
      const vidIO = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const vid = entry.target;
          if (vid.dataset.userPaused === 'true') return;
          if (vid.closest('[hidden]')) {
            vid.pause();
            return;
          }
          if (entry.isIntersecting) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        });
      }, { threshold: 0.15 });
      videos.forEach(v => vidIO.observe(v));
    }

    if (document.readyState === 'complete') {
      setTimeout(register, 650);
    } else {
      window.addEventListener('load', () => setTimeout(register, 650), { once: true });
    }
  }

  /* ------------------------------------------------------------------------
     6. Direct-Drag 360° Orbit, Diagonal Wind-Shear Stage, Sketch, Sur Mesure
     ------------------------------------------------------------------------ */
  function initInteractions() {
    // 6.1 Direct Pointer-Drag 360° Orbit Stage
    const orbitStage = document.getElementById('orbitStage');
    const orbitVideo = document.getElementById('orbitVideo');
    const orbitDeg = document.getElementById('orbitDeg');
    const orbitBar = document.getElementById('orbitBar');
    const orbitTitle = document.getElementById('orbitTitle');
    const orbitCopy = document.getElementById('orbitCopy');
    const orbitToggleBtn = document.getElementById('orbitToggleBtn');

    if (orbitStage && orbitVideo) {
      const notesZh = [
        ['普罗旺斯季风', '季风掠过普罗旺斯，预告季节更替，亦宣告 W16 敞篷收官。'],
        ['十六缸敞篷绝唱', '自 Veyron 至 Chiron，主宰极速二十载的 8.0 升四涡轮 W16，在此卸去金属顶棚。'],
        ['99 席当日售罄', '2022 年 8 月于 Pebble Beach 揭幕，净价五百万欧元，发布当日认购一空。']
      ];
      const notesEn = [
        ['The Mistral Wind', 'Sweeping across Provence with force and freedom, the seasonal wind lends its name to the final W16 roadster.'],
        ['The Final W16', 'Twenty years of quad-turbo sixteen-cylinder authority from Veyron to Chiron, stripped of its roof.'],
        ['99 Cars Sold on Debut', 'Unveiled at Pebble Beach in August 2022 at €5 million net, all 99 build slots were spoken for the same day.']
      ];
      let lastSeg = 0;

      function syncOrbitProgress(pct) {
        const normPct = ((pct % 100) + 100) % 100;
        const deg = Math.round((normPct / 100) * 360);
        if (orbitDeg) orbitDeg.textContent = String(deg).padStart(3, '0') + '°';
        if (orbitBar) orbitBar.style.setProperty('--orbit-pct', normPct.toFixed(1) + '%');

        const seg = normPct >= 66 ? 2 : (normPct >= 33 ? 1 : 0);
        if (seg !== lastSeg && orbitTitle && orbitCopy) {
          lastSeg = seg;
          const list = isEn ? notesEn : notesZh;
          orbitTitle.textContent = list[seg][0];
          orbitCopy.textContent = list[seg][1];
        }
      }

      orbitVideo.addEventListener('timeupdate', () => {
        if (!orbitVideo.duration || orbitStage.classList.contains('is-dragging')) return;
        syncOrbitProgress((orbitVideo.currentTime / orbitVideo.duration) * 100);
      });

      let dragging = false;
      let startX = 0;
      let startPct = 0;

      orbitStage.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
        dragging = true;
        startX = e.clientX;
        const dur = orbitVideo.duration || 20;
        startPct = (orbitVideo.currentTime / dur) * 100;
        orbitStage.classList.add('is-dragging');
        orbitStage.setPointerCapture(e.pointerId);
        orbitVideo.pause();
        orbitVideo.dataset.userPaused = 'true';
        if (orbitToggleBtn) {
          orbitToggleBtn.classList.remove('is-active');
          orbitToggleBtn.setAttribute('aria-pressed', 'false');
          orbitToggleBtn.textContent = isEn ? 'Paused' : '已暂停';
        }
      });

      orbitStage.addEventListener('pointermove', e => {
        if (!dragging) return;
        const deltaPct = ((e.clientX - startX) / Math.max(320, orbitStage.clientWidth)) * 100;
        const nextPct = ((startPct + deltaPct) % 100 + 100) % 100;
        syncOrbitProgress(nextPct);
        if (orbitVideo.duration) {
          orbitVideo.currentTime = (nextPct / 100) * orbitVideo.duration;
        }
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        orbitStage.classList.remove('is-dragging');
      };
      orbitStage.addEventListener('pointerup', endDrag);
      orbitStage.addEventListener('pointercancel', endDrag);

      if (orbitToggleBtn) {
        orbitToggleBtn.addEventListener('click', () => {
          if (orbitVideo.paused) {
            orbitVideo.dataset.userPaused = 'false';
            orbitVideo.play().catch(() => {});
            orbitToggleBtn.classList.add('is-active');
            orbitToggleBtn.setAttribute('aria-pressed', 'true');
            orbitToggleBtn.textContent = isEn ? 'Orbiting' : '旋转中';
          } else {
            orbitVideo.dataset.userPaused = 'true';
            orbitVideo.pause();
            orbitToggleBtn.classList.remove('is-active');
            orbitToggleBtn.setAttribute('aria-pressed', 'false');
            orbitToggleBtn.textContent = isEn ? 'Paused' : '已暂停';
          }
        });
      }
    }

    // 6.2 Form 5-State Cinema Stage with Signature Diagonal Wind-Shear Sweep
    const stageWrap = document.querySelector('[data-stage="form"]');
    if (stageWrap) {
      const tabs = Array.from(stageWrap.querySelectorAll('.stage-tab'));
      const layers = Array.from(stageWrap.querySelectorAll('.cinema-stage__layer'));
      const titleEl = stageWrap.querySelector('[data-stage-title]');
      const copyEl = stageWrap.querySelector('[data-stage-copy]');
      let prevLayer = layers.find(l => l.classList.contains('is-active')) || layers[0];

      tabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const target = tab.getAttribute('data-target');
          const nextLayer = layers.find(l => l.getAttribute('data-layer') === target);
          if (!nextLayer || nextLayer === prevLayer) return;

          tabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
          });

          layers.forEach(l => l.classList.remove('is-under', 'is-active'));
          if (prevLayer) prevLayer.classList.add('is-under');
          nextLayer.offsetWidth; // Reflow to trigger diagonal clip-path sweep cleanly
          nextLayer.classList.add('is-active');
          prevLayer = nextLayer;

          if (titleEl && copyEl) {
            titleEl.classList.add('is-swapping');
            copyEl.classList.add('is-swapping');
            setTimeout(() => {
              titleEl.textContent = tab.getAttribute('data-title') || '';
              copyEl.textContent = tab.getAttribute('data-copy') || '';
              titleEl.classList.remove('is-swapping');
              copyEl.classList.remove('is-swapping');
            }, 160);
          }
        });
      });
    }

    // 6.3 Sketch Light-Table
    const sketchTabs = Array.from(document.querySelectorAll('.sketch-tab'));
    const sketchStage = document.getElementById('sketchStage');
    const sketchImg = document.getElementById('sketchImg');
    const sketchTitle = document.getElementById('sketchTitle');
    const sketchDesc = document.getElementById('sketchDesc');
    if (sketchTabs.length && sketchStage && sketchImg) {
      sketchTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          sketchTabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          const src = tab.getAttribute('data-src');
          const alt = tab.getAttribute('data-alt') || '';
          const title = tab.getAttribute('data-title') || '';
          const desc = tab.getAttribute('data-desc') || '';
          const cap = tab.getAttribute('data-cap') || title;

          sketchImg.src = src;
          sketchImg.alt = alt;
          sketchStage.setAttribute('data-lightbox-src', src);
          sketchStage.setAttribute('data-lightbox-alt', alt);
          sketchStage.setAttribute('data-lightbox-cap', cap);
          if (sketchTitle) sketchTitle.textContent = title;
          if (sketchDesc) sketchDesc.textContent = desc;
        });
      });
    }

    // 6.4 Sur Mesure Commission Tabs (100vw Cinema Film Switcher)
    const atelierTabs = Array.from(document.querySelectorAll('[data-atelier-tab]'));
    const atelierPanels = Array.from(document.querySelectorAll('.atelier-panel'));
    if (atelierTabs.length && atelierPanels.length) {
      atelierTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const targetId = 'panel-' + tab.getAttribute('data-atelier-tab');
          atelierTabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          atelierPanels.forEach(panel => {
            const show = panel.id === targetId;
            panel.hidden = !show;
            const vid = panel.querySelector('video');
            if (vid) {
              if (show && !reducedMotion) vid.play().catch(() => {});
              else vid.pause();
            }
          });
        });
      });
    }

    // 6.5 Specifications Filter Ledger
    const specTabs = Array.from(document.querySelectorAll('[data-spec-cat]'));
    const specRows = Array.from(document.querySelectorAll('#specLedger .ledger-item'));
    if (specTabs.length && specRows.length) {
      specTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const cat = tab.getAttribute('data-spec-cat');
          specTabs.forEach(t => {
            const on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          specRows.forEach(row => {
            row.hidden = !(cat === 'all' || row.getAttribute('data-cat') === cat);
          });
        });
      });
    }
  }

  function boot() {
    initPreloader();
    initHeader();
    initOverlays();
    initScrollChoreography();
    initDeferredVideos();
    initInteractions();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
