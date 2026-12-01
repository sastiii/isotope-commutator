/**
 * Particle, trail, and moving conduit pulse effects for Isotope Commutator.
 */
(function (global) {
  class ParticleSystem {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.particles = [];
      this.trail = [];
      this.ambientMotes = [];
      this.conduitPulses = [];
      this._initAmbient();
    }

    _initAmbient() {
      this.ambientMotes = [];
      for (let i = 0; i < 42; i++) {
        this.ambientMotes.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 14,
          radius: 1 + Math.random() * 1.8,
          alpha: 0.15 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    reset() {
      this.particles = [];
      this.trail = [];
      this.conduitPulses = [];
    }

    addTrailPoint(x, y, speed, surfaceType) {
      if (speed < 8) return;
      let color = "#38bdf8";
      if (surfaceType === "zero") color = "#67e8f9";
      else if (surfaceType === "high") color = "#fbbf24";

      this.trail.push({
        x,
        y,
        life: 0.52,
        maxLife: 0.52,
        radius: surfaceType === "zero" ? 7.5 : 5.5,
        color,
      });

      if (this.trail.length > 40) {
        this.trail.shift();
      }
    }

    emitBurst(x, y, color, count = 16, speed = 130, life = 0.5) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const mag = speed * (0.4 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          radius: 1.8 + Math.random() * 2.5,
          life: life * (0.7 + Math.random() * 0.5),
          maxLife: life,
          color,
          drag: 2.8,
        });
      }
    }

    emitSpark(x, y, color = "#fde047", count = 8) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const mag = 55 + Math.random() * 120;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          radius: 1.5 + Math.random() * 1.8,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
          color,
          drag: 4.5,
        });
      }
    }

    emitMotionMote(x, y, vx, vy, surfaceType) {
      const color = surfaceType === "zero" ? "#7dd3fc" : surfaceType === "high" ? "#f59e0b" : "#38bdf8";
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: -vx * 0.18 + (Math.random() - 0.5) * 24,
        vy: -vy * 0.18 + (Math.random() - 0.5) * 24,
        radius: 1.6 + Math.random() * 1.6,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color,
        drag: 2.2,
      });
    }

    update(dt, time) {
      // Update player trail points
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) {
          this.trail.splice(i, 1);
        }
      }

      // Update bursts/sparks
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Update ambient cyclotron dust motes
      for (const m of this.ambientMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.phase += dt * 1.8;
        if (m.x < 0) m.x += this.width;
        if (m.x > this.width) m.x -= this.width;
        if (m.y < 0) m.y += this.height;
        if (m.y > this.height) m.y -= this.height;
      }

      // Animate continuous pulses along energized conduits
      this.pulsePhase = (time * 1.35) % 1;
    }

    render(ctx, time, energizedConduits) {
      // Ambient motes
      ctx.save();
      for (const m of this.ambientMotes) {
        const pulse = 0.6 + 0.4 * Math.sin(m.phase);
        ctx.fillStyle = `rgba(125, 211, 252, ${m.alpha * pulse})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moving energy particles along energized commutator conduits
      if (energizedConduits && energizedConduits.length > 0) {
        ctx.globalCompositeOperation = "lighter";
        for (const wire of energizedConduits) {
          const pts = wire.points;
          if (!pts || pts.length < 2) continue;
          const totalLen = wire.totalLen;
          if (totalLen <= 1) continue;
          const count = Math.max(2, Math.floor(totalLen / 95));
          for (let i = 0; i < count; i++) {
            const t = ((time * 0.55 + i / count) % 1 + 1) % 1;
            const pos = samplePolyline(pts, t * totalLen);
            ctx.fillStyle = wire.color || "#34d399";
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Player ribbon trail (connected glow spine + fading particles)
      if (this.trail.length > 1) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 1; i < this.trail.length; i++) {
          const prev = this.trail[i - 1];
          const curr = this.trail[i];
          if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 48) continue;
          const ratio = Math.max(0, curr.life / curr.maxLife);
          ctx.globalAlpha = ratio * 0.45;
          ctx.strokeStyle = curr.color;
          ctx.lineWidth = curr.radius * 1.15 * ratio;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        for (let i = 0; i < this.trail.length; i++) {
          const pt = this.trail[i];
          const ratio = Math.max(0, pt.life / pt.maxLife);
          ctx.globalAlpha = ratio * 0.42;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Active spark/burst particles
      ctx.globalCompositeOperation = "lighter";
      for (const p of this.particles) {
        const ratio = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.4 + 0.6 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function samplePolyline(points, targetDist) {
    let acc = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const seg = Math.hypot(dx, dy);
      if (acc + seg >= targetDist && seg > 0) {
        const localT = (targetDist - acc) / seg;
        return { x: a.x + dx * localT, y: a.y + dy * localT };
      }
      acc += seg;
    }
    return points[points.length - 1];
  }

  global.ParticleSystem = ParticleSystem;
})(window);
