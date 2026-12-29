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
      difficulty: "Final Challenge",
      difficultyTone: "amber",
      title: "Tri-Zone Reactor Harmonic",
      shortDesc: "Three interconnected cyclotron containment zones (North, West, East) with tri-pad sync.",
      brief:
        "Master all three interconnected cyclotron zones (North, West, East). Flip brush contacts (F) between 1-step precision and 2-step mag-lev coasting, maintain DC ACTIVE, and lock all 3 zone pads within 18s.",
      par: 5,
      halfLifeSec: 150,
      destSyncWindowSec: 18,
      spawn: { x: 300, y: 505 },
      frictionZones: [
        { x: 28, y: 52, w: 544, h: 215, mode: "high", label: "NORTH ZONE · HIGH-FRICTION" },
        { x: 28, y: 267, w: 272, h: 297, mode: "zero", label: "WEST ZONE · ZERO-FRICTION" },
        { x: 300, y: 267, w: 272, h: 297, mode: "high", label: "EAST ZONE · HIGH-FRICTION" },
      ],
      splitLanes: [
        {
          id: "lane-w",
          label: "WEST ROUTE",
          color: "#2dd4bf",
          points: [{ x: 300, y: 505 }, { x: 78, y: 505 }, { x: 78, y: 468 }, { x: 78, y: 180 }, { x: 300, y: 72 }],
        },
        {
          id: "lane-e",
          label: "EAST ROUTE",
          color: "#f59e0b",
          points: [{ x: 300, y: 505 }, { x: 522, y: 505 }, { x: 522, y: 468 }, { x: 522, y: 180 }, { x: 300, y: 72 }],
        },
        {
          id: "lane-cross",
          label: "CROSS-BUS",
          color: "#38bdf8",
          points: [{ x: 78, y: 468 }, { x: 522, y: 468 }],
        },
      ],
      destinations: [
        { x: 300, y: 72, r: 20, label: "N-PAD", color: "#38bdf8" },
        { x: 78, y: 468, r: 20, label: "W-PAD", color: "#2dd4bf" },
        { x: 522, y: 468, r: 20, label: "E-PAD", color: "#f59e0b" },
      ],
      obstacles: [
        { id: "PYLON-C", x: 300, y: 315, r: 18, label: "PYLON" },
        { id: "PYLON-W", x: 145, y: 240, r: 16, label: "PYLON" },
        { id: "PYLON-E", x: 455, y: 240, r: 16, label: "PYLON" },
      ],
      rings: [
        { id: "north", cx: 300, cy: 175, r: 78, label: "NORTH" },
        { id: "west", cx: 185, cy: 385, r: 78, label: "WEST" },
        { id: "east", cx: 415, cy: 385, r: 78, label: "EAST" },
      ],
      chambers: [
        // North Zone
        { id: 0, ...polar(300, 175, 78, 0), ring: "north", label: "N-1" },
        { id: 1, ...polar(300, 175, 78, 120), ring: "north", label: "N-2" },
        { id: 2, ...polar(300, 175, 78, 240), ring: "north", label: "N-3" },
        // West Zone
        { id: 3, ...polar(185, 385, 78, 0), ring: "west", label: "W-1" },
        { id: 4, ...polar(185, 385, 78, 120), ring: "west", label: "W-2" },
        { id: 5, ...polar(185, 385, 78, 240), ring: "west", label: "W-3" },
        // East Zone
        { id: 6, ...polar(415, 385, 78, 0), ring: "east", label: "E-1" },
        { id: 7, ...polar(415, 385, 78, 120), ring: "east", label: "E-2" },
        { id: 8, ...polar(415, 385, 78, 240), ring: "east", label: "E-3" },
      ],
      target: [
        "U-235", "U-238", "Pu-239",
        "Th-232", "Co-60", "C-14",
        "H-3", "He-3", "Li-6",
      ],
      initial: [
        "U-238", "He-3", "Co-60",
        "U-235", "C-14", "Th-232",
        "Pu-239", "Li-6", "H-3",
      ],
      operators: [
        {
          id: "north_cw",
          key: "1",
          label: "NORTH-CW",
          desc: "Rotate North zone CW",
          kind: "rotate",
          ring: "north",
          direction: "cw",
          cycle: [0, 1, 2],
          ui: { x: 300, y: 175, text: "N ↻" },
        },
        {
          id: "west_cw",
          key: "2",
          label: "WEST-CW",
          desc: "Rotate West zone CW",
          kind: "rotate",
          ring: "west",
          direction: "cw",
          cycle: [3, 4, 5],
          ui: { x: 185, y: 385, text: "W ↻" },
        },
        {
          id: "east_cw",
          key: "3",
          label: "EAST-CW",
          desc: "Rotate East zone CW",
          kind: "rotate",
          ring: "east",
          direction: "cw",
          cycle: [6, 7, 8],
          ui: { x: 415, y: 385, text: "E ↻" },
        },
        {
          id: "link_nw",
          key: "4",
          label: "LINK N↔W",
          desc: "Transfer N-3 ↔ W-1",
          kind: "radial",
          pairs: [[2, 3]],
          ui: { pillText: "N↔W" },
        },
        {
          id: "link_ne",
          key: "5",
          label: "LINK N↔E",
          desc: "Transfer N-2 ↔ E-1",
          kind: "radial",
          pairs: [[1, 6]],
          ui: { pillText: "N↔E" },
        },
        {
          id: "link_we",
          key: "6",
          label: "LINK W↔E",
          desc: "Cross-link W-2 ↔ E-3",
          kind: "cross",
          pairs: [[4, 8]],
          ui: { pillText: "W↔E" },
        },
      ],
    },
  ];
})(window);
