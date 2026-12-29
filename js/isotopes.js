/* G0841 Isotope Commutator — Nuclide Catalog */
(function (global) {
  "use strict";

  const G0841 = (global.G0841 = global.G0841 || {});

  /**
   * Calibrated nuclide definitions with distinct high-contrast hues so capsules
   * remain instantly distinguishable on dark laboratory instrument consoles.
   */
  G0841.ISOTOPES = {
    "H-3": {
      id: "H-3",
      symbol: "H",
      mass: 3,
      name: "Tritium",
      color: "#0ea5e9",
      stroke: "#7dd3fc",
      series: "Light",
    },
    "He-3": {
      id: "He-3",
      symbol: "He",
      mass: 3,
      name: "Helium-3",
      color: "#14b8a6",
      stroke: "#5eead4",
      series: "Light",
    },
    "Li-6": {
      id: "Li-6",
      symbol: "Li",
      mass: 6,
      name: "Lithium-6",
      color: "#8b5cf6",
      stroke: "#c4b5fd",
      series: "Light",
    },
    "Be-7": {
      id: "Be-7",
      symbol: "Be",
      mass: 7,
      name: "Beryllium-7",
      color: "#f59e0b",
      stroke: "#fcd34d",
      series: "Light",
    },
    "C-12": {
      id: "C-12",
      symbol: "C",
      mass: 12,
      name: "Carbon-12",
      color: "#3b82f6",
      stroke: "#93c5fd",
      series: "Medium",
    },
    "C-14": {
      id: "C-14",
      symbol: "C",
      mass: 14,
      name: "Carbon-14",
      color: "#06b6d4",
      stroke: "#67e8f9",
      series: "Medium",
    },
    "N-15": {
      id: "N-15",
      symbol: "N",
      mass: 15,
      name: "Nitrogen-15",
      color: "#10b981",
      stroke: "#6ee7b7",
      series: "Medium",
    },
    "O-18": {
      id: "O-18",
      symbol: "O",
      mass: 18,
      name: "Oxygen-18",
      color: "#f97316",
      stroke: "#fdba74",
      series: "Medium",
    },
    "F-19": {
      id: "F-19",
      symbol: "F",
      mass: 19,
      name: "Fluorine-19",
      color: "#ec4899",
      stroke: "#f9a8d4",
      series: "Medium",
    },
    "Co-60": {
      id: "Co-60",
      symbol: "Co",
      mass: 60,
      name: "Cobalt-60",
      color: "#eab308",
      stroke: "#fef08a",
      series: "Tracer",
    },
    "U-235": {
      id: "U-235",
      symbol: "U",
      mass: 235,
      name: "Uranium-235",
      color: "#ef4444",
      stroke: "#fca5a5",
      series: "Actinide",
    },
    "U-238": {
      id: "U-238",
      symbol: "U",
      mass: 238,
      name: "Uranium-238",
      color: "#f59e0b",
      stroke: "#fcd34d",
      series: "Actinide",
    },
    "Pu-239": {
      id: "Pu-239",
      symbol: "Pu",
      mass: 239,
      name: "Plutonium-239",
      color: "#d946ef",
      stroke: "#f0abfc",
      series: "Actinide",
    },
    "Th-232": {
      id: "Th-232",
      symbol: "Th",
      mass: 232,
      name: "Thorium-232",
      color: "#6366f1",
      stroke: "#a5b4fc",
      series: "Actinide",
    },
  };
})(window);
