(() => {
  "use strict";

  const SQFT_PER_CENT = 435.6;
  const M_TO_FT = 3.28084;
  const SETBACK = { front: 10, rear: 5, side: 4 };
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const formatINR = n => "₹" + Math.round(n).toLocaleString("en-IN");

  /* ---------- Cursor-following specular highlight on liquid glass ---------- */
  if (!prefersReducedMotion) {
    document.addEventListener("pointermove", e => {
      const card = e.target.closest(".glass");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    }, { passive: true });
  }

  /* ---------- Button Ripple ---------- */
  document.addEventListener("click", e => {
    const btn = e.target.closest(".btn");
    if (!btn || prefersReducedMotion) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const span = document.createElement("span");
    span.className = "ripple";
    span.style.width = span.style.height = `${size}px`;
    span.style.left = `${e.clientX - rect.left - size / 2}px`;
    span.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(span);
    span.addEventListener("animationend", () => span.remove());
  });

  /* ---------- Scroll Reveal ---------- */
  const reveals = $$(".reveal");
  if (reveals.length) {
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      reveals.forEach(el => el.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.12 });
      reveals.forEach(el => io.observe(el));
    }
  }

  /* ============================================================
     INPUT PAGE: 3-Step Wizard, Live Plot Preview, Sliders, Cards
     ============================================================ */
  const form = $("#estimateForm");
  if (form) {
    const steps = $$(".wizard-step", form);
    const tabs = $$(".step-tab", form);
    const progressFill = $("#progressFill");
    const prevBtn = $("#prevBtn");
    const nextBtn = $("#nextBtn");
    const submitBtn = $("#submitBtn");
    const stepCounter = $("#stepCounter");
    const loadingOverlay = $("#loadingOverlay");
    let currentStep = 1;

    const setErr = (field, msg) => {
      const span = $(`[data-err="${field}"]`, form);
      const input = $(`#${field}`, form);
      if (span) span.textContent = msg || "";
      if (input) input.classList.toggle("is-invalid", Boolean(msg));
    };

    const getValNum = id => {
      const raw = ($(`#${id}`, form)?.value || "").trim();
      if (!raw) return NaN;
      return Number(raw);
    };

    const validateStep = step => {
      let ok = true;
      const fail = (id, msg) => { setErr(id, msg); ok = false; };
      if (step === 1) {
        ["length", "width"].forEach(id => setErr(id, ""));
        const len = getValNum("length");
        const wid = getValNum("width");
        const scale = $("#unit").value === "m" ? M_TO_FT : 1;
        if (!Number.isFinite(len) || len < 1 || len > 1000) fail("length", "Enter a length between 1 and 1000.");
        if (!Number.isFinite(wid) || wid < 1 || wid > 1000) fail("width", "Enter a width between 1 and 1000.");
        if (ok) {
          const maxW = wid * scale - 2 * SETBACK.side;
          const maxD = len * scale - SETBACK.front - SETBACK.rear;
          if (maxW < 12 || maxD < 15) fail("width", "Plot is too small after leaving setbacks around the house.");
        }
      } else if (step === 2) {
        ["area", "floors", "bedrooms", "bathrooms"].forEach(id => setErr(id, ""));
        const area = getValNum("area");
        const floors = getValNum("floors");
        const beds = getValNum("bedrooms");
        const baths = getValNum("bathrooms");
        if (!Number.isFinite(area) || area < 300 || area > 10000) fail("area", "Built-up area must be between 300 and 10,000 sq ft.");
        if (!Number.isInteger(floors) || floors < 1 || floors > 3) fail("floors", "Floors must be an integer from 1 to 3.");
        if (!Number.isInteger(beds) || beds < 1 || beds > 8) fail("bedrooms", "Bedrooms must be an integer from 1 to 8.");
        if (!Number.isInteger(baths) || baths < 1 || baths > 8) fail("bathrooms", "Bathrooms must be an integer from 1 to 8.");
        if (ok) {
          const scale = $("#unit").value === "m" ? M_TO_FT : 1;
          const maxW = getValNum("width") * scale - 2 * SETBACK.side;
          const maxD = getValNum("length") * scale - SETBACK.front - SETBACK.rear;
          const maxFloor = maxW * maxD;
          if (maxFloor > 0 && area / floors > maxFloor) {
            fail("area", `${Math.round(area / floors)} sq ft/floor exceeds plot limit (${Math.floor(maxFloor)} sq ft/floor).`);
          }
        }
      } else if (step === 3) {
        setErr("budget", "");
        const raw = ($("#budget", form)?.value || "").trim();
        if (raw !== "") {
          const b = Number(raw);
          if (!Number.isFinite(b) || b < 0 || b > 1e9) fail("budget", "Enter a valid budget between 0 and 1,000,000,000.");
        }
      }
      return ok;
    };

    const goToStep = n => {
      currentStep = Math.min(3, Math.max(1, n));
      steps.forEach(fs => {
        fs.hidden = Number(fs.dataset.step) !== currentStep;
      });
      tabs.forEach(t => {
        const idx = Number(t.dataset.stepTarget);
        t.classList.toggle("is-active", idx === currentStep);
        t.classList.toggle("is-done", idx < currentStep);
        t.setAttribute("aria-selected", idx === currentStep ? "true" : "false");
      });
      if (progressFill) progressFill.style.transform = `scaleX(${currentStep / 3})`;
      prevBtn.hidden = currentStep === 1;
      nextBtn.hidden = currentStep === 3;
      submitBtn.hidden = currentStep !== 3;
      if (stepCounter) stepCounter.textContent = `Step ${currentStep} of 3`;
    };

    nextBtn.addEventListener("click", () => {
      if (validateStep(currentStep)) goToStep(currentStep + 1);
    });
    prevBtn.addEventListener("click", () => goToStep(currentStep - 1));
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const target = Number(tab.dataset.stepTarget);
        if (target <= currentStep || validateStep(currentStep)) goToStep(target);
      });
    });

    form.addEventListener("submit", e => {
      for (let s = 1; s <= 3; s++) {
        if (!validateStep(s)) {
          e.preventDefault();
          goToStep(s);
          return;
        }
      }
      if (loadingOverlay) loadingOverlay.hidden = false;
    });

    /* Sync paired range sliders & number inputs */
    $$("[data-sync]", form).forEach(range => {
      const num = $(`#${range.dataset.sync}`, form);
      if (!num) return;
      range.addEventListener("input", () => {
        num.value = range.value;
        num.dispatchEvent(new Event("input", { bubbles: true }));
      });
      num.addEventListener("input", () => {
        const val = Number(num.value);
        if (Number.isFinite(val)) {
          const min = Number(range.min);
          const max = Number(range.max);
          range.value = Math.min(max, Math.max(min, val));
        }
      });
    });

    /* Selectable cards visual state */
    $$(".choice-card input[type='radio']", form).forEach(radio => {
      radio.addEventListener("change", () => {
        const group = radio.closest(".card-choices");
        if (!group) return;
        $$(".choice-card", group).forEach(c => c.classList.remove("is-selected"));
        radio.closest(".choice-card").classList.add("is-selected");
      });
    });

    /* Live SVG plot preview + metrics */
    const svg = $("#plotPreviewSvg");
    const pvSqft = $("#pvSqft");
    const pvCents = $("#pvCents");
    const pvMaxFloor = $("#pvMaxFloor");
    const pvPerFloor = $("#pvPerFloor");
    const pvPerFloorChip = $("#pvPerFloorChip");
    const pvStatus = $("#pvStatus");
    const centsOut = $("#cents");

    const svgEl = (tag, attrs = {}) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };

    const updatePreview = () => {
      const unit = $("#unit").value;
      const scale = unit === "m" ? M_TO_FT : 1;
      $$("[data-unit-label]").forEach(el => { el.textContent = unit; });

      const lenFt = getValNum("length") * scale;
      const widFt = getValNum("width") * scale;
      const area = getValNum("area");
      const floors = Math.max(1, getValNum("floors") || 1);

      const validPlot = Number.isFinite(lenFt) && Number.isFinite(widFt) && lenFt > 0 && widFt > 0;
      svg.replaceChildren();

      if (!validPlot) {
        pvSqft.textContent = pvCents.textContent = pvMaxFloor.textContent = "—";
        pvPerFloor.textContent = "—";
        if (centsOut) centsOut.textContent = "";
        return;
      }

      const sqft = lenFt * widFt;
      const cents = sqft / SQFT_PER_CENT;
      const maxW = Math.max(0, widFt - 2 * SETBACK.side);
      const maxD = Math.max(0, lenFt - SETBACK.front - SETBACK.rear);
      const maxFloor = maxW * maxD;
      const perFloor = Number.isFinite(area) && area > 0 ? area / floors : 0;
      const tooSmall = maxW < 12 || maxD < 15;
      const fits = !tooSmall && perFloor <= maxFloor;

      if (centsOut) centsOut.textContent = `Plot area: ${cents.toFixed(2)} cents (${Math.round(sqft).toLocaleString("en-IN")} sq ft)`;
      pvSqft.textContent = `${Math.round(sqft).toLocaleString("en-IN")} sq ft`;
      pvCents.textContent = `${cents.toFixed(2)} cents`;
      pvMaxFloor.textContent = tooSmall ? "Too small" : `${Math.floor(maxFloor).toLocaleString("en-IN")} sq ft`;
      pvPerFloor.textContent = perFloor > 0 ? `${Math.round(perFloor).toLocaleString("en-IN")} sq ft` : "—";
      pvPerFloorChip.classList.toggle("is-bad", perFloor > 0 && !fits);

      pvStatus.textContent = tooSmall
        ? "Plot is too small once setbacks (10 ft front, 5 ft rear, 4 ft sides) are reserved."
        : (perFloor > maxFloor
          ? `Per-floor area (${Math.round(perFloor)} sq ft) exceeds buildable footprint (${Math.floor(maxFloor)} sq ft).`
          : `Fits inside setbacks: 10 ft front, 5 ft rear, 4 ft sides.`);

      /* Fit plot proportionally inside 320×240 SVG */
      const padX = 44, padY = 34;
      const drawW = 320 - padX * 2;
      const drawH = 240 - padY * 2;
      const factor = Math.min(drawW / widFt, drawH / lenFt);
      const pw = widFt * factor;
      const ph = lenFt * factor;
      const ox = (320 - pw) / 2;
      const oy = (240 - ph) / 2;

      // Outer plot boundary
      svg.appendChild(svgEl("rect", {
        x: ox, y: oy, width: pw, height: ph, rx: 3,
        fill: "rgba(34, 211, 238, 0.06)",
        stroke: "rgba(103, 232, 249, 0.72)",
        "stroke-width": 1.6
      }));

      // Road label at bottom (front)
      const roadTxt = svgEl("text", {
        x: 160, y: oy + ph + 20, "text-anchor": "middle",
        fill: "#798ead", "font-size": 10, "font-family": "Inter, sans-serif", "letter-spacing": "0.1em"
      });
      roadTxt.textContent = `ROAD SIDE · ${widFt.toFixed(0)} ft`;
      svg.appendChild(roadTxt);

      // Length label on right
      const lenTxt = svgEl("text", {
        x: ox + pw + 10, y: oy + ph / 2, "text-anchor": "start", "dominant-baseline": "middle",
        fill: "#a6b7d4", "font-size": 10, "font-family": "Inter, sans-serif"
      });
      lenTxt.textContent = `${lenFt.toFixed(0)} ft`;
      svg.appendChild(lenTxt);

      // Buildable setback box
      if (maxW > 0 && maxD > 0) {
        const bx = ox + SETBACK.side * factor;
        const by = oy + SETBACK.rear * factor;
        const bw = maxW * factor;
        const bh = maxD * factor;
        svg.appendChild(svgEl("rect", {
          x: bx, y: by, width: bw, height: bh, rx: 2,
          fill: fits ? "rgba(139, 92, 246, 0.16)" : "rgba(244, 63, 94, 0.18)",
          stroke: fits ? "#a78bfa" : "#fb7185",
          "stroke-width": 1.3,
          "stroke-dasharray": "4 3"
        }));

        // Inner house footprint estimate
        if (perFloor > 0 && !tooSmall) {
          const hw = Math.min(maxW, Math.max(perFloor / maxD, Math.sqrt(perFloor / 1.3)));
          const hd = Math.min(maxD, perFloor / hw);
          const hx = bx + (bw - hw * factor) / 2;
          const hy = by + (bh - hd * factor) / 2;
          svg.appendChild(svgEl("rect", {
            x: hx, y: hy, width: Math.max(2, hw * factor), height: Math.max(2, hd * factor), rx: 2,
            fill: fits ? "rgba(245, 158, 11, 0.22)" : "rgba(244, 63, 94, 0.28)",
            stroke: fits ? "#fbbf24" : "#fb7185",
            "stroke-width": 1.6
          }));
          const label = svgEl("text", {
            x: 160, y: hy + (hd * factor) / 2, "text-anchor": "middle", "dominant-baseline": "middle",
            fill: "#eef4ff", "font-size": 10.5, "font-weight": 600, "font-family": "Space Grotesk, sans-serif"
          });
          label.textContent = `${floors}F · ${Math.round(perFloor)} sf`;
          svg.appendChild(label);
        }
      }
    };

    ["length", "width", "unit", "area", "floors"].forEach(id => {
      const el = $(`#${id}`, form);
      if (el) el.addEventListener("input", updatePreview);
      if (el) el.addEventListener("change", updatePreview);
    });
    updatePreview();

    /* Auto-open the wizard step that matches a server-side error */
    const errBanner = $("#serverErrorBanner");
    if (errBanner) {
      const msg = (errBanner.dataset.error || "").toLowerCase();
      if (/length|width|unit|location|plot|open space/.test(msg)) goToStep(1);
      else if (/area|floor|bedroom|bathroom|fit/.test(msg)) goToStep(2);
      else if (/wall|finish|budget/.test(msg)) goToStep(3);
    }
  }

  /* ============================================================
     RESULTS PAGE: Count-up, Tilt, Charts, Floor Plan, BOQ Table
     ============================================================ */

  /* Count-up INR KPI numbers */
  $$("[data-count-inr]").forEach(el => {
    const target = Number(el.dataset.countInr || 0);
    if (prefersReducedMotion || !target) {
      el.textContent = formatINR(target);
      return;
    }
    const start = performance.now();
    const duration = 950;
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatINR(target * eased);
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = formatINR(target);
    };
    requestAnimationFrame(tick);
  });

  /* Subtle 3D tilt hover on KPI cards */
  if (!prefersReducedMotion) {
    $$("[data-tilt]").forEach(card => {
      card.addEventListener("pointermove", e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--ry", `${(px * 8).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-py * 8).toFixed(2)}deg`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* Budget meter animation */
  const budgetCard = $("[data-budget-ratio]");
  const budgetFill = $("#budgetFill");
  if (budgetCard && budgetFill) {
    const ratio = Math.min(1, Math.max(0, Number(budgetCard.dataset.budgetRatio || 0)));
    requestAnimationFrame(() => {
      budgetFill.style.transform = `scaleX(${ratio})`;
    });
  }

  /* Animated SVG Donut & Stage Bar Chart */
  const chartsSection = $("#chartsSection");
  if (chartsSection) {
    const mat = Number(chartsSection.dataset.material || 0);
    const lab = Number(chartsSection.dataset.labour || 0);
    const oth = Number(chartsSection.dataset.other || 0);
    const total = Math.max(1, mat + lab + oth);
    const circumference = 2 * Math.PI * 72;

    const segments = [
      { id: "donutMat", val: mat, offset: 0 },
      { id: "donutLab", val: lab, offset: mat / total },
      { id: "donutOth", val: oth, offset: (mat + lab) / total },
    ];
    segments.forEach(s => {
      const circle = $(`#${s.id}`);
      if (!circle) return;
      const len = (s.val / total) * circumference;
      circle.setAttribute("stroke-dasharray", `${len} ${circumference}`);
      const finalOffset = -s.offset * circumference;
      if (prefersReducedMotion) {
        circle.setAttribute("stroke-dashoffset", finalOffset);
      } else {
        circle.setAttribute("stroke-dashoffset", circumference);
        requestAnimationFrame(() => {
          circle.setAttribute("stroke-dashoffset", finalOffset);
        });
      }
    });

    /* Aggregate stage totals from materials table */
    const rows = $$("#materialsBody tr");
    const stageMap = new Map();
    rows.forEach(r => {
      const stage = r.dataset.stage;
      const cost = Number(r.dataset.cost || 0);
      stageMap.set(stage, (stageMap.get(stage) || 0) + cost);
    });
    const maxStage = Math.max(1, ...stageMap.values());
    const colors = [
      "linear-gradient(90deg, #22d3ee, #38bdf8)",
      "linear-gradient(90deg, #8b5cf6, #a78bfa)",
      "linear-gradient(90deg, #f59e0b, #fbbf24)",
      "linear-gradient(90deg, #10b981, #34d399)",
      "linear-gradient(90deg, #38bdf8, #818cf8)",
      "linear-gradient(90deg, #ec4899, #f472b6)"
    ];
    const barsEl = $("#stageBars");
    if (barsEl) {
      let i = 0;
      stageMap.forEach((cost, stage) => {
        const row = document.createElement("div");
        row.className = "bar-row";
        const name = document.createElement("span");
        name.className = "bar-name";
        name.textContent = stage;
        const track = document.createElement("div");
        track.className = "bar-track";
        const fill = document.createElement("div");
        fill.className = "bar-fill";
        fill.style.background = colors[i % colors.length];
        const ratio = Math.max(0.03, cost / maxStage);
        fill.style.transform = prefersReducedMotion ? `scaleX(${ratio})` : "scaleX(0)";
        track.appendChild(fill);
        const val = document.createElement("span");
        val.className = "bar-val";
        val.textContent = formatINR(cost);
        row.append(name, track, val);
        barsEl.appendChild(row);
        if (!prefersReducedMotion) {
          const delay = 80 + i * 70;
          setTimeout(() => { fill.style.transform = `scaleX(${ratio})`; }, delay);
        }
        i++;
      });
    }
  }

  /* Floor Plan Tabs, Wall Draw Replay, Zoom, Tooltips & 3D Iso */
  const planStage = $("#planStage");
  if (planStage) {
    const floorTabs = $$("[data-floor-tab]");
    const floorPanels = $$("[data-floor-panel]");
    const isoView = $("#isoView");
    const zoomControls = $("#zoomControls");
    const zoomResetBtn = $("#zoomResetBtn");
    const tooltip = $("#roomTooltip");
    let zoom = 1;

    const applyZoom = () => {
      $$(".plan-zoom-inner", planStage).forEach(el => {
        el.style.transform = `scale(${zoom})`;
      });
      if (zoomResetBtn) zoomResetBtn.textContent = `${Math.round(zoom * 100)}%`;
    };

    floorTabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.floorTab;
        floorTabs.forEach(t => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        if (target === "iso") {
          floorPanels.forEach(p => { p.hidden = true; });
          if (isoView) isoView.hidden = false;
          if (zoomControls) zoomControls.style.opacity = "0.4";
        } else {
          if (isoView) isoView.hidden = true;
          if (zoomControls) zoomControls.style.opacity = "1";
          floorPanels.forEach(p => {
            const match = p.dataset.floorPanel === target;
            p.hidden = !match;
            if (match && !prefersReducedMotion) {
              $$(".room-rect", p).forEach(rect => {
                rect.classList.remove("is-draw");
                void rect.offsetWidth;
                rect.classList.add("is-draw");
              });
            }
          });
        }
        if (tooltip) tooltip.hidden = true;
      });
    });

    $("#zoomInBtn")?.addEventListener("click", () => { zoom = Math.min(2.2, +(zoom + 0.2).toFixed(2)); applyZoom(); });
    $("#zoomOutBtn")?.addEventListener("click", () => { zoom = Math.max(0.7, +(zoom - 0.2).toFixed(2)); applyZoom(); });
    zoomResetBtn?.addEventListener("click", () => { zoom = 1; applyZoom(); });

    /* Room hover & focus tooltips */
    const showTip = (group, clientX, clientY) => {
      if (!tooltip) return;
      const stageRect = planStage.getBoundingClientRect();
      tooltip.innerHTML = "";
      const title = document.createElement("strong");
      title.textContent = `${group.dataset.roomName} · ${group.dataset.roomFloor}`;
      const meta = document.createElement("span");
      meta.textContent = `${group.dataset.roomDims} (${group.dataset.roomArea})`;
      tooltip.append(title, meta);
      tooltip.style.left = `${clientX - stageRect.left}px`;
      tooltip.style.top = `${clientY - stageRect.top}px`;
      tooltip.hidden = false;
    };

    $$(".room-group", planStage).forEach(group => {
      group.addEventListener("pointermove", e => showTip(group, e.clientX, e.clientY));
      group.addEventListener("pointerleave", () => { if (tooltip) tooltip.hidden = true; });
      group.addEventListener("focus", () => {
        const r = group.getBoundingClientRect();
        showTip(group, r.left + r.width / 2, r.top);
      });
      group.addEventListener("blur", () => { if (tooltip) tooltip.hidden = true; });
    });
  }

  /* Materials Table: Stage Filter Chips, Search & Sorting */
  const tbody = $("#materialsBody");
  if (tbody) {
    const allRows = $$("tr", tbody);
    const chipsWrap = $("#stageChips");
    const searchInput = $("#materialSearch");
    const emptyMsg = $("#tableEmpty");
    const sortBtns = $$(".sort-btn");
    let activeStage = "all";
    let sortKey = null;
    let sortDir = 1;

    const uniqueStages = [...new Set(allRows.map(r => r.dataset.stage))];
    uniqueStages.forEach(stage => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.dataset.stage = stage;
      btn.textContent = stage;
      chipsWrap?.appendChild(btn);
    });

    const renderTable = () => {
      const q = (searchInput?.value || "").trim().toLowerCase();
      let list = allRows.filter(r => {
        const stageOk = activeStage === "all" || r.dataset.stage === activeStage;
        const textOk = !q || r.textContent.toLowerCase().includes(q);
        return stageOk && textOk;
      });
      if (sortKey) {
        list = [...list].sort((a, b) => {
          const av = a.dataset[sortKey];
          const bv = b.dataset[sortKey];
          const num = sortKey === "quantity" || sortKey === "cost";
          if (num) return (Number(av) - Number(bv)) * sortDir;
          return av.localeCompare(bv) * sortDir;
        });
      }
      tbody.replaceChildren(...list);
      if (emptyMsg) emptyMsg.hidden = list.length > 0;
    };

    chipsWrap?.addEventListener("click", e => {
      const btn = e.target.closest(".chip-btn");
      if (!btn) return;
      activeStage = btn.dataset.stage;
      $$(".chip-btn", chipsWrap).forEach(b => b.classList.toggle("is-active", b === btn));
      renderTable();
    });

    searchInput?.addEventListener("input", renderTable);

    sortBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sort;
        if (sortKey === key) sortDir *= -1;
        else { sortKey = key; sortDir = key === "cost" || key === "quantity" ? -1 : 1; }
        sortBtns.forEach(b => {
          b.classList.toggle("is-sorted", b === btn);
          const ind = $(".sort-ind", b);
          if (ind) ind.textContent = b === btn ? (sortDir === 1 ? "↑" : "↓") : "↕";
        });
        renderTable();
      });
    });
  }
})();
