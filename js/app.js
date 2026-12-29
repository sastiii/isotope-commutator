/* G0841 Isotope Commutator — Main Application Controller */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});
  const STORAGE_KEY = "g0841_isotope_commutator_progress_v1";

  const dom = {};
  const appState = {
    view: "start", // 'start' | 'levels' | 'game'
    levelIndex: 0,
    level: null,
    chambers: [],
    history: [],
    moves: 0,
    solved: false,
    decayed: false,
    brushMode: "high", // 'high' | 'zero'
    dcBreakerOpen: false,
    visitedDests: {},
    destSyncRemaining: 0,
    halfLifeTotal: 90,
    halfLifeRemaining: 90,
    lastDecayWarnSec: 0,
    lastTickMs: 0,
    showTarget: true,
    previewOpId: null,
    hintOpId: null,
    timerRunning: false,
    startTimeMs: 0,
    elapsedMs: 0,
    timerFrame: null,
    logs: [],
    lastOpLabel: "NONE",
    player: null,
    progress: {},
  };

  function cacheDom() {
    dom.hudTelemetry = document.getElementById("hud-telemetry");
    dom.hudLevelNum = document.getElementById("hud-level-num");
    dom.hudLevelPips = document.getElementById("hud-level-pips");
    dom.hudLevelCode = document.getElementById("hud-level-code");
    dom.hudAligned = document.getElementById("hud-aligned");
    dom.hudMoves = document.getElementById("hud-moves");
    dom.hudTimer = document.getElementById("hud-timer");
    dom.hudBrushPill = document.getElementById("hud-brush-pill");
    dom.hudBrushText = document.getElementById("hud-brush-text");
    dom.hudDcPill = document.getElementById("hud-dc-pill");
    dom.hudDcText = document.getElementById("hud-dc-text");
    dom.hudStealthPill = document.getElementById("hud-stealth-pill");
    dom.hudStealthText = document.getElementById("hud-stealth-text");
    dom.hudStatusPill = document.getElementById("hud-status-pill");
    dom.hudStatusLed = document.getElementById("hud-status-led");
    dom.hudStatusText = document.getElementById("hud-status-text");

    dom.btnHome = document.getElementById("btn-home");
    dom.btnSound = document.getElementById("btn-sound");
    dom.soundIcon = document.getElementById("sound-icon");
    dom.btnHelp = document.getElementById("btn-help");

    dom.viewStart = document.getElementById("view-start");
    dom.viewLevels = document.getElementById("view-levels");
    dom.viewGame = document.getElementById("view-game");
    dom.btnStartPlay = document.getElementById("btn-start-play");
    dom.btnStartLevels = document.getElementById("btn-start-levels");
    dom.btnStartInstructions = document.getElementById("btn-start-instructions");
    dom.startProgressPill = document.getElementById("start-progress-pill");
    dom.startClearedVal = document.getElementById("start-cleared-val");
    dom.btnLevelsBack = document.getElementById("btn-levels-back");
    dom.levelCardGrid = document.getElementById("level-card-grid");
    dom.menuProgressSummary = document.getElementById("menu-progress-summary");

    dom.benchLevelBadge = document.getElementById("bench-level-badge");
    dom.benchLevelTitle = document.getElementById("bench-level-title");
    dom.toggleTargetOverlay = document.getElementById("toggle-target-overlay");
    dom.btnHint = document.getElementById("btn-hint");
    dom.commutatorCanvas = document.getElementById("cyclotron-canvas");
    dom.alignmentPct = document.getElementById("alignment-pct");
    dom.alignmentFill = document.getElementById("alignment-fill");

    dom.consoleParPill = document.getElementById("console-par-pill");
    dom.objectiveStateBadge = document.getElementById("objective-state-badge");
    dom.consoleBrief = document.getElementById("console-brief");
    dom.tutorialGuideBox = document.getElementById("tutorial-guide-box");
    dom.tutorialStepTag = document.getElementById("tutorial-step-tag");
    dom.tutorialStepText = document.getElementById("tutorial-step-text");
    dom.isotopeLegend = document.getElementById("isotope-legend");
    dom.operatorDeck = document.getElementById("operator-deck");
    dom.btnBrushHigh = document.getElementById("btn-brush-high");
    dom.btnBrushZero = document.getElementById("btn-brush-zero");
    dom.btnUndo = document.getElementById("btn-undo");
    dom.btnReset = document.getElementById("btn-reset");
    dom.btnLevels = document.getElementById("btn-levels");
    dom.statusModeTag = document.getElementById("status-mode-tag");
    dom.statusHalfLife = document.getElementById("status-halflife");
    dom.statusHalfLifeBar = document.getElementById("status-halflife-bar");
    dom.statusDecayRate = document.getElementById("status-decay-rate");
    dom.statusDcFlow = document.getElementById("status-dc-flow");
    dom.statusStealth = document.getElementById("status-stealth");
    dom.statusHazards = document.getElementById("status-hazards");
    dom.statusStability = document.getElementById("status-stability");
    dom.statusStabilityBar = document.getElementById("status-stability-bar");
    dom.statusContainment = document.getElementById("status-containment");
    dom.statusEfficiency = document.getElementById("status-efficiency");
    dom.statusLastOp = document.getElementById("status-last-op");
    dom.statusParDelta = document.getElementById("status-par-delta");
    dom.operationLog = document.getElementById("operation-log");
    dom.logCount = document.getElementById("log-count");

    dom.modalComplete = document.getElementById("modal-complete");
    dom.completeTitle = document.getElementById("complete-title");
    dom.completeSubtitle = document.getElementById("complete-subtitle");
    dom.completeStars = document.getElementById("complete-stars");
    dom.completeOps = document.getElementById("complete-ops");
    dom.completeTime = document.getElementById("complete-time");
    dom.completeGrade = document.getElementById("complete-grade");
    dom.btnCompleteReplay = document.getElementById("btn-complete-replay");
    dom.btnCompleteMenu = document.getElementById("btn-complete-menu");
    dom.btnCompleteNext = document.getElementById("btn-complete-next");

    dom.modalHelp = document.getElementById("modal-help");
    dom.btnCloseHelp = document.getElementById("btn-close-help");
    dom.btnHelpOk = document.getElementById("btn-help-ok");
  }

  function loadProgress() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      appState.progress = raw ? JSON.parse(raw) : {};
    } catch (_e) {
      appState.progress = {};
    }
  }

  function saveProgress() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.progress));
    } catch (_e) {
      // ignore storage quota errors
    }
  }

  function formatTime(ms) {
    const totalSec = Math.max(0, ms) / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = Math.floor(totalSec % 60);
    const tenths = Math.floor((totalSec * 10) % 10);
    return (
      String(mins).padStart(2, "0") +
      ":" +
      String(secs).padStart(2, "0") +
      "." +
      tenths
    );
  }

  function startTimer() {
    if (appState.timerRunning) return;
    appState.timerRunning = true;
    appState.startTimeMs = performance.now() - appState.elapsedMs;
    appState.lastTickMs = performance.now();
    const tick = function (now) {
      if (!appState.timerRunning) return;
      const dtSec = Math.min(0.1, Math.max(0, (now - appState.lastTickMs) / 1000));
      appState.lastTickMs = now;
      appState.elapsedMs = now - appState.startTimeMs;
      dom.hudTimer.textContent = formatTime(appState.elapsedMs);

      // Update live Half-Life decay based on brush contact state & aligned locks
      if (appState.level && !appState.solved && !appState.decayed) {
        const aligned = G0841.engine.countAligned(appState.chambers, appState.level.target);
        const rate = G0841.engine.getHalfLifeDecayRate(
          appState.brushMode,
          aligned,
          appState.level.target.length
        );
        appState.halfLifeRemaining = Math.max(0, appState.halfLifeRemaining - dtSec * rate);
        updateHalfLifeHud(rate);

        const pct = appState.halfLifeRemaining / Math.max(1, appState.halfLifeTotal);
        if (pct < 0.25 && appState.halfLifeRemaining > 0 && now - appState.lastDecayWarnSec > 1600) {
          G0841.audio.playDecayAlert();
          appState.lastDecayWarnSec = now;
        }
        if (appState.halfLifeRemaining <= 0) {
          handleDecayFailure();
          return;
        }

        // Check physical destination pad(s) completion (Level 1 single or Level 2 dual)
        const destList = Array.isArray(appState.level.destinations)
          ? appState.level.destinations
          : appState.level.destination
          ? [appState.level.destination]
          : [];
        if (
          destList.length &&
          appState.player &&
          aligned === appState.level.target.length &&
          isDcActive()
        ) {
          let allVisited = true;
          let anyVisited = false;
          for (let i = 0; i < destList.length; i++) {
            const d = destList[i];
            if (Math.hypot(appState.player.x - d.x, appState.player.y - d.y) <= d.r + 4) {
              if (!appState.visitedDests[d.label]) {
                appState.visitedDests[d.label] = true;
                if (appState.level.destSyncWindowSec && appState.destSyncRemaining <= 0) {
                  appState.destSyncRemaining = appState.level.destSyncWindowSec;
                }
                G0841.audio.playLock();
                addLog("Destination locked: " + d.label, "ok");
              }
            }
            if (appState.visitedDests[d.label]) anyVisited = true;
            else allVisited = false;
          }
          if (allVisited) {
            handleLevelComplete();
            return;
          }
          if (anyVisited && appState.level.destSyncWindowSec) {
            appState.destSyncRemaining = Math.max(0, appState.destSyncRemaining - dtSec);
            if (appState.destSyncRemaining <= 0) {
              appState.visitedDests = {};
              G0841.audio.playDcTrip();
              addLog("SYNC WINDOW EXPIRED — coordinate both targets within " + appState.level.destSyncWindowSec + "s!", "hint");
            }
          }
        }
      }

      if (appState.player && dom.hudStealthPill && dom.hudStealthText) {
        const stOn = appState.player.stealthActive;
        const pctSt = Math.round(appState.player.stealthEnergy);
        dom.hudStealthPill.classList.toggle("is-stealth", stOn);
        dom.hudStealthText.textContent = (stOn ? "STEALTH ON " : "STEALTH ") + pctSt + "%";
        if (dom.statusStealth) {
          dom.statusStealth.textContent = (stOn ? "ACTIVE " : "") + pctSt + "%";
          dom.statusStealth.className = stOn ? "accent-amber" : "accent-cyan";
        }
        if (dom.statusHazards) {
          const solidCount = appState.player.hazardNodes.filter(function (n) {
            return n.age >= n.solidAt;
          }).length;
          dom.statusHazards.textContent = String(solidCount);
        }
      }

      appState.timerFrame = requestAnimationFrame(tick);
    };
    appState.timerFrame = requestAnimationFrame(tick);
  }

  function updateHalfLifeHud(rate) {
    const pct = Math.max(
      0,
      Math.min(100, (appState.halfLifeRemaining / Math.max(1, appState.halfLifeTotal)) * 100)
    );
    if (dom.statusHalfLife) {
      dom.statusHalfLife.textContent = appState.halfLifeRemaining.toFixed(1) + "s";
      dom.statusHalfLife.className =
        "status-tile-val " + (pct < 25 ? "accent-amber" : "accent-teal");
    }
    if (dom.statusHalfLifeBar) {
      dom.statusHalfLifeBar.style.width = pct.toFixed(1) + "%";
      dom.statusHalfLifeBar.classList.toggle("is-warn", pct < 50 && pct >= 25);
      dom.statusHalfLifeBar.classList.toggle("is-danger", pct < 25);
    }
    if (dom.statusDecayRate && rate != null) {
      dom.statusDecayRate.textContent = rate.toFixed(2) + "×";
      dom.statusDecayRate.className =
        "status-tile-val " + (appState.brushMode === "zero" ? "accent-cyan" : "accent-amber");
    }
  }

  function stopTimer() {
    appState.timerRunning = false;
    if (appState.timerFrame) {
      cancelAnimationFrame(appState.timerFrame);
      appState.timerFrame = null;
    }
  }

  function resetTimer() {
    stopTimer();
    appState.elapsedMs = 0;
    dom.hudTimer.textContent = "00:00.0";
  }

  function addLog(message, tone) {
    const entry = {
      time: formatTime(appState.elapsedMs),
      message: message,
      tone: tone || "normal",
    };
    appState.logs.unshift(entry);
    if (appState.logs.length > 40) appState.logs.pop();
    renderLog();
  }

  function renderLog() {
    dom.operationLog.innerHTML = "";
    appState.logs.forEach(function (entry) {
      const li = document.createElement("li");
      li.className = "log-entry log-" + entry.tone;
      const t = document.createElement("span");
      t.className = "log-time";
      t.textContent = "[" + entry.time + "]";
      const msg = document.createElement("span");
      msg.textContent = entry.message;
      li.appendChild(t);
      li.appendChild(msg);
      dom.operationLog.appendChild(li);
    });
    dom.logCount.textContent =
      appState.logs.length + (appState.logs.length === 1 ? " entry" : " entries");
  }

  function isLevelUnlocked(index) {
    if (index <= 0) return true;
    const prev = G0841.LEVELS[index - 1];
    return Boolean(prev && appState.progress[prev.code]);
  }

  function renderMenuCards() {
    dom.levelCardGrid.innerHTML = "";
    let completedCount = 0;

    G0841.LEVELS.forEach(function (lvl, idx) {
      const record = appState.progress[lvl.code];
      const unlocked = isLevelUnlocked(idx);
      if (record) completedCount++;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card panel" + (unlocked ? "" : " is-locked");
      card.disabled = !unlocked;

      const badgeClass =
        lvl.difficultyTone === "teal"
          ? "badge-teal"
          : lvl.difficultyTone === "amber"
          ? "badge-amber"
          : "badge-cyan";

      const starsHtml = record
        ? "★".repeat(record.stars) + "☆".repeat(3 - record.stars)
        : unlocked
        ? "☆☆☆"
        : "LOCKED";

      const metaLeft = unlocked
        ? lvl.chambers.length + " CHAMBERS &bull; PAR " + lvl.par
        : "COMPLETE " + G0841.LEVELS[idx - 1].code + " TO UNLOCK";

      card.innerHTML =
        '<div class="level-card-top">' +
        '<span class="badge ' + badgeClass + '">' + lvl.code + "</span>" +
        '<span class="badge badge-slate">' + (unlocked ? lvl.difficulty : "Locked") + "</span>" +
        "</div>" +
        '<h3 class="level-card-title">' + lvl.title + "</h3>" +
        '<p class="level-card-desc">' + lvl.shortDesc + "</p>" +
        '<div class="level-card-meta">' +
        "<span>" + metaLeft + "</span>" +
        '<span class="level-card-stars" title="Best rating">' + starsHtml + "</span>" +
        "</div>";

      if (unlocked) {
        card.addEventListener("click", function () {
          G0841.audio.playClick();
          loadLevel(idx);
        });
      }

      dom.levelCardGrid.appendChild(card);
    });

    const summaryText = completedCount + " / " + G0841.LEVELS.length;
    dom.menuProgressSummary.textContent = summaryText + " Complete";
    if (dom.startProgressPill) dom.startProgressPill.textContent = summaryText;
    if (dom.startClearedVal) dom.startClearedVal.textContent = summaryText;
  }

  function setBodyMode(mode) {
    document.body.classList.remove("mode-start", "mode-levels", "mode-game");
    document.body.classList.add("mode-" + mode);
  }

  function showStart() {
    stopTimer();
    closeModals();
    if (appState.player && G0841.player) G0841.player.clearKeys(appState.player);
    appState.view = "start";
    setBodyMode("start");
    dom.viewStart.classList.remove("hidden");
    dom.viewLevels.classList.add("hidden");
    dom.viewGame.classList.add("hidden");
    dom.hudTelemetry.classList.add("hidden");
    renderMenuCards();
  }

  function showLevels() {
    stopTimer();
    closeModals();
    if (appState.player && G0841.player) G0841.player.clearKeys(appState.player);
    appState.view = "levels";
    setBodyMode("levels");
    dom.viewStart.classList.add("hidden");
    dom.viewLevels.classList.remove("hidden");
    dom.viewGame.classList.add("hidden");
    dom.hudTelemetry.classList.add("hidden");
    renderMenuCards();
  }

  function getNextPlayableLevelIndex() {
    for (let i = 0; i < G0841.LEVELS.length; i++) {
      if (isLevelUnlocked(i) && !appState.progress[G0841.LEVELS[i].code]) return i;
    }
    return 0;
  }

  function loadLevel(index) {
    const lvl = G0841.LEVELS[index];
    if (!lvl || !isLevelUnlocked(index)) return;

    closeModals();
    appState.view = "game";
    setBodyMode("game");
    appState.levelIndex = index;
    appState.level = lvl;
    appState.chambers = G0841.engine.cloneState(lvl.initial);
    appState.history = [];
    appState.moves = 0;
    appState.solved = false;
    appState.decayed = false;
    appState.brushMode = "high";
    appState.dcBreakerOpen = false;
    appState.visitedDests = {};
    appState.destSyncRemaining = 0;
    appState.halfLifeTotal = lvl.halfLifeSec || 90;
    appState.halfLifeRemaining = appState.halfLifeTotal;
    appState.lastDecayWarnSec = 0;
    appState.previewOpId = null;
    appState.hintOpId = null;
    appState.lastOpLabel = "NONE";
    appState.logs = [];
    if (G0841.player) {
      if (!appState.player) {
        appState.player = G0841.player.createPlayer(lvl.spawn);
      } else {
        G0841.player.resetPlayer(appState.player, lvl.spawn);
      }
      G0841.player.setBrushMode(appState.player, "high");
    }
    syncBrushUi();
    resetTimer();

    dom.viewStart.classList.add("hidden");
    dom.viewLevels.classList.add("hidden");
    dom.viewGame.classList.remove("hidden");
    dom.hudTelemetry.classList.remove("hidden");

    if (dom.hudLevelNum) dom.hudLevelNum.textContent = String(lvl.id).padStart(2, "0");
    renderLevelPips(index);
    dom.hudLevelCode.textContent = lvl.code;
    dom.benchLevelBadge.textContent = "LVL 0" + lvl.id;
    dom.benchLevelTitle.textContent = lvl.title;
    dom.consoleParPill.textContent = "Par: " + lvl.par;
    dom.consoleBrief.textContent = lvl.brief;

    renderLegend(lvl);
    renderOperatorDeck(lvl);
    addLog("Protocol " + lvl.code + " initialized (" + lvl.chambers.length + " chambers).", "info");
    updateHudAndBoard();
  }

  function renderLevelPips(activeIdx) {
    if (!dom.hudLevelPips) return;
    dom.hudLevelPips.innerHTML = "";
    G0841.LEVELS.forEach(function (item, idx) {
      const pip = document.createElement("span");
      const done = Boolean(appState.progress[item.code]);
      pip.className =
        "hud-pip" +
        (idx === activeIdx ? " is-current" : done ? " is-done" : "");
      dom.hudLevelPips.appendChild(pip);
    });
  }

  function renderLegend(lvl) {
    dom.isotopeLegend.innerHTML = "";
    lvl.target.forEach(function (isoId, idx) {
      const ch = lvl.chambers[idx];
      const iso = G0841.ISOTOPES[isoId];
      const locked = appState.chambers[idx] === isoId;

      const chip = document.createElement("div");
      chip.className = "target-chip" + (locked ? " is-locked" : "");

      const left = document.createElement("div");
      left.className = "target-chip-left";

      const dot = document.createElement("span");
      dot.className = "legend-dot";
      dot.style.background = iso ? iso.stroke : "#94a3b8";

      const slot = document.createElement("span");
      slot.className = "target-chip-slot";
      slot.textContent = (ch ? ch.label : "C" + (idx + 1)).replace("-", "") + ":";

      const code = document.createElement("span");
      code.className = "target-chip-iso";
      code.textContent = isoId;

      const state = document.createElement("span");
      state.className = "target-chip-state";
      state.textContent = locked ? "✓" : "○";

      left.appendChild(dot);
      left.appendChild(slot);
      left.appendChild(code);
      chip.appendChild(left);
      chip.appendChild(state);
      dom.isotopeLegend.appendChild(chip);
    });
  }

  function renderOperatorDeck(lvl) {
    dom.operatorDeck.innerHTML = "";
    lvl.operators.forEach(function (op) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "op-btn op-btn-" + op.kind;
      btn.dataset.opId = op.id;
      btn.innerHTML =
        '<div class="op-btn-top">' +
        '<span class="op-btn-label">' + op.label + "</span>" +
        "<kbd>" + op.key + "</kbd>" +
        "</div>" +
        '<span class="op-btn-desc">' + op.desc + "</span>";

      btn.addEventListener("click", function () {
        applyOperatorById(op.id);
      });
      btn.addEventListener("mouseenter", function () {
        setPreviewOp(op.id);
      });
      btn.addEventListener("mouseleave", function () {
        setPreviewOp(null);
      });

      dom.operatorDeck.appendChild(btn);
    });
  }

  function syncOperatorButtonStates() {
    const buttons = dom.operatorDeck.querySelectorAll(".op-btn");
    buttons.forEach(function (btn) {
      const id = btn.dataset.opId;
      btn.classList.toggle("is-active-preview", id === appState.previewOpId);
      btn.classList.toggle("is-hinted", id === appState.hintOpId);
    });
  }

  function setPreviewOp(opId) {
    if (appState.previewOpId === opId) return;
    appState.previewOpId = opId;
    syncOperatorButtonStates();
    drawBoard();
  }

  function isDcActive() {
    return appState.brushMode === "high" && !appState.dcBreakerOpen;
  }

  function updateTutorialGuide(lvl, aligned, total) {
    if (!dom.tutorialGuideBox) return;
    if (!lvl) {
      dom.tutorialGuideBox.classList.add("hidden");
      return;
    }

    // Show live multi-zone destination pad indicators for Levels 2 & 3
    if (!lvl.isTutorial && Array.isArray(lvl.destinations) && lvl.destinations.length) {
      dom.tutorialGuideBox.classList.remove("hidden");
      const padStatus = lvl.destinations
        .map(function (d) {
          return d.label + (appState.visitedDests[d.label] ? " ✓" : " ○");
        })
        .join(" | ");
      if (aligned < total) {
        dom.tutorialStepTag.textContent = "OBJECTIVE";
        dom.tutorialStepText.textContent =
          "Align all " + total + " chambers, keep DC ACTIVE, then lock: " + padStatus;
      } else if (!isDcActive()) {
        dom.tutorialStepTag.textContent = "DC CHECK";
        dom.tutorialStepText.textContent =
          "Chambers aligned! Restore DC ACTIVE (F or C), then lock: " + padStatus;
      } else {
        dom.tutorialStepTag.textContent =
          appState.destSyncRemaining > 0
            ? "SYNC " + appState.destSyncRemaining.toFixed(1) + "s"
            : "LOCK PADS";
        dom.tutorialStepText.textContent = "Coordinate all zones: " + padStatus;
      }
      return;
    }

    if (!lvl.isTutorial) {
      dom.tutorialGuideBox.classList.add("hidden");
      return;
    }
    dom.tutorialGuideBox.classList.remove("hidden");
    if (aligned === total) {
      if (lvl.destination && !isDcActive()) {
        dom.tutorialStepTag.textContent = "DC CHECK";
        dom.tutorialStepText.textContent =
          "Isotopes aligned! Restore DC ACTIVE (press F or C) then enter the EXIT PAD.";
      } else if (lvl.destination) {
        dom.tutorialStepTag.textContent = "EXIT PAD";
        dom.tutorialStepText.textContent =
          "All 4 isotopes aligned & DC active! Walk to the glowing EXIT PAD (SE).";
      } else {
        dom.tutorialStepTag.textContent = "COMPLETE";
        dom.tutorialStepText.textContent = "All 4 isotopes aligned! Tutorial calibration complete.";
      }
    } else if (appState.moves === 0) {
      dom.tutorialStepTag.textContent = "STEP 1 / 3";
      dom.tutorialStepText.textContent =
        "Move with WASD/Arrows around pylons. Your trail solidifies—press Q/Shift for Stealth to phase through!";
    } else if (appState.moves === 1) {
      dom.tutorialStepTag.textContent = "STEP 2 / 3";
      dom.tutorialStepText.textContent =
        "Use GATE A (3) or GATE B (4) to swap isotopes along the gate pathways.";
    } else {
      dom.tutorialStepTag.textContent = "STEP 3 / 3";
      dom.tutorialStepText.textContent =
        "Match every isotope to its REQ collar (" + aligned + "/" + total + " locked).";
    }
  }

  function syncBrushUi() {
    const isZero = appState.brushMode === "zero";
    const dcActive = isDcActive();
    if (dom.btnBrushHigh) dom.btnBrushHigh.classList.toggle("is-active", !isZero);
    if (dom.btnBrushZero) dom.btnBrushZero.classList.toggle("is-active", isZero);
    if (dom.hudBrushPill) dom.hudBrushPill.classList.toggle("brush-zero", isZero);
    if (dom.hudBrushText) dom.hudBrushText.textContent = isZero ? "ZERO-FRIC" : "HIGH-FRIC";

    if (dom.hudDcPill) dom.hudDcPill.classList.toggle("dc-interrupted", !dcActive);
    if (dom.hudDcText) dom.hudDcText.textContent = dcActive ? "DC ACTIVE" : "DC INTERRUPTED";
    if (dom.statusDcFlow) {
      dom.statusDcFlow.textContent = dcActive ? "ACTIVE (24.0 A)" : "INTERRUPTED (0.0 A)";
      dom.statusDcFlow.className = dcActive ? "accent-teal" : "accent-amber";
    }
    if (appState.level) {
      const aligned = G0841.engine.countAligned(appState.chambers, appState.level.target);
      const rate = G0841.engine.getHalfLifeDecayRate(
        appState.brushMode,
        aligned,
        appState.level.target.length
      );
      updateHalfLifeHud(rate);
    }
  }

  function setBrushMode(mode) {
    if (appState.view !== "game" || appState.solved || appState.decayed) return;
    const next = mode === "zero" ? "zero" : "high";
    if (appState.brushMode === next) return;
    appState.brushMode = next;
    if (appState.player && G0841.player) {
      G0841.player.setBrushMode(appState.player, next);
    }
    if (next === "zero") {
      G0841.audio.playBrushZero();
      addLog("Brushes RETRACTED → ZERO-FRICTION (2-step coast, 1.55× decay).", "info");
    } else {
      G0841.audio.playBrushHigh();
      addLog("Brushes ENGAGED → HIGH-FRICTION (1-step index, 0.45× decay).", "hint");
    }
    syncBrushUi();
    drawBoard();
  }

  function toggleBrushMode() {
    setBrushMode(appState.brushMode === "high" ? "zero" : "high");
  }

  function toggleStealth() {
    if (appState.view !== "game" || appState.solved || appState.decayed || !appState.player) return;
    if (!appState.player.stealthActive && appState.player.stealthEnergy < 12) return;
    appState.player.stealthActive = !appState.player.stealthActive;
    G0841.audio.playClick();
    addLog(
      appState.player.stealthActive
        ? "Stealth Cloak ENGAGED — trail emission suppressed, phasing obstacles."
        : "Stealth Cloak DISENGAGED.",
      "info"
    );
  }

  function toggleDcBreaker() {
    if (appState.view !== "game" || appState.solved || appState.decayed) return;
    appState.dcBreakerOpen = !appState.dcBreakerOpen;
    if (appState.dcBreakerOpen) {
      G0841.audio.playDcTrip();
      addLog("DC Breaker TRIPPED → Current interrupted (0.0 A).", "hint");
    } else {
      G0841.audio.playDcRestore();
      addLog(
        appState.brushMode === "high"
          ? "DC Breaker CLOSED → Direct current active (24.0 A)."
          : "DC Breaker CLOSED (waiting for brush contact).",
        "info"
      );
    }
    syncBrushUi();
    drawBoard();
  }

  function drawBoard() {
    if (!appState.level) return;
    G0841.renderer.renderLevel(
      dom.commutatorCanvas,
      appState.level,
      appState.chambers,
      {
        showTarget: appState.showTarget,
        previewOpId: appState.previewOpId,
        hintOpId: appState.hintOpId,
        solved: appState.solved,
        player: appState.player,
        brushMode: appState.brushMode,
        dcActive: isDcActive(),
        visitedDests: appState.visitedDests,
        destSyncRemaining: appState.destSyncRemaining,
        halfLifePct: appState.halfLifeRemaining / Math.max(1, appState.halfLifeTotal),
      },
      {
        onApply: applyOperatorById,
        onHover: setPreviewOp,
        onToggleBrush: toggleBrushMode,
      }
    );
  }

  function updateHudAndBoard() {
    const lvl = appState.level;
    const total = lvl.target.length;
    const aligned = G0841.engine.countAligned(appState.chambers, lvl.target);
    const pct = Math.round((aligned / total) * 100);

    dom.hudAligned.textContent = aligned + " / " + total;
    dom.hudMoves.textContent = appState.moves + " / " + lvl.par;
    dom.alignmentPct.textContent = pct + "%";
    dom.alignmentFill.style.width = pct + "%";
    dom.btnUndo.disabled = appState.history.length === 0 || appState.solved;

    // Update live Objective checklist, brush UI, tutorial guide & level pips
    renderLevelPips(appState.levelIndex);
    renderLegend(lvl);
    syncBrushUi();
    updateTutorialGuide(lvl, aligned, total);

    // Update top HUD status pill & Status Display panel
    const parDelta = appState.moves - lvl.par;
    const overPar = parDelta > 0;
    const stability = appState.solved
      ? 100
      : Math.max(28, Math.min(100, 100 - Math.max(0, parDelta) * 12));

    if (dom.hudStatusPill && dom.hudStatusLed && dom.hudStatusText) {
      dom.hudStatusPill.classList.remove("state-locked", "state-warn");
      dom.hudStatusLed.className = "led";
      if (appState.solved) {
        dom.hudStatusPill.classList.add("state-locked");
        dom.hudStatusLed.classList.add("led-ok");
        dom.hudStatusText.textContent = "LOCKED";
      } else if (overPar) {
        dom.hudStatusPill.classList.add("state-warn");
        dom.hudStatusLed.classList.add("led-warn");
        dom.hudStatusText.textContent = "OVER PAR";
      } else if (appState.moves > 0) {
        dom.hudStatusLed.classList.add("led-active");
        dom.hudStatusText.textContent = "TUNING";
      } else {
        dom.hudStatusLed.classList.add("led-idle");
        dom.hudStatusText.textContent = "STANDBY";
      }
    }

    if (dom.objectiveStateBadge) {
      dom.objectiveStateBadge.textContent = appState.solved ? "COMPLETE" : "ACTIVE";
      dom.objectiveStateBadge.className =
        "badge " + (appState.solved ? "badge-teal" : "badge-cyan");
    }

    if (dom.statusModeTag) {
      dom.statusModeTag.textContent = appState.solved
        ? "SYNCED"
        : overPar
        ? "DRIFT"
        : "NOMINAL";
      dom.statusModeTag.className =
        "badge " + (overPar && !appState.solved ? "badge-amber" : "badge-teal");
    }

    if (dom.statusStability) {
      dom.statusStability.textContent = stability + "%";
      dom.statusStability.className =
        "status-tile-val " + (stability < 70 ? "accent-amber" : "accent-teal");
    }
    if (dom.statusStabilityBar) {
      dom.statusStabilityBar.style.width = stability + "%";
      dom.statusStabilityBar.classList.toggle("is-warn", stability < 70);
    }
    if (dom.statusContainment) {
      dom.statusContainment.textContent = appState.solved
        ? "LOCKED"
        : appState.moves > 0
        ? "ACTIVE"
        : "STANDBY";
      dom.statusContainment.className =
        "status-tile-val " + (appState.solved ? "accent-teal" : "accent-cyan");
    }
    if (dom.statusEfficiency) {
      dom.statusEfficiency.textContent = appState.solved
        ? "Target verified"
        : aligned + " of " + total + " locked";
    }
    if (dom.statusLastOp) {
      dom.statusLastOp.textContent = appState.lastOpLabel;
    }
    if (dom.statusParDelta) {
      dom.statusParDelta.textContent =
        "Par delta: " + (parDelta > 0 ? "+" + parDelta : parDelta);
    }

    syncOperatorButtonStates();
    drawBoard();
  }

  function applyOperatorById(opId) {
    if (appState.view !== "game" || appState.solved || !appState.level) return;
    const op = appState.level.operators.find(function (item) { return item.id === opId; });
    if (!op) return;

    startTimer();
    const prevAligned = G0841.engine.countAligned(appState.chambers, appState.level.target);
    const prevState = G0841.engine.cloneState(appState.chambers);
    appState.history.push(prevState);
    appState.chambers = G0841.engine.applyOperator(appState.chambers, op, appState.brushMode);
    if (G0841.renderer.triggerAnimation) {
      G0841.renderer.triggerAnimation(op, prevState, appState.brushMode);
    }
    appState.moves += 1;
    appState.lastOpLabel =
      op.label + (op.kind === "rotate" && appState.brushMode === "zero" ? " ×2" : "");
    appState.hintOpId = null;

    const newAligned = G0841.engine.countAligned(appState.chambers, appState.level.target);
    const total = appState.level.target.length;

    if (op.kind === "rotate") {
      G0841.audio.playRotate();
    } else {
      G0841.audio.playSwap();
    }

    if (newAligned > prevAligned && newAligned < total) {
      G0841.audio.playLock();
      appState.halfLifeRemaining = Math.min(
        appState.halfLifeTotal,
        appState.halfLifeRemaining + 6
      );
      addLog("Chamber lock stabilized (+6.0s half-life).", "ok");
    }

    addLog(
      appState.lastOpLabel + " → " + newAligned + "/" + total + " aligned",
      newAligned === total ? "ok" : newAligned > prevAligned ? "info" : "normal"
    );

    if (newAligned === total) {
      const hasDests = Boolean(
        appState.level.destination ||
          (Array.isArray(appState.level.destinations) && appState.level.destinations.length)
      );
      if (!hasDests) {
        handleLevelComplete();
      } else {
        G0841.audio.playLock();
        addLog("All sockets aligned! Maintain DC ACTIVE and reach destination pad(s).", "ok");
        updateHudAndBoard();
      }
    } else {
      updateHudAndBoard();
    }
  }

  function undoMove() {
    if (appState.view !== "game" || appState.solved || !appState.history.length) return;
    appState.chambers = appState.history.pop();
    appState.moves = Math.max(0, appState.moves - 1);
    appState.hintOpId = null;
    G0841.audio.playUndo();
    addLog("Reverted previous operation.", "normal");
    updateHudAndBoard();
  }

  function resetLevel() {
    if (appState.view !== "game" || !appState.level) return;
    G0841.audio.playClick();
    loadLevel(appState.levelIndex);
  }

  function triggerHint() {
    if (appState.view !== "game" || appState.solved || !appState.level) return;
    const opId = G0841.engine.getNextHintOperatorId(appState.chambers, appState.level);
    if (!opId) return;
    const op = appState.level.operators.find(function (item) { return item.id === opId; });
    appState.hintOpId = opId;
    G0841.audio.playHint();
    addLog("Suggested optimal step: " + (op ? op.label : opId), "hint");
    syncOperatorButtonStates();
    drawBoard();
  }

  function handleDecayFailure() {
    stopTimer();
    appState.decayed = true;
    appState.previewOpId = null;
    appState.hintOpId = null;
    updateHudAndBoard();
    addLog("CRITICAL: Half-life expired — isotope containment reset required.", "hint");

    const lvl = appState.level;
    dom.completeTitle.textContent = lvl.code + " Half-Life Expired";
    dom.completeSubtitle.textContent =
      "Use HIGH-FRICTION carbon brushes to damp decay while aligning sockets.";
    dom.completeOps.textContent = appState.moves + " / " + lvl.par;
    dom.completeTime.textContent = formatTime(appState.elapsedMs);
    dom.completeGrade.textContent = "T½";
    dom.completeStars.innerHTML = '<span class="star-off">★★★</span>';
    dom.btnCompleteNext.textContent = "Retry Protocol";
    dom.modalComplete.classList.remove("hidden");
  }

  function handleLevelComplete() {
    stopTimer();
    appState.solved = true;
    appState.previewOpId = null;
    appState.hintOpId = null;
    updateHudAndBoard();
    G0841.audio.playComplete();

    const lvl = appState.level;
    const perf = G0841.engine.evaluatePerformance(appState.moves, lvl.par);

    const prev = appState.progress[lvl.code];
    if (!prev || perf.stars > prev.stars || appState.moves < prev.bestMoves) {
      appState.progress[lvl.code] = {
        stars: prev ? Math.max(prev.stars, perf.stars) : perf.stars,
        bestMoves: prev ? Math.min(prev.bestMoves, appState.moves) : appState.moves,
        bestMs: prev ? Math.min(prev.bestMs, appState.elapsedMs) : appState.elapsedMs,
      };
      saveProgress();
    }

    const isLast = appState.levelIndex >= G0841.LEVELS.length - 1;
    dom.completeTitle.textContent = isLast
      ? "All G0841 Protocols Calibrated"
      : lvl.code + " Calibrated";
    dom.completeSubtitle.textContent = perf.label + " — collector locks verified.";
    dom.completeOps.textContent = appState.moves + " / " + lvl.par;
    dom.completeTime.textContent = formatTime(appState.elapsedMs);
    dom.completeGrade.textContent = perf.grade;
    dom.completeStars.innerHTML =
      "<span>" + "★".repeat(perf.stars) + "</span>" +
      '<span class="star-off">' + "★".repeat(3 - perf.stars) + "</span>";
    dom.btnCompleteNext.textContent = isLast ? "Return to Bench" : "Next Protocol";

    setTimeout(function () {
      dom.modalComplete.classList.remove("hidden");
    }, 340);
  }

  function openHelp() {
    G0841.audio.playClick();
    dom.modalHelp.classList.remove("hidden");
  }

  function closeModals() {
    dom.modalComplete.classList.add("hidden");
    dom.modalHelp.classList.add("hidden");
  }

  function handleKeydown(evt) {
    if (evt.key === "Escape") {
      if (!dom.modalHelp.classList.contains("hidden")) {
        dom.modalHelp.classList.add("hidden");
      }
      return;
    }

    if (appState.view !== "game" || appState.solved || appState.decayed) return;
    if (!dom.modalHelp.classList.contains("hidden")) return;

    // Flip half-life commutator brush contacts (F)
    if (evt.code === "KeyF" && !evt.repeat) {
      evt.preventDefault();
      toggleBrushMode();
      return;
    }

    // Toggle Stealth Cloak (Q / Shift)
    if ((evt.code === "KeyQ" || evt.key === "Shift") && !evt.repeat) {
      evt.preventDefault();
      toggleStealth();
      return;
    }

    // Toggle DC power breaker (C)
    if (evt.code === "KeyC" && !evt.repeat) {
      evt.preventDefault();
      toggleDcBreaker();
      return;
    }

    // Player movement keys (WASD / Arrow keys)
    if (appState.player && G0841.player && G0841.player.setKey(appState.player, evt.code, true)) {
      evt.preventDefault();
      return;
    }

    // Interact with nearest commutator terminal (E / Space)
    if (
      !evt.repeat &&
      (evt.code === "KeyE" || evt.code === "Space") &&
      appState.player &&
      appState.player.nearbyOpId
    ) {
      evt.preventDefault();
      applyOperatorById(appState.player.nearbyOpId);
      return;
    }

    const k = evt.key.toLowerCase();
    if (k === "z") {
      evt.preventDefault();
      undoMove();
      return;
    }
    if (k === "r") {
      evt.preventDefault();
      resetLevel();
      return;
    }
    if (k === "h") {
      evt.preventDefault();
      triggerHint();
      return;
    }

    const op = appState.level.operators.find(function (item) {
      return item.key === evt.key;
    });
    if (op) {
      evt.preventDefault();
      applyOperatorById(op.id);
    }
  }

  function handleKeyup(evt) {
    if (appState.player && G0841.player) {
      G0841.player.setKey(appState.player, evt.code, false);
    }
  }

  function handleWindowBlur() {
    if (appState.player && G0841.player) {
      G0841.player.clearKeys(appState.player);
    }
  }

  function bindEvents() {
    dom.btnHome.addEventListener("click", function () {
      G0841.audio.playClick();
      showStart();
    });

    dom.btnSound.addEventListener("click", function () {
      const on = G0841.audio.toggle();
      dom.btnSound.setAttribute("aria-pressed", String(on));
      dom.soundIcon.textContent = on ? "SND ON" : "SND OFF";
    });

    dom.btnHelp.addEventListener("click", openHelp);
    dom.btnStartInstructions.addEventListener("click", openHelp);
    dom.btnCloseHelp.addEventListener("click", function () {
      dom.modalHelp.classList.add("hidden");
    });
    dom.btnHelpOk.addEventListener("click", function () {
      dom.modalHelp.classList.add("hidden");
    });

    dom.btnStartPlay.addEventListener("click", function () {
      G0841.audio.playClick();
      loadLevel(getNextPlayableLevelIndex());
    });

    dom.btnStartLevels.addEventListener("click", function () {
      G0841.audio.playClick();
      showLevels();
    });

    dom.btnLevelsBack.addEventListener("click", function () {
      G0841.audio.playClick();
      showStart();
    });

    dom.toggleTargetOverlay.addEventListener("change", function (evt) {
      appState.showTarget = evt.target.checked;
      drawBoard();
    });

    dom.btnHint.addEventListener("click", triggerHint);
    dom.btnBrushHigh.addEventListener("click", function () {
      setBrushMode("high");
    });
    dom.btnBrushZero.addEventListener("click", function () {
      setBrushMode("zero");
    });
    dom.hudBrushPill.addEventListener("click", toggleBrushMode);
    dom.hudDcPill.addEventListener("click", toggleDcBreaker);
    dom.hudStealthPill.addEventListener("click", toggleStealth);
    dom.btnUndo.addEventListener("click", undoMove);
    dom.btnReset.addEventListener("click", resetLevel);
    dom.btnLevels.addEventListener("click", function () {
      G0841.audio.playClick();
      showLevels();
    });

    dom.btnCompleteReplay.addEventListener("click", function () {
      G0841.audio.playClick();
      loadLevel(appState.levelIndex);
    });
    dom.btnCompleteMenu.addEventListener("click", function () {
      G0841.audio.playClick();
      showLevels();
    });
    dom.btnCompleteNext.addEventListener("click", function () {
      G0841.audio.playClick();
      if (appState.decayed) {
        loadLevel(appState.levelIndex);
        return;
      }
      if (appState.levelIndex < G0841.LEVELS.length - 1) {
        loadLevel(appState.levelIndex + 1);
      } else {
        showLevels();
      }
    });

    dom.modalHelp.addEventListener("click", function (evt) {
      if (evt.target === dom.modalHelp) dom.modalHelp.classList.add("hidden");
    });

    global.addEventListener("keydown", handleKeydown);
    global.addEventListener("keyup", handleKeyup);
    global.addEventListener("blur", handleWindowBlur);
  }

  function init() {
    cacheDom();
    loadProgress();
    bindEvents();
    showStart();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
