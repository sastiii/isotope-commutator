/* G0841 Isotope Commutator — Three Playable Level Definitions */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  function polar(cx, cy, radius, angleDeg) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: Math.round((cx + radius * Math.cos(rad)) * 10) / 10,
      y: Math.round((cy + radius * Math.sin(rad)) * 10) / 10,
    };
  }

  /**
   * Each level defines:
   * - chambers: array of { id, x, y, ring, label }
   * - rings: visual guide rings { id, cx, cy, r, label }
   * - target: target isotope id per chamber index
   * - initial: scrambled starting isotope id per chamber index
   * - operators: permutation operators executable via SVG schematic or keyboard
   * - par: optimal move count (verified via BFS solver)
   */
  G0841.LEVELS = [
    {
      id: 1,
      code: "CAL-01",
      isTutorial: true,
      difficulty: "Tutorial",
      difficultyTone: "teal",
      title: "Tritium Ring Calibration",
      shortDesc: "Controlled tutorial room introducing commutator alignment, rotor movement, and simple pathways.",
      brief:
        "Welcome to the G0841 Tutorial Bay. Practice rotating the ring and swapping along the two gate pathways until all four isotopes lock.",
      par: 4,
      halfLifeSec: 180,
      destination: { x: 486, y: 486, r: 24, label: "EXIT PAD" },
      obstacles: [
        { id: "PYLON-W", x: 165, y: 390, r: 20, label: "PYLON" },
        { id: "PYLON-E", x: 435, y: 390, r: 20, label: "PYLON" },
        { id: "PYLON-N", x: 300, y: 205, r: 18, label: "PYLON" },
      ],
      rings: [
        { id: "main", cx: 300, cy: 300, r: 165, label: "RING-A" },
      ],
      chambers: [
        { id: 0, ...polar(300, 300, 165, 0), ring: "main", label: "CH-01" },
        { id: 1, ...polar(300, 300, 165, 90), ring: "main", label: "CH-02" },
        { id: 2, ...polar(300, 300, 165, 180), ring: "main", label: "CH-03" },
        { id: 3, ...polar(300, 300, 165, 270), ring: "main", label: "CH-04" },
      ],
      target: ["H-3", "He-3", "Li-6", "Be-7"],
      initial: ["Be-7", "Li-6", "He-3", "H-3"],
      operators: [
        {
          id: "rot_cw",
          key: "1",
          label: "ROT-CW",
          desc: "Rotate ring clockwise",
          kind: "rotate",
          ring: "main",
          direction: "cw",
          cycle: [0, 1, 2, 3],
          ui: { x: 368, y: 300, text: "↻ CW" },
        },
        {
          id: "rot_ccw",
          key: "2",
          label: "ROT-CCW",
          desc: "Rotate ring counter-CW",
          kind: "rotate",
          ring: "main",
          direction: "ccw",
          cycle: [3, 2, 1, 0],
          ui: { x: 232, y: 300, text: "↺ CCW" },
        },
        {
          id: "swap_01",
          key: "3",
          label: "GATE A",
          desc: "Swap CH-01 ↔ CH-02",
          kind: "swap",
          pairs: [[0, 1]],
          ui: { pillText: "GATE A" },
        },
        {
          id: "swap_23",
          key: "4",
          label: "GATE B",
          desc: "Swap CH-03 ↔ CH-04",
          kind: "swap",
          pairs: [[2, 3]],
          ui: { pillText: "GATE B" },
        },
      ],
    },

    {
      id: 2,
      code: "ISO-02",
      difficulty: "Dual-Pathway",
      difficultyTone: "cyan",
      title: "Dual-Pathway Phase Loop",
      shortDesc: "Two separate cyclotron pathways (Alpha & Beta) with dual-target alignment and cross-bridge commutation.",
      brief:
        "Balance both separate cyclotron pathways: Alpha Loop (Left) and Beta Loop (Right). Route all 8 isotopes across the central Transfer Bridge and Phase-X link.",
      par: 7,
      halfLifeSec: 120,
      destSyncWindowSec: 12,
      spawn: { x: 300, y: 505 },
      splitLanes: [
        {
          id: "lane-alpha",
          label: "ALPHA LANE",
          color: "#38bdf8",
          points: [{ x: 300, y: 480 }, { x: 86, y: 480 }, { x: 86, y: 105 }],
        },
        {
          id: "lane-beta",
          label: "BETA LANE",
          color: "#2dd4bf",
          points: [{ x: 300, y: 480 }, { x: 514, y: 480 }, { x: 514, y: 105 }],
        },
      ],
      destinations: [
        { x: 86, y: 105, r: 22, label: "ALPHA PAD", color: "#38bdf8" },
        { x: 514, y: 105, r: 22, label: "BETA PAD", color: "#2dd4bf" },
      ],
      frictionZones: [
        { x: 28, y: 52, w: 272, h: 248, mode: "high", label: "HIGH-FRICTION ROOM" },
        { x: 300, y: 52, w: 272, h: 248, mode: "zero", label: "ZERO-FRICTION ROOM" },
        { x: 28, y: 300, w: 272, h: 264, mode: "zero", label: "ZERO-FRICTION ROOM" },
        { x: 300, y: 300, w: 272, h: 264, mode: "high", label: "HIGH-FRICTION ROOM" },
      ],
      obstacles: [
        { id: "PYLON-N", x: 300, y: 125, r: 18, label: "PYLON" },
        { id: "PYLON-S", x: 300, y: 430, r: 18, label: "PYLON" },
      ],
      rings: [
        { id: "alpha", cx: 175, cy: 300, r: 100, label: "ALPHA" },
        { id: "beta", cx: 425, cy: 300, r: 100, label: "BETA" },
      ],
      chambers: [
        // Alpha Pathway (Left)
        { id: 0, ...polar(175, 300, 100, 0), ring: "alpha", label: "A-01" },
        { id: 1, ...polar(175, 300, 100, 90), ring: "alpha", label: "A-02" },
        { id: 2, ...polar(175, 300, 100, 180), ring: "alpha", label: "A-03" },
        { id: 3, ...polar(175, 300, 100, 270), ring: "alpha", label: "A-04" },
        // Beta Pathway (Right)
        { id: 4, ...polar(425, 300, 100, 0), ring: "beta", label: "B-01" },
        { id: 5, ...polar(425, 300, 100, 90), ring: "beta", label: "B-02" },
        { id: 6, ...polar(425, 300, 100, 180), ring: "beta", label: "B-03" },
        { id: 7, ...polar(425, 300, 100, 270), ring: "beta", label: "B-04" },
      ],
      target: ["C-12", "C-14", "N-15", "O-18", "F-19", "Co-60", "H-3", "He-3"],
      initial: ["O-18", "F-19", "C-14", "N-15", "He-3", "H-3", "C-12", "Co-60"],
      operators: [
        {
          id: "alpha_cw",
          key: "1",
          label: "ALPHA-CW",
          desc: "Rotate Alpha clockwise",
          kind: "rotate",
          ring: "alpha",
          direction: "cw",
          cycle: [0, 1, 2, 3],
          ui: { x: 175, y: 282, text: "A ↻" },
        },
        {
          id: "alpha_ccw",
          key: "2",
          label: "ALPHA-CCW",
          desc: "Rotate Alpha counter-CW",
          kind: "rotate",
          ring: "alpha",
          direction: "ccw",
          cycle: [3, 2, 1, 0],
          ui: { x: 175, y: 318, text: "A ↺" },
        },
        {
          id: "beta_cw",
          key: "3",
          label: "BETA-CW",
          desc: "Rotate Beta clockwise",
          kind: "rotate",
          ring: "beta",
          direction: "cw",
          cycle: [4, 5, 6, 7],
          ui: { x: 425, y: 282, text: "B ↻" },
        },
        {
          id: "beta_ccw",
          key: "4",
          label: "BETA-CCW",
          desc: "Rotate Beta counter-CW",
          kind: "rotate",
          ring: "beta",
          direction: "ccw",
          cycle: [7, 6, 5, 4],
          ui: { x: 425, y: 318, text: "B ↺" },
        },
        {
          id: "bridge_ab",
          key: "5",
          label: "LINK A↔B",
          desc: "Transfer A-02 ↔ B-04",
          kind: "swap",
          pairs: [[1, 7]],
          ui: { pillText: "A↔B" },
        },
        {
          id: "cross_ab",
          key: "6",
          label: "PHASE-X",
          desc: "Invert A-01 ↔ B-03",
          kind: "cross",
          pairs: [[0, 6]],
          ui: { pillText: "PHASE-X", offsetY: -36 },
        },
      ],
    },

    {
      id: 3,
      code: "G0841-CORE",
      difficulty: "Advanced",
      difficultyTone: "amber",
      title: "Dual-Ring Reactor Harmonic",
      shortDesc: "8-chamber concentric dual manifold with counter-rotating rings and radial transfer locks.",
      brief:
        "Separate the heavy actinides onto the Outer Ring and light/tracer nuclides onto the Inner Ring using dual rotors and North/South radial locks.",
      par: 8,
      halfLifeSec: 135,
      rings: [
        { id: "outer", cx: 300, cy: 300, r: 198, label: "OUTER" },
        { id: "inner", cx: 300, cy: 300, r: 96, label: "INNER" },
      ],
      chambers: [
        // Outer Ring (Actinides)
        { id: 0, ...polar(300, 300, 198, 0), ring: "outer", label: "OUT-1" },
        { id: 1, ...polar(300, 300, 198, 90), ring: "outer", label: "OUT-2" },
        { id: 2, ...polar(300, 300, 198, 180), ring: "outer", label: "OUT-3" },
        { id: 3, ...polar(300, 300, 198, 270), ring: "outer", label: "OUT-4" },
        // Inner Ring (Light & Tracer)
        { id: 4, ...polar(300, 300, 96, 0), ring: "inner", label: "IN-1" },
        { id: 5, ...polar(300, 300, 96, 90), ring: "inner", label: "IN-2" },
        { id: 6, ...polar(300, 300, 96, 180), ring: "inner", label: "IN-3" },
        { id: 7, ...polar(300, 300, 96, 270), ring: "inner", label: "IN-4" },
      ],
      target: [
        "U-235", "U-238", "Pu-239", "Th-232",
        "H-3", "He-3", "C-14", "Co-60",
      ],
      initial: [
        "H-3", "U-235", "C-14", "Pu-239",
        "Th-232", "Co-60", "U-238", "He-3",
      ],
      operators: [
        {
          id: "outer_cw",
          key: "1",
          label: "OUT-CW",
          desc: "Outer ring clockwise",
          kind: "rotate",
          ring: "outer",
          direction: "cw",
          cycle: [0, 1, 2, 3],
          ui: { x: 468, y: 120, text: "OUT ↻" },
        },
        {
          id: "outer_ccw",
          key: "2",
          label: "OUT-CCW",
          desc: "Outer ring counter-CW",
          kind: "rotate",
          ring: "outer",
          direction: "ccw",
          cycle: [3, 2, 1, 0],
          ui: { x: 132, y: 120, text: "OUT ↺" },
        },
        {
          id: "inner_cw",
          key: "3",
          label: "IN-CW",
          desc: "Inner ring clockwise",
          kind: "rotate",
          ring: "inner",
          direction: "cw",
          cycle: [4, 5, 6, 7],
          ui: { x: 344, y: 254, text: "IN ↻" },
        },
        {
          id: "inner_ccw",
          key: "4",
          label: "IN-CCW",
          desc: "Inner ring counter-CW",
          kind: "rotate",
          ring: "inner",
          direction: "ccw",
          cycle: [7, 6, 5, 4],
          ui: { x: 256, y: 254, text: "IN ↺" },
        },
        {
          id: "radial_n",
          key: "5",
          label: "RAD-N",
          desc: "Transfer OUT-1 ↔ IN-1",
          kind: "radial",
          pairs: [[0, 4]],
          ui: { pillText: "RAD-N" },
        },
        {
          id: "radial_s",
          key: "6",
          label: "RAD-S",
          desc: "Transfer OUT-3 ↔ IN-3",
          kind: "radial",
          pairs: [[2, 6]],
          ui: { pillText: "RAD-S" },
        },
      ],
    },
  ];
})(window);
