/* G0841 Isotope Commutator — Precision Interactive SVG Renderer */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function createDefs(svg) {
    const defs = el("defs", null, svg);

    const bgGrad = el(
      "radialGradient",
      { id: "chamber-core-glow", cx: "50%", cy: "50%", r: "50%" },
      defs
    );
    el("stop", { offset: "0%", "stop-color": "#38bdf8", "stop-opacity": "0.14" }, bgGrad);
    el("stop", { offset: "100%", "stop-color": "#38bdf8", "stop-opacity": "0" }, bgGrad);

    const gridPat = el(
      "pattern",
      { id: "bench-ticks", width: "30", height: "30", patternUnits: "userSpaceOnUse" },
      defs
    );
    el("circle", { cx: "15", cy: "15", r: "0.9", fill: "#284056", opacity: "0.55" }, gridPat);
  }

  function renderLevel(svg, level, state, options, handlers) {
    const showTarget = options.showTarget !== false;
    const previewOpId = options.previewOpId || null;
    const hintOpId = options.hintOpId || null;
    const solved = Boolean(options.solved);

    svg.innerHTML = "";
    createDefs(svg);

    const previewOp = previewOpId
      ? level.operators.find(function (op) { return op.id === previewOpId; })
      : null;
    const affectedIds = previewOp
      ? new Set(G0841.engine.getAffectedChambers(previewOp))
      : new Set();

    // Subtle calibration plate background & futuristic cyclotron Dee arcs
    const bgGroup = el("g", { class: "svg-layer-bg" }, svg);
    el("rect", { x: 8, y: 8, width: 584, height: 584, rx: 16, fill: "url(#bench-ticks)" }, bgGroup);
    el("circle", { cx: 300, cy: 300, r: 256, fill: "url(#chamber-core-glow)" }, bgGroup);
    // Cyclotron Dee-electrode atmospheric arcs
    el("path", { d: "M 294 62 A 238 238 0 0 0 294 538 Z", class: "svg-dee-arc" }, bgGroup);
    el("path", { d: "M 306 62 A 238 238 0 0 1 306 538 Z", class: "svg-dee-arc" }, bgGroup);
    el("circle", { cx: 300, cy: 300, r: 244, class: "svg-flux-ring" }, bgGroup);
    el("line", { x1: 300, y1: 28, x2: 300, y2: 572, stroke: "#182838", "stroke-width": 1 }, bgGroup);
    el("line", { x1: 28, y1: 300, x2: 572, y2: 300, stroke: "#182838", "stroke-width": 1 }, bgGroup);
    el(
      "circle",
      { cx: 300, cy: 300, r: 262, fill: "none", stroke: "#1d3043", "stroke-width": 1, "stroke-dasharray": "4 8" },
      bgGroup
    );

    // Degree tick marks around outer bezel
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = deg % 45 === 0;
      const r1 = major ? 250 : 255;
      const r2 = 262;
      el(
        "line",
        {
          x1: 300 + r1 * Math.cos(rad),
          y1: 300 + r1 * Math.sin(rad),
          x2: 300 + r2 * Math.cos(rad),
          y2: 300 + r2 * Math.sin(rad),
          stroke: major ? "#35536f" : "#22364a",
          "stroke-width": major ? 1.6 : 1,
        },
        bgGroup
      );
    }

    // Visual rings
    const ringGroup = el("g", { class: "svg-layer-rings" }, svg);
    level.rings.forEach(function (ring) {
      const isHighlighted = previewOp && previewOp.kind === "rotate" && previewOp.ring === ring.id;
      const hintOp = hintOpId
        ? level.operators.find(function (op) { return op.id === hintOpId; })
        : null;
      const isHinted = hintOp && hintOp.kind === "rotate" && hintOp.ring === ring.id;

      el("circle", { cx: ring.cx, cy: ring.cy, r: ring.r, class: "svg-ring-track" }, ringGroup);
      el(
        "circle",
        {
          cx: ring.cx,
          cy: ring.cy,
          r: ring.r,
          class:
            "svg-ring-wire" +
            (isHighlighted ? " is-highlighted" : "") +
            (isHinted ? " is-hinted" : ""),
        },
        ringGroup
      );
    });

    // Bridge / Cross / Radial swap operators
    const bridgeGroup = el("g", { class: "svg-layer-bridges" }, svg);
    level.operators.forEach(function (op) {
      if (op.kind === "rotate" || !op.pairs || !op.pairs.length) return;
      const pair = op.pairs[0];
      const cA = level.chambers[pair[0]];
      const cB = level.chambers[pair[1]];
      if (!cA || !cB) return;

      const isCross = op.kind === "cross";
      const isRadial = op.kind === "radial";
      const isHighlighted = previewOpId === op.id;
      const isHinted = hintOpId === op.id;

      const g = el(
        "g",
        {
          class:
            "svg-bridge-group" +
            (isCross ? " bridge-cross" : "") +
            (isRadial ? " bridge-radial" : "") +
            (isHighlighted ? " is-highlighted" : "") +
            (isHinted ? " is-hinted" : ""),
          role: "button",
          tabindex: "0",
          "aria-label": op.label + ": " + op.desc,
        },
        bridgeGroup
      );

      el("line", { x1: cA.x, y1: cA.y, x2: cB.x, y2: cB.y, class: "svg-bridge-line" }, g);
      el("line", { x1: cA.x, y1: cA.y, x2: cB.x, y2: cB.y, class: "svg-bridge-core" }, g);

      const mx = (cA.x + cB.x) / 2;
      const my = (cA.y + cB.y) / 2 + (op.ui && op.ui.offsetY ? op.ui.offsetY : 0);

      const pill = el("g", { class: "svg-bridge-pill" }, g);
      const pillText = (op.ui && op.ui.pillText) || op.label;
      const pillW = Math.max(54, pillText.length * 7.2 + 16);
      el(
        "rect",
        { x: mx - pillW / 2, y: my - 11, width: pillW, height: 22, rx: 11 },
        pill
      );
      const t = el("text", { x: mx, y: my + 3.5, "text-anchor": "middle" }, pill);
      t.textContent = pillText;

      bindInteractive(g, op.id, handlers);
    });

    // Rotary controls on board
    const rotorGroup = el("g", { class: "svg-layer-rotors" }, svg);
    // Center cyclotron core readout
    const alignedCount = G0841.engine.countAligned(state, level.target);
    const corePct = Math.round((alignedCount / level.target.length) * 100);
    el(
      "circle",
      {
        cx: 300,
        cy: 300,
        r: 25,
        fill: "#0c1723",
        stroke: solved ? "#34d399" : "#2f5777",
        "stroke-width": 1.8,
      },
      rotorGroup
    );
    const coreTxt = el(
      "text",
      {
        x: 300,
        y: 298,
        "text-anchor": "middle",
        fill: solved ? "#6ee7b7" : "#7dd3fc",
        "font-family": "var(--font-mono)",
        "font-size": 7.5,
        "font-weight": 700,
        "letter-spacing": "0.08em",
      },
      rotorGroup
    );
    coreTxt.textContent = "G0841";
    const coreSub = el(
      "text",
      {
        x: 300,
        y: 309,
        "text-anchor": "middle",
        fill: solved ? "#34d399" : "#98aec3",
        "font-family": "var(--font-mono)",
        "font-size": 8,
        "font-weight": 700,
      },
      rotorGroup
    );
    coreSub.textContent = corePct + "%";

    level.operators.forEach(function (op) {
      if (op.kind !== "rotate" || !op.ui) return;
      const isHighlighted = previewOpId === op.id;
      const isHinted = hintOpId === op.id;

      const g = el(
        "g",
        {
          class:
            "svg-rotor-btn" +
            (isHighlighted ? " is-highlighted" : "") +
            (isHinted ? " is-hinted" : ""),
          role: "button",
          tabindex: "0",
          "aria-label": op.label + ": " + op.desc,
        },
        rotorGroup
      );

      const label = op.ui.text || op.label;
      const w = Math.max(58, label.length * 7.6 + 16);
      el("rect", { x: op.ui.x - w / 2, y: op.ui.y - 14, width: w, height: 28, rx: 14 }, g);
      const t = el("text", { x: op.ui.x, y: op.ui.y + 4, "text-anchor": "middle" }, g);
      t.textContent = label;

      bindInteractive(g, op.id, handlers);
    });

    // Chambers & Active Isotope Capsules
    const chamberGroup = el(
      "g",
      { class: "svg-layer-chambers" + (solved ? " svg-solved-flash" : "") },
      svg
    );

    const chamberRadius = level.chambers.length >= 8 ? 33 : 38;

    level.chambers.forEach(function (ch, idx) {
      const currentIsoId = state[idx];
      const targetIsoId = level.target[idx];
      const iso = G0841.ISOTOPES[currentIsoId];
      const targetIso = G0841.ISOTOPES[targetIsoId];
      const locked = currentIsoId === targetIsoId;
      const preview = affectedIds.has(idx);

      const g = el(
        "g",
        {
          class:
            "svg-chamber" +
            (locked ? " is-locked" : "") +
            (preview ? " is-preview" : ""),
          transform: "translate(" + ch.x + ", " + ch.y + ")",
        },
        chamberGroup
      );

      // Outer collector socket collar
      el("circle", { cx: 0, cy: 0, r: chamberRadius + 6, class: "svg-chamber-socket" }, g);

      // Target color ring indicator inside collar
      el(
        "circle",
        {
          cx: 0,
          cy: 0,
          r: chamberRadius + 1,
          fill: "none",
          stroke: targetIso ? targetIso.stroke : "#475569",
          "stroke-width": 2,
          "stroke-dasharray": locked ? "none" : "5 4",
          opacity: locked ? "0.9" : "0.65",
        },
        g
      );

      // Active Isotope Capsule
      const cap = el("g", { class: "svg-capsule" }, g);
      const capR = chamberRadius - 6;

      el(
        "circle",
        {
          cx: 0,
          cy: 0,
          r: capR,
          fill: iso ? iso.color : "#334155",
          "fill-opacity": "0.24",
          stroke: iso ? iso.stroke : "#94a3b8",
          "stroke-width": 2.2,
        },
        cap
      );
      el(
        "circle",
        {
          cx: 0,
          cy: 0,
          r: capR - 5,
          fill: iso ? iso.color : "#334155",
          "fill-opacity": "0.55",
        },
        cap
      );

      const sym = el(
        "text",
        { x: 0, y: 2, "text-anchor": "middle", class: "svg-capsule-symbol" },
        cap
      );
      sym.textContent = iso ? iso.symbol : currentIsoId;

      const mass = el(
        "text",
        { x: 0, y: 14, "text-anchor": "middle", class: "svg-capsule-mass" },
        cap
      );
      mass.textContent = iso ? "A=" + iso.mass : "";

      // Target label badge below chamber
      if (showTarget) {
        const tagY = chamberRadius + 17;
        const tag = el("g", { class: "svg-chamber-target-tag" }, g);
        const tagText = locked ? "LOCK " + targetIsoId : "REQ " + targetIsoId;
        const tw = Math.max(52, tagText.length * 5.6 + 10);
        el("rect", { x: -tw / 2, y: tagY - 8, width: tw, height: 15, rx: 4 }, tag);
        const tt = el("text", { x: 0, y: tagY + 2.5, "text-anchor": "middle" }, tag);
        tt.textContent = tagText;
      }

      // Small chamber index above socket
      const idxTxt = el(
        "text",
        { x: 0, y: -(chamberRadius + 11), "text-anchor": "middle", class: "svg-chamber-index" },
        g
      );
      idxTxt.textContent = ch.label;
    });
  }

  function bindInteractive(node, opId, handlers) {
    node.addEventListener("click", function () {
      if (handlers.onApply) handlers.onApply(opId);
    });
    node.addEventListener("mouseenter", function () {
      if (handlers.onHover) handlers.onHover(opId);
    });
    node.addEventListener("mouseleave", function () {
      if (handlers.onHover) handlers.onHover(null);
    });
    node.addEventListener("keydown", function (evt) {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        if (handlers.onApply) handlers.onApply(opId);
      }
    });
  }

  G0841.renderer = {
    renderLevel: renderLevel,
  };
})(window);
