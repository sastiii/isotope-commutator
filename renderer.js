/**
 * 2D Canvas renderer for Isotope Commutator.
 * Renders the futuristic cyclotron laboratory, floor friction zones,
 * rotating commutators, switchable brush contacts, raycasted scanner cones,
 * laser barriers, isotope cores, player probe, and particle trails.
 */
(function (global) {
  class LabRenderer {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.bgCanvas = document.createElement("canvas");
      this.bgCanvas.width = width;
      this.bgCanvas.height = height;
      this._buildStaticCyclotronBackdrop();
    }

    _buildStaticCyclotronBackdrop() {
      const ctx = this.bgCanvas.getContext("2d");
      const w = this.width;
      const h = this.height;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Deep lab floor gradient
      const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.72);
      bgGrad.addColorStop(0, "#0b1a30");
      bgGrad.addColorStop(0.55, "#061020");
      bgGrad.addColorStop(1, "#030711");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Technical blueprint grid
      ctx.strokeStyle = "rgba(56, 189, 248, 0.065)";
      ctx.lineWidth = 1;
      const gridStep = 40;
      for (let x = 0; x <= w; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }

      // Cyclotron D-ring Dee magnet silhouettes & concentric acceleration rings
      const radii = [110, 185, 265, 345, 435];
      radii.forEach((r, idx) => {
        ctx.strokeStyle = idx % 2 === 0 ? "rgba(56, 189, 248, 0.14)" : "rgba(245, 158, 11, 0.09)";
        ctx.lineWidth = idx === 2 ? 2.5 : 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Semi-circular "Dee" electrode outlines
      ctx.save();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx - 12, cy, 245, Math.PI * 0.52, Math.PI * 1.48);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + 12, cy, 245, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.closePath();
      ctx.stroke();

      // Radial magnet yoke spokes
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 10;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
        ctx.lineTo(cx + Math.cos(a) * 440, cy + Math.sin(a) * 440);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle spiral ion beam guide path
      ctx.save();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.1)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      for (let t = 0; t <= Math.PI * 7.5; t += 0.08) {
        const r = 18 + t * 14.5;
        const px = cx + Math.cos(t) * r;
        const py = cy + Math.sin(t) * r;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    render(ctx, state) {
      const { level, player, particles, time, hoveredBrush, nearestBrush, alertLevel } = state;

      // 1. Static Cyclotron background + animated magnetic field rings
      ctx.drawImage(this.bgCanvas, 0, 0);
      this._renderAnimatedCyclotronCore(ctx, time);

      // 2. High-Friction and Zero-Friction rooms
      for (const zone of level.zones) {
        this._renderFrictionZone(ctx, zone, time);
      }

      // 3. Conduit circuits (behind walls/commutators)
      this._renderConduits(ctx, level, time);

      // 4. Exit Airlock
      this._renderExitAirlock(ctx, level, state.exitUnlocked, state.exitPowered, time);

      // 5. Walls & Shield Pillars
      for (const wall of level.walls) {
        this._renderWall(ctx, wall);
      }

      // 6. Laser Security Gates
      for (const gate of level.gates) {
        this._renderLaserGate(ctx, gate, time);
      }

      // 7. Raycasted Stealth Scanner & Drone Vision Cones
      for (const scanner of level.scanners) {
        this._renderScannerCone(ctx, scanner, level.walls, time);
      }
      for (const drone of level.drones) {
        this._renderDroneCone(ctx, drone, level.walls, time);
      }

      // 8. Particle Trails & Conduit Energy Pulses
      const energizedConduits = level.conduits.filter((c) => c.isEnergized);
      particles.render(ctx, time, energizedConduits);

      // 9. Isotope Cores
      for (const iso of level.isotopes) {
        if (!iso.collected) {
          this._renderIsotope(ctx, iso, time);
        }
      }

      // 10. Rotating Commutators & Brush Contact Switches
      for (const comm of level.commutators) {
        this._renderCommutator(ctx, comm, hoveredBrush, nearestBrush, time);
      }

      // 11. Scanner & Drone bodies (drawn above cones)
      for (const scanner of level.scanners) {
        this._renderScannerBody(ctx, scanner, time);
      }
      for (const drone of level.drones) {
        this._renderDroneBody(ctx, drone, time);
      }

      // 12. Player Stealth Probe
      this._renderPlayer(ctx, player, alertLevel, time);

      // 13. World-space interaction prompt & level hint banner
      this._renderWorldPrompts(ctx, level, player, hoveredBrush, nearestBrush, state.exitUnlocked, time);

      // 14. Stealth Alert Red Vignette when detected
      if (alertLevel > 0.05) {
        const alpha = Math.min(0.45, alertLevel * 0.42);
        const vig = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.height * 0.25,
          this.width * 0.5,
          this.height * 0.5,
          this.width * 0.65
        );
        vig.addColorStop(0, "rgba(244, 63, 94, 0)");
        vig.addColorStop(1, `rgba(244, 63, 94, ${alpha})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }

    _renderAnimatedCyclotronCore(ctx, time) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.12);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      ctx.lineWidth = 2;
      ctx.setLineDash([28, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, 298, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(-time * 0.28);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.12)";
      ctx.setLineDash([14, 24]);
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _renderFrictionZone(ctx, zone, time) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 8);
      ctx.clip();

      if (zone.type === "zero") {
        // Cryo MagLev Zero-Friction Bay
        const grad = ctx.createLinearGradient(zone.x, zone.y, zone.x + zone.w, zone.y + zone.h);
        grad.addColorStop(0, "rgba(14, 116, 144, 0.24)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0.12)");
        ctx.fillStyle = grad;
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);

        // Animated cryo shimmer lines
        ctx.strokeStyle = "rgba(125, 211, 252, 0.15)";
        ctx.lineWidth = 1.5;
        const offset = (time * 28) % 36;
        for (let sx = zone.x - zone.h + offset; sx < zone.x + zone.w; sx += 36) {
          ctx.beginPath();
          ctx.moveTo(sx, zone.y);
          ctx.lineTo(sx + zone.h * 0.6, zone.y + zone.h);
          ctx.stroke();
        }
      } else {
        // High-Friction Ceramic Grip Pad
        ctx.fillStyle = "rgba(180, 83, 9, 0.18)";
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);

        // Tactile ceramic chevron / grip pattern
        ctx.strokeStyle = "rgba(251, 191, 36, 0.16)";
        ctx.lineWidth = 2;
        const step = 24;
        for (let y = zone.y + 12; y < zone.y + zone.h - 6; y += step) {
          for (let x = zone.x + 12; x < zone.x + zone.w - 12; x += step) {
            ctx.beginPath();
            ctx.moveTo(x - 5, y + 4);
            ctx.lineTo(x, y - 3);
            ctx.lineTo(x + 5, y + 4);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Zone border & corner stencil
      ctx.save();
      ctx.strokeStyle = zone.type === "zero" ? "rgba(56, 189, 248, 0.55)" : "rgba(245, 158, 11, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash(zone.type === "zero" ? [8, 5] : []);
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 8);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.font = "700 10px Consolas, monospace";
      ctx.fillStyle = zone.type === "zero" ? "rgba(125, 211, 252, 0.72)" : "rgba(253, 230, 138, 0.72)";
      ctx.fillText(zone.label, zone.x + 8, zone.y + 14);
      ctx.restore();
    }

    _renderConduits(ctx, level, time) {
      for (const wire of level.conduits) {
        const pts = wire.points;
        if (!pts || pts.length < 2) continue;

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }

        if (wire.isEnergized) {
          ctx.strokeStyle = wire.color;
          ctx.lineWidth = 3.2;
          ctx.shadowColor = wire.color;
          ctx.shadowBlur = 10;
          ctx.globalAlpha = 0.85 + 0.15 * Math.sin(time * 12);
          ctx.stroke();
        } else if (wire.brushRef.engaged) {
          ctx.strokeStyle = wire.color;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.34;
          ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(100, 116, 139, 0.25)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 6]);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _renderWall(ctx, wall) {
      ctx.save();
      const grad = ctx.createLinearGradient(wall.x, wall.y, wall.x + wall.w, wall.y + wall.h);
      if (wall.pillar) {
        grad.addColorStop(0, "#1e293b");
        grad.addColorStop(1, "#0f172a");
      } else {
        grad.addColorStop(0, "#162238");
        grad.addColorStop(1, "#0b1322");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

      ctx.strokeStyle = wall.pillar ? "rgba(125, 211, 252, 0.45)" : "rgba(56, 189, 248, 0.3)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);

      // Subtle bevel highlight
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.fillRect(wall.x + 2, wall.y + 2, Math.max(0, wall.w - 4), Math.min(4, wall.h - 4));
      ctx.restore();
    }

    _renderLaserGate(ctx, gate, time) {
      const isDisabled = gate.charge > 0.15;
      ctx.save();

      // Emitters
      const endpoints = [
        { x: gate.x1, y: gate.y1 },
        { x: gate.x2, y: gate.y2 },
      ];
      for (const ep of endpoints) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = isDisabled ? "#38bdf8" : "#f43f5e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const mx = (gate.x1 + gate.x2) * 0.5;
      const my = (gate.y1 + gate.y2) * 0.5;

      if (!isDisabled) {
        // Active lethal laser beams
        const flicker = 0.78 + 0.22 * Math.sin(time * 22);
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 * flicker})`;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(gate.x1, gate.y1);
        ctx.lineTo(gate.x2, gate.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 164, 175, ${0.95 * flicker})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(gate.x1, gate.y1);
        ctx.lineTo(gate.x2, gate.y2);
        ctx.stroke();
      } else {
        // Safe open corridor with capacitor hold bar
        ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(gate.x1, gate.y1);
        ctx.lineTo(gate.x2, gate.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Capacitor gauge
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(mx - 18, my - 5, 36, 10);
        ctx.fillStyle = gate.charge < 0.35 ? "#f59e0b" : "#38bdf8";
        ctx.fillRect(mx - 16, my - 3, 32 * Math.min(1, gate.charge), 6);
      }

      // Gate label
      ctx.font = "700 10px Consolas, monospace";
      ctx.fillStyle = isDisabled ? "#7dd3fc" : "#fda4af";
      ctx.textAlign = "center";
      ctx.fillText(gate.label, mx + 16, my - 10);
      ctx.restore();
    }

    _renderCommutator(ctx, comm, hoveredBrush, nearestBrush, time) {
      ctx.save();

      // Stator outer base plate
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(comm.x, comm.y, comm.radius + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner insulating core
      ctx.fillStyle = "#091322";
      ctx.beginPath();
      ctx.arc(comm.x, comm.y, comm.radius - 6, 0, Math.PI * 2);
      ctx.fill();

      // Rotating conductive copper/plasma arcs
      for (const arc of comm.arcs) {
        const a0 = comm.angle + arc.start;
        const a1 = a0 + arc.span;

        // Outer glow
        ctx.strokeStyle = "rgba(245, 158, 11, 0.32)";
        ctx.lineWidth = 13;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.arc(comm.x, comm.y, comm.radius - 2, a0, a1);
        ctx.stroke();

        // Bright conductive copper segment
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(comm.x, comm.y, comm.radius - 2, a0, a1);
        ctx.stroke();

        // Hot plasma spine
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(comm.x, comm.y, comm.radius - 2, a0 + 0.06, a1 - 0.06);
        ctx.stroke();
      }

      // Rotor hub & directional spokes
      ctx.save();
      ctx.translate(comm.x, comm.y);
      ctx.rotate(comm.angle);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 0.5) * i;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (comm.radius - 9), Math.sin(a) * (comm.radius - 9));
        ctx.stroke();
      }
      ctx.restore();

      // Center label
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(comm.x, comm.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = "800 11px Consolas, monospace";
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(comm.label, comm.x, comm.y + 0.5);

      // Brush Contacts around the perimeter
      for (const brush of comm.brushes) {
        const dirX = Math.cos(brush.angle);
        const dirY = Math.sin(brush.angle);
        const mountX = comm.x + dirX * (comm.radius + 17);
        const mountY = comm.y + dirY * (comm.radius + 17);
        const contactDist = brush.engaged ? comm.radius + 2 : comm.radius + 11;
        const tipX = comm.x + dirX * contactDist;
        const tipY = comm.y + dirY * contactDist;

        const isHovered = hoveredBrush && hoveredBrush.id === brush.id;
        const isNearest = nearestBrush && nearestBrush.id === brush.id;

        // Spring-loaded brush arm
        ctx.strokeStyle = brush.engaged ? brush.color : "#64748b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(mountX, mountY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Carbon contact tip
        ctx.fillStyle = brush.isConducting ? "#fef08a" : brush.engaged ? brush.color : "#475569";
        ctx.beginPath();
        ctx.arc(tipX, tipY, brush.isConducting ? 5 : 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Electrical contact arc sparks when conducting
        if (brush.isConducting) {
          ctx.save();
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 2;
          ctx.shadowColor = "#fde047";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 7 + Math.sin(time * 35) * 2.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Clickable Brush Switch Housing
        if (isHovered || isNearest) {
          ctx.strokeStyle = isHovered ? "#ffffff" : "rgba(125, 211, 252, 0.75)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mountX, mountY, 15, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = brush.engaged ? "#0b1e34" : "#0f172a";
        ctx.strokeStyle = brush.engaged ? brush.color : "#64748b";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(mountX, mountY, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = "800 10px Consolas, monospace";
        ctx.fillStyle = brush.engaged ? "#f8fafc" : "#94a3b8";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(brush.label, mountX, mountY + 0.5);
      }

      ctx.restore();
    }

    _renderScannerCone(ctx, scanner, walls, time) {
      const isSuppressed = scanner.suppressedCharge > 0.15;
      const angle = scanner.currentAngle;
      const poly = computeConePolygon(scanner.x, scanner.y, angle, scanner.fov, scanner.range, walls);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(scanner.x, scanner.y);
      for (const pt of poly) {
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      if (isSuppressed) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
        ctx.fill();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      } else {
        const grad = ctx.createRadialGradient(scanner.x, scanner.y, 10, scanner.x, scanner.y, scanner.range);
        grad.addColorStop(0, "rgba(244, 63, 94, 0.34)");
        grad.addColorStop(0.7, "rgba(244, 63, 94, 0.14)");
        grad.addColorStop(1, "rgba(244, 63, 94, 0.03)");
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = `rgba(251, 113, 133, ${0.42 + 0.15 * Math.sin(time * 6)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderScannerBody(ctx, scanner) {
      const isSuppressed = scanner.suppressedCharge > 0.15;
      ctx.save();
      ctx.translate(scanner.x, scanner.y);
      ctx.rotate(scanner.currentAngle);

      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = isSuppressed ? "#38bdf8" : "#f43f5e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Emitter lens
      ctx.fillStyle = isSuppressed ? "#38bdf8" : "#fb7185";
      ctx.fillRect(6, -4, 8, 8);
      ctx.restore();

      // Suppression bar & label
      ctx.save();
      ctx.font = "700 10px Consolas, monospace";
      ctx.fillStyle = isSuppressed ? "#7dd3fc" : "#fda4af";
      ctx.textAlign = "center";
      ctx.fillText(isSuppressed ? `${scanner.label} JAM` : scanner.label, scanner.x, scanner.y - 17);
      if (isSuppressed) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(scanner.x - 16, scanner.y + 15, 32, 5);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(scanner.x - 15, scanner.y + 16, 30 * Math.min(1, scanner.suppressedCharge), 3);
      }
      ctx.restore();
    }

    _renderDroneCone(ctx, drone, walls, time) {
      const isSuppressed = drone.suppressedCharge > 0.15;
      const poly = computeConePolygon(drone.x, drone.y, drone.angle, drone.fov, drone.range, walls);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(drone.x, drone.y);
      for (const pt of poly) {
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      if (isSuppressed) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.05)";
        ctx.fill();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
        ctx.setLineDash([4, 4]);
        ctx.stroke();
      } else {
        const grad = ctx.createRadialGradient(drone.x, drone.y, 8, drone.x, drone.y, drone.range);
        grad.addColorStop(0, "rgba(251, 146, 60, 0.34)");
        grad.addColorStop(1, "rgba(244, 63, 94, 0.04)");
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + 0.15 * Math.sin(time * 7)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderDroneBody(ctx, drone, time) {
      const isSuppressed = drone.suppressedCharge > 0.15;
      ctx.save();
      ctx.translate(drone.x, drone.y);
      ctx.rotate(drone.angle);

      // Diamond patrol chassis
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = isSuppressed ? "#38bdf8" : "#fb923c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-12, 0);
      ctx.lineTo(0, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eye core
      ctx.fillStyle = isSuppressed ? "#38bdf8" : "#f43f5e";
      ctx.beginPath();
      ctx.arc(3, 0, 3.5 + Math.sin(time * 8) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isSuppressed) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(drone.x - 16, drone.y + 15, 32, 5);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(drone.x - 15, drone.y + 16, 30 * Math.min(1, drone.suppressedCharge), 3);
        ctx.restore();
      }
    }

    _renderIsotope(ctx, iso, time) {
      ctx.save();
      ctx.translate(iso.x, iso.y);

      // Outer aura
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      glow.addColorStop(0, "rgba(52, 211, 153, 0.55)");
      glow.addColorStop(1, "rgba(52, 211, 153, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting electron rings
      ctx.strokeStyle = "rgba(110, 231, 183, 0.78)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.rotate(time * 2.1 + i * (Math.PI / 2));
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Nucleus
      ctx.fillStyle = "#6ee7b7";
      ctx.beginPath();
      ctx.arc(0, 0, 5.5 + Math.sin(time * 5) * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderExitAirlock(ctx, level, unlocked, powered, time) {
      const ex = level.exit;
      ctx.save();
      ctx.translate(ex.x, ex.y);

      const pulse = 0.75 + 0.25 * Math.sin(time * 4);
      const ringColor = unlocked ? "#34d399" : powered ? "#38bdf8" : "#64748b";

      // Beacon halo
      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, ex.radius + 18);
      halo.addColorStop(0, unlocked ? "rgba(52, 211, 153, 0.35)" : "rgba(56, 189, 248, 0.14)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, ex.radius + 18, 0, Math.PI * 2);
      ctx.fill();

      // Rotating iris segments
      ctx.save();
      ctx.rotate(unlocked ? time * 1.4 : 0);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ex.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Inner hatch
      ctx.fillStyle = unlocked ? `rgba(16, 185, 129, ${0.28 * pulse})` : "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ex.radius - 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = "800 10px Consolas, monospace";
      ctx.fillStyle = unlocked ? "#a7f3d0" : powered ? "#bae6fd" : "#94a3b8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(unlocked ? "EXIT OPEN" : powered ? "NEED CORES" : "AIRLOCK OFF", 0, 0);
      ctx.restore();
    }

    _renderPlayer(ctx, player, alertLevel, time) {
      ctx.save();
      ctx.translate(player.x, player.y);

      // Stealth outer field
      const fieldColor =
        alertLevel > 0.45
          ? "rgba(244, 63, 94, 0.45)"
          : player.surface === "zero"
          ? "rgba(103, 232, 249, 0.35)"
          : player.surface === "high"
          ? "rgba(251, 191, 36, 0.35)"
          : "rgba(56, 189, 248, 0.28)";

      const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, player.radius + 14);
      aura.addColorStop(0, fieldColor);
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      // Rotate towards movement direction
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 4) {
        player.facing = Math.atan2(player.vy, player.vx);
      }
      ctx.rotate(player.facing || 0);

      // Sleek triangular stealth probe shell
      ctx.fillStyle = "#082f49";
      ctx.strokeStyle = alertLevel > 0.5 ? "#fda4af" : "#7dd3fc";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(player.radius + 3, 0);
      ctx.lineTo(-player.radius + 1, player.radius * 0.85);
      ctx.lineTo(-player.radius * 0.45, 0);
      ctx.lineTo(-player.radius + 1, -player.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Thruster core
      ctx.fillStyle = player.surface === "zero" ? "#67e8f9" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(1, 0, 4 + Math.sin(time * 9) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _renderWorldPrompts(ctx, level, player, hoveredBrush, nearestBrush, exitUnlocked) {
      const targetBrush = hoveredBrush || nearestBrush;
      if (targetBrush) {
        const comm = level.commutators.find((c) => c.brushes.some((b) => b.id === targetBrush.id));
        if (comm) {
          const bx = comm.x + Math.cos(targetBrush.angle) * (comm.radius + 17);
          const by = comm.y + Math.sin(targetBrush.angle) * (comm.radius + 17);
          const label = `${targetBrush.id}: ${targetBrush.desc} (${targetBrush.engaged ? "ON" : "OFF"})`;

          ctx.save();
          ctx.font = "700 11px Consolas, monospace";
          const tw = ctx.measureText(label).width + 18;
          const px = Math.min(Math.max(tw * 0.5 + 26, bx), this.width - tw * 0.5 - 26);
          const py = by < 70 ? by + 30 : by - 26;

          ctx.fillStyle = "rgba(6, 13, 27, 0.92)";
          ctx.strokeStyle = targetBrush.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(px - tw * 0.5, py - 11, tw, 22, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#f8fafc";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, px, py + 0.5);
          ctx.restore();
        }
      }

      // Subtle top-center tactical objective banner inside arena
      const collected = level.isotopes.filter((i) => i.collected).length;
      const total = level.isotopes.length;
      const statusText = exitUnlocked
        ? "AIRLOCK UNLOCKED — PROCEED TO EXTRACTION"
        : collected < total
        ? `OBJECTIVE: COLLECT ISOTOPES (${collected}/${total}) & ROUTE BRUSH POWER`
        : "ALL CORES SECURED — ENGAGE AIRLOCK BRUSH TO EXTRACT";

      ctx.save();
      ctx.font = "700 11px Consolas, monospace";
      const sw = ctx.measureText(statusText).width + 26;
      ctx.fillStyle = "rgba(5, 11, 24, 0.78)";
      ctx.strokeStyle = exitUnlocked ? "rgba(52, 211, 153, 0.55)" : "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(this.width * 0.5 - sw * 0.5, 4, sw, 18, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = exitUnlocked ? "#6ee7b7" : "#bae6fd";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(statusText, this.width * 0.5, 13);
      ctx.restore();
    }
  }

  /**
   * Raycasted vision cone polygon clipped cleanly against rectangular walls.
   */
  function computeConePolygon(ox, oy, angle, fov, range, walls) {
    const rays = 26;
    const pts = [];
    const halfFov = fov * 0.5;
    for (let i = 0; i <= rays; i++) {
      const a = angle - halfFov + (fov * i) / rays;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      let closest = range;

      for (const w of walls) {
        const t = rayRectIntersect(ox, oy, dx, dy, w);
        if (t !== null && t < closest) {
          closest = t;
        }
      }
      pts.push({ x: ox + dx * closest, y: oy + dy * closest });
    }
    return pts;
  }

  function rayRectIntersect(ox, oy, dx, dy, rect) {
    const invX = dx !== 0 ? 1 / dx : 1e9;
    const invY = dy !== 0 ? 1 / dy : 1e9;

    const t1 = (rect.x - ox) * invX;
    const t2 = (rect.x + rect.w - ox) * invX;
    const t3 = (rect.y - oy) * invY;
    const t4 = (rect.y + rect.h - oy) * invY;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  function hasLineOfSight(x1, y1, x2, y2, walls) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return true;
    const nx = dx / dist;
    const ny = dy / dist;
    for (const w of walls) {
      const t = rayRectIntersect(x1, y1, nx, ny, w);
      if (t !== null && t < dist - 2) {
        return false;
      }
    }
    return true;
  }

  global.LabRenderer = LabRenderer;
  global.GeometryUtils = {
    computeConePolygon,
    rayRectIntersect,
    hasLineOfSight,
  };
})(window);
