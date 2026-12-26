(() => {
  'use strict';

  const GRID_COLS = 120;
  const GRID_ROWS = 36;
  const PX_W = GRID_COLS;      // 120px wide
  const PX_H = GRID_ROWS * 2;  // 72px tall (sampled as 36 rows of ▀▄█)
  const FLOOR_Y = 66;          // Strict floor baseline; all bodies/props stay <= 64.5

  const EXERCISE_ALIASES = {
    a1: 'pushups',
    a2: 'rows',
    a3: 'lateral_raises',
    a4: 'goblet_squats',
    a5: 'leg_raises',
    b1: 'ohp',
    b2: 'single_row',
    b3: 'rear_delts',
    b4: 'rdl',
    b5: 'weighted_crunches'
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpPt(p1, p2, t) {
    return { x: lerp(p1.x, p2.x, t), y: lerp(p1.y, p2.y, t) };
  }

  function easeInOut(t) {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
  }

  function pingPong(phase01) {
    const p = ((phase01 % 1) + 1) % 1;
    return easeInOut(p < 0.5 ? p * 2 : (1 - p) * 2);
  }

  // =========================================================================
  // OFFSCREEN CANVAS & HALF-BLOCK RASTERIZER
  // =========================================================================
  function createCanvasSurface() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const canvas = document.createElement('canvas');
    canvas.width = PX_W;
    canvas.height = PX_H;
    const ctx = canvas.getContext ? canvas.getContext('2d', { willReadFrequently: true }) : null;
    if (!ctx) return null;
    return { canvas, ctx };
  }

  function rasterizeCanvasToHalfBlocks(ctx) {
    const img = ctx.getImageData(0, 0, PX_W, PX_H).data;
    const lines = [];
    for (let row = 0; row < GRID_ROWS; row += 1) {
      const yTop = row * 2;
      const yBot = row * 2 + 1;
      let line = '';
      for (let col = 0; col < GRID_COLS; col += 1) {
        const aTop = img[(yTop * PX_W + col) * 4 + 3] >= 115;
        const aBot = img[(yBot * PX_W + col) * 4 + 3] >= 115;
        if (aTop && aBot) line += '█';
        else if (aTop && !aBot) line += '▀';
        else if (!aTop && aBot) line += '▄';
        else line += ' ';
      }
      lines.push(line);
    }
    return lines.join('\n');
  }

  // =========================================================================
  // SLENDER GEOMETRIC RIG PRIMITIVES (6.5 Heads Tall, Rounded Caps, Floor Clamped)
  // =========================================================================
  function clampY(y, radius = 0) {
    return Math.min(y, FLOOR_Y - radius - 0.6);
  }

  function drawCircle(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, clampY(cy, r), r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const maxY = FLOOR_Y - 0.6;
    const clampedH = Math.max(0, Math.min(h, maxY - y));
    if (clampedH <= 0 || w <= 0) return;
    const rad = Math.min(r, w / 2, clampedH / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + clampedH - rad);
    ctx.quadraticCurveTo(x + w, y + clampedH, x + w - rad, y + clampedH);
    ctx.lineTo(x + rad, y + clampedH);
    ctx.quadraticCurveTo(x, y + clampedH, x, y + clampedH - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawLimb(ctx, x1, y1, x2, y2, width) {
    const r = width / 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, clampY(y1, r));
    ctx.lineTo(x2, clampY(y2, r));
    ctx.stroke();
  }

  function drawBentLimb(ctx, x1, y1, xm, ym, x2, y2, width) {
    const r = width / 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, clampY(y1, r));
    ctx.lineTo(xm, clampY(ym, r));
    ctx.lineTo(x2, clampY(y2, r));
    ctx.stroke();
  }

  // Slender V-taper front torso (shoulderWidth ~ 13, hipWidth ~ 9.4) + separated head (r = 4.2)
  function drawFrontSilhouette(ctx, cx, topY, breath = 0, tallStretch = 0) {
    const headR = 4.1;
    const headY = topY - 7.0 - tallStretch * 0.5;
    drawCircle(ctx, cx, headY, headR);

    const shHalf = (13.0 + breath * 0.8) / 2;
    const hipHalf = 4.6;
    const torsoH = 20.5 + tallStretch;
    const botY = topY + torsoH;
    const r = 2.2;

    ctx.beginPath();
    ctx.moveTo(cx - shHalf + r, topY);
    ctx.lineTo(cx + shHalf - r, topY);
    ctx.quadraticCurveTo(cx + shHalf, topY, cx + shHalf, topY + r);
    ctx.lineTo(cx + hipHalf, botY - 1.5);
    ctx.quadraticCurveTo(cx + hipHalf, botY, cx + hipHalf - 1.5, botY);
    ctx.lineTo(cx - hipHalf + 1.5, botY);
    ctx.quadraticCurveTo(cx - hipHalf, botY, cx - hipHalf, botY - 1.5);
    ctx.lineTo(cx - shHalf, topY + r);
    ctx.quadraticCurveTo(cx - shHalf, topY, cx - shHalf + r, topY);
    ctx.closePath();
    ctx.fill();
  }

  function drawFrontLegs(ctx, cx, hipY, footY, spread = 0) {
    const legW = 3.8;
    drawLimb(ctx, cx - 2.9 - spread * 0.2, hipY, cx - 3.2 - spread, footY, legW);
    drawLimb(ctx, cx + 2.9 + spread * 0.2, hipY, cx + 3.2 + spread, footY, legW);
  }

  function drawDumbbell(ctx, cx, cy, w = 6.2, h = 3.0) {
    drawRoundRect(ctx, cx - w / 2, cy - h / 2, w, h, 0.8);
  }

  function drawFloor(ctx) {
    ctx.fillRect(14, FLOOR_Y, PX_W - 28, 1.3);
  }

  // Helper to draw a side-profile skeleton rig with guaranteed separated head & slender proportions
  function drawSideRig(ctx, rig) {
    const torsoW = rig.torsoW || 5.2;
    const legW = rig.legW || 3.8;
    const armW = rig.armW || 3.0;
    const headR = rig.headR || 4.1;

    // 1. Separated Head
    drawCircle(ctx, rig.head.x, rig.head.y, headR);

    // 2. Straight or articulated spine
    drawLimb(ctx, rig.hip.x, rig.hip.y, rig.shoulder.x, rig.shoulder.y, torsoW);

    // 3. Legs (support back leg if provided)
    if (rig.knee2 && rig.ankle2) {
      drawBentLimb(ctx, rig.hip.x, rig.hip.y, rig.knee2.x, rig.knee2.y, rig.ankle2.x, rig.ankle2.y, legW);
    }
    drawBentLimb(ctx, rig.hip.x, rig.hip.y, rig.knee.x, rig.knee.y, rig.ankle.x, rig.ankle.y, legW);

    // 4. Support arm if provided
    if (rig.elbow2 && rig.hand2) {
      drawBentLimb(ctx, rig.shoulder.x, rig.shoulder.y, rig.elbow2.x, rig.elbow2.y, rig.hand2.x, rig.hand2.y, armW);
    }

    // 5. Working arm
    drawBentLimb(ctx, rig.shoulder.x, rig.shoulder.y, rig.elbow.x, rig.elbow.y, rig.hand.x, rig.hand.y, armW);
  }

  function interpolateRig(a, b, k) {
    const out = {
      head: lerpPt(a.head, b.head, k),
      shoulder: lerpPt(a.shoulder, b.shoulder, k),
      elbow: lerpPt(a.elbow, b.elbow, k),
      hand: lerpPt(a.hand, b.hand, k),
      hip: lerpPt(a.hip, b.hip, k),
      knee: lerpPt(a.knee, b.knee, k),
      ankle: lerpPt(a.ankle, b.ankle, k)
    };
    if (a.elbow2 && b.elbow2 && a.hand2 && b.hand2) {
      out.elbow2 = lerpPt(a.elbow2, b.elbow2, k);
      out.hand2 = lerpPt(a.hand2, b.hand2, k);
    }
    if (a.knee2 && b.knee2 && a.ankle2 && b.ankle2) {
      out.knee2 = lerpPt(a.knee2, b.knee2, k);
      out.ankle2 = lerpPt(a.ankle2, b.ankle2, k);
    }
    return out;
  }

  // =========================================================================
  // SCENE DRAWERS (Slender 120x72 Rig)
  // =========================================================================
  const SCENE_DRAWERS = {
    idle: {
      cycleMs: 3200,
      keyframe: 0.25,
      caption: 'ready.',
      draw(ctx, k) {
        const breath = Math.sin(k * Math.PI * 2) * 0.5 + 0.5;
        const cx = 60;
        const topY = 19.0 - breath * 0.5;
        drawFrontSilhouette(ctx, cx, topY, breath * 0.6, 0);
        // Slim arms with clear 2.3px negative-space gap from torso
        drawLimb(ctx, cx - 8.8, topY + 2.0, cx - 9.2, 39.5, 3.0);
        drawLimb(ctx, cx + 8.8, topY + 2.0, cx + 9.2, 39.5, 3.0);
        drawFrontLegs(ctx, cx, 39.5, 63.2, 0);
        // Minimal floor dumbbells
        drawDumbbell(ctx, 84, 63.6, 6.0, 2.8);
        drawDumbbell(ctx, 93, 63.6, 6.0, 2.8);
        drawFloor(ctx);
      }
    },

    finish: {
      cycleMs: 2600,
      keyframe: 1.0,
      caption: 'session logged.',
      draw(ctx, k) {
        const snap = easeInOut(Math.min(1, k * 1.4));
        const cx = 60;
        const topY = 18.0 - snap * 0.8;
        drawFrontSilhouette(ctx, cx, topY, 0.5, snap * 0.8);
        drawLimb(ctx, cx - 9.0, topY + 2.0, cx - 9.4, 39.0, 3.0);
        drawLimb(ctx, cx + 9.0, topY + 2.0, cx + 9.4, 39.0, 3.0);
        drawFrontLegs(ctx, cx, 39.0, 62.5, 0.5);
        // Clean solid-block underline stamp
        const barW = Math.max(8, Math.round(76 * snap));
        ctx.fillRect(cx - barW / 2, FLOOR_Y, barW, 2.0);
        if (snap > 0.7) {
          ctx.fillRect(cx - 38, FLOOR_Y - 2, 1.5, 4);
          ctx.fillRect(cx + 36.5, FLOOR_Y - 2, 1.5, 4);
        }
      }
    },

    // --- WORKOUT A ---
    pushups: {
      cycleMs: 1300,
      keyframe: 0.75,
      caption: 'chest to floor, slow descent.',
      draw(ctx, k) {
        // Elevated block on right (clamped strictly above FLOOR_Y)
        drawRoundRect(ctx, 83, 53, 14, 12.2, 1.2);

        const topPlank = {
          head: { x: 28.5, y: 39.0 },
          shoulder: { x: 37.5, y: 42.5 },
          elbow: { x: 37.0, y: 53.0 },
          hand: { x: 36.5, y: 63.5 },
          hip: { x: 61.5, y: 48.0 },
          knee: { x: 73.5, y: 50.8 },
          ankle: { x: 85.0, y: 52.8 }
        };
        const bottomPlank = {
          head: { x: 29.5, y: 54.5 },
          shoulder: { x: 38.5, y: 58.2 },
          elbow: { x: 45.5, y: 56.8 },
          hand: { x: 36.5, y: 63.5 },
          hip: { x: 62.0, y: 56.0 },
          knee: { x: 73.5, y: 54.4 },
          ankle: { x: 85.0, y: 52.8 }
        };

        drawSideRig(ctx, interpolateRig(topPlank, bottomPlank, k));
        drawFloor(ctx);
      }
    },

    rows: {
      cycleMs: 1200,
      keyframe: 0.85,
      caption: 'flat back, pull to lower ribs.',
      draw(ctx, k) {
        // Rigid straight 40-deg spine from hip (50, 39.5) to shoulder (66, 26.5), head separated along spine
        const bottom = {
          head: { x: 73.5, y: 20.5 },
          shoulder: { x: 66.0, y: 26.5 },
          hip: { x: 50.0, y: 39.5 },
          knee: { x: 53.0, y: 51.5 },
          ankle: { x: 52.0, y: 63.5 },
          elbow: { x: 66.0, y: 40.0 },
          hand: { x: 66.0, y: 53.5 }
        };
        const top = {
          ...bottom,
          elbow: { x: 51.5, y: 28.0 },
          hand: { x: 51.0, y: 39.5 }
        };
        const rig = interpolateRig(bottom, top, k);
        drawSideRig(ctx, rig);
        drawDumbbell(ctx, rig.hand.x, rig.hand.y + 1.8, 6.5, 3.0);
        drawFloor(ctx);
      }
    },

    lateral_raises: {
      cycleMs: 1250,
      keyframe: 0.9,
      caption: 'lead with the elbows.',
      draw(ctx, k) {
        const cx = 60;
        const topY = 19.0;
        drawFrontSilhouette(ctx, cx, topY, 0.2, 0);
        drawFrontLegs(ctx, cx, 39.5, 63.2, 0);

        const angle = lerp(Math.PI * 0.46, 0.04, k);
        const len = 19.5;
        const lx = cx - 8.6 - Math.cos(angle) * len;
        const ly = topY + 2.0 + Math.sin(angle) * len;
        const rx = cx + 8.6 + Math.cos(angle) * len;
        const ry = topY + 2.0 + Math.sin(angle) * len;

        drawLimb(ctx, cx - 8.6, topY + 2.0, lx, ly, 3.0);
        drawLimb(ctx, cx + 8.6, topY + 2.0, rx, ry, 3.0);
        drawDumbbell(ctx, lx - 1, ly, 5.2, 2.8);
        drawDumbbell(ctx, rx + 1, ry, 5.2, 2.8);
        drawFloor(ctx);
      }
    },

    goblet_squats: {
      cycleMs: 1400,
      keyframe: 0.85,
      caption: 'chest upright, break parallel.',
      draw(ctx, k) {
        // Clean 3/4 side-profile squat: upright chest, hips dropping down & back to parallel
        const standing = {
          head: { x: 60.0, y: 11.5 },
          shoulder: { x: 59.0, y: 20.5 },
          hip: { x: 58.0, y: 39.5 },
          knee: { x: 59.5, y: 51.5 },
          ankle: { x: 59.0, y: 63.5 },
          elbow: { x: 61.5, y: 30.0 },
          hand: { x: 66.5, y: 26.5 }
        };
        const deep = {
          head: { x: 56.5, y: 24.5 },
          shoulder: { x: 55.0, y: 33.5 },
          hip: { x: 47.0, y: 51.5 },
          knee: { x: 66.5, y: 51.0 },
          ankle: { x: 59.0, y: 63.5 },
          elbow: { x: 59.0, y: 42.0 },
          hand: { x: 64.5, y: 37.5 }
        };
        const rig = interpolateRig(standing, deep, k);
        drawSideRig(ctx, rig);
        // Solid goblet block held cleanly in front of chest
        drawRoundRect(ctx, rig.hand.x - 1.5, rig.hand.y - 3.0, 5.0, 6.0, 1.0);
        drawFloor(ctx);
      }
    },

    leg_raises: {
      cycleMs: 1350,
      keyframe: 0.85,
      caption: 'curl tailbone, slow uncurl.',
      draw(ctx, k) {
        // Lying flat on floor, head cleanly separated on left, legs curling pelvis up at top
        const curl = Math.max(0, (k - 0.55) / 0.45);
        const legAngle = lerp(0.05, Math.PI * 0.58, k);
        const legLen = 25.5;
        const hipX = 56;
        const hipY = 63.0 - curl * 5.2;
        const kneeX = hipX + Math.cos(legAngle) * (legLen * 0.5);
        const kneeY = hipY - Math.sin(legAngle) * (legLen * 0.5);
        const ankleX = hipX + Math.cos(legAngle) * legLen;
        const ankleY = hipY - Math.sin(legAngle) * legLen;

        drawSideRig(ctx, {
          head: { x: 26.0, y: 60.8 },
          shoulder: { x: 35.5, y: 62.6 },
          elbow: { x: 43.0, y: 63.2 },
          hand: { x: 50.0, y: 63.4 },
          hip: { x: hipX, y: hipY },
          knee: { x: kneeX, y: kneeY },
          ankle: { x: ankleX, y: ankleY }
        });
        drawFloor(ctx);
      }
    },

    // --- WORKOUT B ---
    ohp: {
      cycleMs: 1250,
      keyframe: 0.9,
      caption: 'full lockout, ribs down.',
      draw(ctx, k) {
        const cx = 60;
        const topY = 21.0;
        drawFrontSilhouette(ctx, cx, topY, 0.2, 0);
        drawFrontLegs(ctx, cx, 41.5, 63.2, 0);

        const handY = lerp(20.5, 6.5, k);
        const handXOff = lerp(12.5, 9.5, k);
        const elbowXOff = lerp(14.0, 10.2, k);
        const elbowY = lerp(28.5, 13.5, k);

        drawBentLimb(ctx, cx - 8.6, topY + 2.0, cx - elbowXOff, elbowY, cx - handXOff, handY, 3.0);
        drawBentLimb(ctx, cx + 8.6, topY + 2.0, cx + elbowXOff, elbowY, cx + handXOff, handY, 3.0);
        drawDumbbell(ctx, cx - handXOff, handY - 1.8, 5.8, 2.8);
        drawDumbbell(ctx, cx + handXOff, handY - 1.8, 5.8, 2.8);
        drawFloor(ctx);
      }
    },

    single_row: {
      cycleMs: 1250,
      keyframe: 0.85,
      caption: 'full stretch, drive to hip.',
      draw(ctx, k) {
        // Bench block on right
        drawRoundRect(ctx, 68, 49, 22, 16.2, 1.2);

        const bottom = {
          head: { x: 73.5, y: 26.5 },
          shoulder: { x: 65.0, y: 30.5 },
          hip: { x: 45.0, y: 37.5 },
          knee: { x: 44.0, y: 50.5 },
          ankle: { x: 43.0, y: 63.5 },
          knee2: { x: 62.0, y: 47.0 },
          ankle2: { x: 72.0, y: 48.0 },
          elbow2: { x: 68.0, y: 39.5 },
          hand2: { x: 70.0, y: 48.0 },
          elbow: { x: 63.5, y: 43.5 },
          hand: { x: 63.0, y: 56.0 }
        };
        const top = {
          ...bottom,
          elbow: { x: 47.0, y: 28.0 },
          hand: { x: 49.0, y: 39.5 }
        };
        const rig = interpolateRig(bottom, top, k);
        drawSideRig(ctx, rig);
        drawDumbbell(ctx, rig.hand.x, rig.hand.y + 1.8, 6.2, 3.0);
        drawFloor(ctx);
      }
    },

    rear_delts: {
      cycleMs: 1250,
      keyframe: 0.85,
      caption: 'shoulders down, sweep wide.',
      draw(ctx, k) {
        // Slender 3/4 hinged view sweeping light dumbbells wide
        const cx = 60;
        drawCircle(ctx, cx, 16.5, 4.1);
        drawRoundRect(ctx, cx - 6.2, 23.5, 12.4, 16.5, 2.8);
        drawFrontLegs(ctx, cx, 39.5, 63.2, 1.2);

        const spread = lerp(4.0, 22.0, k);
        const handY = lerp(42.0, 25.0, k);
        drawLimb(ctx, cx - 8.4, 25.5, cx - 8.4 - spread, handY, 2.9);
        drawLimb(ctx, cx + 8.4, 25.5, cx + 8.4 + spread, handY, 2.9);
        drawDumbbell(ctx, cx - 8.4 - spread, handY, 4.6, 2.6);
        drawDumbbell(ctx, cx + 8.4 + spread, handY, 4.6, 2.6);
        drawFloor(ctx);
      }
    },

    rdl: {
      cycleMs: 1350,
      keyframe: 0.85,
      caption: 'hips back, stop when hips halt.',
      draw(ctx, k) {
        const upright = {
          head: { x: 60.0, y: 11.5 },
          shoulder: { x: 60.0, y: 20.5 },
          hip: { x: 60.0, y: 39.5 },
          knee: { x: 60.0, y: 51.5 },
          ankle: { x: 60.0, y: 63.5 },
          elbow: { x: 61.0, y: 30.5 },
          hand: { x: 62.5, y: 41.0 }
        };
        const hinged = {
          head: { x: 75.0, y: 35.5 },
          shoulder: { x: 66.0, y: 37.5 },
          hip: { x: 46.5, y: 41.5 },
          knee: { x: 57.5, y: 52.0 },
          ankle: { x: 60.0, y: 63.5 },
          elbow: { x: 65.0, y: 47.0 },
          hand: { x: 64.0, y: 55.5 }
        };
        const rig = interpolateRig(upright, hinged, k);
        drawSideRig(ctx, rig);
        drawDumbbell(ctx, rig.hand.x, rig.hand.y + 1.8, 6.4, 3.0);
        drawFloor(ctx);
      }
    },

    weighted_crunches: {
      cycleMs: 1300,
      keyframe: 0.85,
      caption: 'curl ribs toward the hips.',
      draw(ctx, k) {
        // Lying flat on floor, knees bent ~90deg, feet planted, only upper torso + head curling ~35deg
        const flat = {
          head: { x: 27.5, y: 60.8 },
          shoulder: { x: 37.0, y: 62.2 },
          hip: { x: 56.5, y: 63.0 },
          knee: { x: 69.5, y: 48.5 },
          ankle: { x: 81.5, y: 63.5 },
          elbow: { x: 43.0, y: 61.5 },
          hand: { x: 46.0, y: 56.5 }
        };
        const curled = {
          head: { x: 33.5, y: 45.5 },
          shoulder: { x: 41.0, y: 51.5 },
          hip: { x: 56.5, y: 63.0 },
          knee: { x: 69.5, y: 48.5 },
          ankle: { x: 81.5, y: 63.5 },
          elbow: { x: 47.5, y: 53.5 },
          hand: { x: 49.5, y: 48.5 }
        };
        const rig = interpolateRig(flat, curled, k);
        drawSideRig(ctx, rig);
        drawDumbbell(ctx, rig.hand.x, rig.hand.y - 2.2, 6.0, 3.4);
        drawFloor(ctx);
      }
    },

    // --- HABITS & REST ---
    posture: {
      cycleMs: 1600,
      keyframe: 0.85,
      caption: 'shoulders back.',
      draw(ctx, k) {
        // Vertical wall bar on left
        ctx.fillRect(28, 8, 3.0, FLOOR_Y - 8);

        const cx = 62;
        const topY = 19.0;
        drawFrontSilhouette(ctx, cx, topY, 0.3, 0);
        drawFrontLegs(ctx, cx, 39.5, 63.2, 0);

        const elbowY = lerp(29.5, 16.5, k);
        const handY = lerp(19.0, 6.5, k);
        const handXOff = lerp(14.5, 10.0, k);
        drawBentLimb(ctx, cx - 8.6, topY + 2.0, cx - 15.0, elbowY, cx - handXOff, handY, 2.9);
        drawBentLimb(ctx, cx + 8.6, topY + 2.0, cx + 15.0, elbowY, cx + handXOff, handY, 2.9);
        drawFloor(ctx);
      }
    },

    rest: {
      cycleMs: 2400,
      keyframe: 0,
      caption: '90s — breathe.',
      draw(ctx, k, opts) {
        const breath = Math.sin(k * Math.PI * 2) * 0.5 + 0.5;
        const cx = 42;
        const topY = 19.0 - breath * 0.5;
        drawFrontSilhouette(ctx, cx, topY, breath * 0.6, 0);
        drawLimb(ctx, cx - 8.8, topY + 2.0, cx - 9.2, 39.5, 3.0);
        drawBentLimb(ctx, cx + 8.6, topY + 2.0, cx + 13.0, 30.0, cx + 7.5, 36.5, 3.0);
        drawFrontLegs(ctx, cx, 39.5, 63.2, 0.5);

        // Minimal solid-block progress bar on right
        const totalMs = Math.max(1000, (opts && opts.totalMs) || 90000);
        const remMs = Math.max(0, Math.min(totalMs, (opts && typeof opts.remainingMs === 'number') ? opts.remainingMs : totalMs));
        const ratio = 1 - remMs / totalMs;
        const barX = 68;
        const barY = 36;
        const barW = 34;
        const barH = 6;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(barX, barY, barW, barH);
        const fillW = Math.round((barW - 2.4) * ratio);
        if (fillW > 0) {
          ctx.fillRect(barX + 1.2, barY + 1.2, fillW, barH - 2.4);
        }
        drawFloor(ctx);
      }
    },

    rest_ready: {
      cycleMs: 900,
      keyframe: 0.5,
      caption: 'next set.',
      draw(ctx, k) {
        const cx = 60;
        const topY = 18.0 - k * 0.6;
        drawFrontSilhouette(ctx, cx, topY, 0.6, 0.4);
        drawLimb(ctx, cx - 8.8, topY + 2.0, cx - 9.2, 39.2, 3.0);
        drawLimb(ctx, cx + 8.8, topY + 2.0, cx + 9.2, 39.2, 3.0);
        drawFrontLegs(ctx, cx, 39.2, 63.2, 0);
        drawFloor(ctx);
      }
    },

    protein: {
      cycleMs: 1400,
      keyframe: 1.0,
      caption: 'fuel: 0/100g.',
      draw(ctx, k, opts) {
        const grams = Math.max(0, (opts && opts.grams) || 0);
        const targetRatio = Math.max(0, Math.min(1, grams / 100));
        const cx = 60;
        const cupW = 28;
        const cupH = 40;
        const cupX = cx - cupW / 2;
        const cupY = 21;

        // Clean geometric cap lid
        drawRoundRect(ctx, cupX - 1.5, cupY - 5.5, cupW + 3, 4.0, 1.2);
        // Shaker body
        ctx.lineWidth = 1.8;
        ctx.strokeRect(cupX, cupY, cupW, cupH);

        const maxInnerH = cupH - 4.4;
        const fillH = Math.round(maxInnerH * targetRatio);
        if (fillH > 0) {
          const wave = Math.sin(k * Math.PI * 2) * 0.7;
          ctx.fillRect(cupX + 2.4, cupY + cupH - 2.2 - fillH + wave * 0.3, cupW - 4.8, fillH);
        }

        // Graduation ticks
        ctx.fillRect(cupX + cupW + 3, cupY + 2, 4, 1.4);
        ctx.fillRect(cupX + cupW + 3, cupY + cupH / 2, 3, 1.4);
        drawFloor(ctx);
      }
    },

    load: {
      cycleMs: 900,
      keyframe: 1.0,
      caption: 'load updated.',
      draw(ctx, k) {
        const cx = 60;
        const cy = 36;
        const lock = easeInOut(k);
        ctx.fillRect(cx - 26, cy - 2.0, 52, 4.0);
        const slide = lerp(9.0, 0, lock);
        drawRoundRect(ctx, cx - 18 - slide, cy - 13, 5.5, 26, 1.2);
        drawRoundRect(ctx, cx - 25 - slide * 1.4, cy - 9, 4.5, 18, 1.2);
        drawRoundRect(ctx, cx + 12.5 + slide, cy - 13, 5.5, 26, 1.2);
        drawRoundRect(ctx, cx + 20.5 + slide * 1.4, cy - 9, 4.5, 18, 1.2);
        drawFloor(ctx);
      }
    },

    tab_switch: {
      cycleMs: 400,
      keyframe: 1.0,
      caption: 'workout a.',
      draw(ctx, k) {
        const barW = Math.round(lerp(12, 82, k));
        ctx.fillRect(60 - barW / 2, 35, barW, 2.8);
        drawFloor(ctx);
      }
    }
  };

  // =========================================================================
  // STAGE CONTROLLER (Single requestAnimationFrame + Battery Visibility Guard)
  // =========================================================================
  function createAsciiStage({ preEl, captionEl, isReducedMotion }) {
    const surface = createCanvasSurface();
    let rafId = null;
    let timeoutId = null;
    let currentScene = 'idle';
    let currentOptions = {};
    let idleDoneFlag = false;
    let isPausedByVisibility = false;
    let lastDrawTimestamp = 0;
    let startTimestamp = 0;

    function reduced() {
      if (typeof isReducedMotion === 'function') return Boolean(isReducedMotion());
      return Boolean(
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    }

    function stop() {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    }

    function renderPose(drawerKey, k, opts, captionOverride) {
      const def = SCENE_DRAWERS[drawerKey] || SCENE_DRAWERS.idle;
      if (surface && preEl) {
        const { ctx } = surface;
        ctx.clearRect(0, 0, PX_W, PX_H);
        ctx.fillStyle = '#111111';
        ctx.strokeStyle = '#111111';
        def.draw(ctx, k, opts);
        preEl.textContent = rasterizeCanvasToHalfBlocks(ctx);
      }
      if (captionEl && typeof captionOverride === 'string') {
        captionEl.textContent = captionOverride;
      }
    }

    function resolveCaption(key, opts) {
      if (opts && typeof opts.caption === 'string') return opts.caption;
      if (key === 'idle') return idleDoneFlag ? 'done for today.' : 'ready.';
      if (key === 'rest') {
        const secs = Math.max(0, Math.ceil(((opts && opts.remainingMs) || 90000) / 1000));
        return `${secs}s — breathe.`;
      }
      if (key === 'rest_paused') return 'paused.';
      if (key === 'protein') {
        const g = Math.max(0, Math.round((opts && opts.grams) || 0));
        return g >= 90 ? 'protein target hit.' : `fuel: ${g}/100g.`;
      }
      if (key === 'tab_switch') {
        return `workout ${String((opts && opts.workoutId) || 'a').toLowerCase()}.`;
      }
      if (key === 'finish') {
        const d = String((opts && opts.dateLabel) || 'today').toLowerCase();
        return `session logged // ${d}`;
      }
      const def = SCENE_DRAWERS[key] || SCENE_DRAWERS.idle;
      return def.caption;
    }

    function startLoop(key, opts) {
      if (reduced() || isPausedByVisibility || typeof requestAnimationFrame !== 'function') {
        return;
      }
      const drawerKey = key === 'rest_paused' ? 'rest' : key;
      const def = SCENE_DRAWERS[drawerKey] || SCENE_DRAWERS.idle;
      const isFiniteReps = typeof opts.reps === 'number' && opts.reps > 0;
      const isOneShot = key === 'finish' || key === 'tab_switch' || key === 'load';
      const repCycleMs = opts.repCycleMs || 1000;
      const cycleMs = isFiniteReps ? repCycleMs : def.cycleMs;

      startTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
      lastDrawTimestamp = 0;

      function tick(now) {
        if (currentScene !== key || isPausedByVisibility) {
          rafId = null;
          return;
        }
        if (now - lastDrawTimestamp >= 95) {
          lastDrawTimestamp = now;
          const elapsed = now - startTimestamp;

          if (isFiniteReps) {
            const totalDuration = opts.reps * repCycleMs;
            if (elapsed >= totalDuration) {
              stop();
              if (typeof opts.onComplete === 'function') opts.onComplete();
              return;
            }
            const k = pingPong(elapsed / repCycleMs);
            renderPose(drawerKey, k, currentOptions, resolveCaption(key, currentOptions));
          } else if (isOneShot) {
            const k = Math.min(1, elapsed / cycleMs);
            renderPose(drawerKey, k, currentOptions, resolveCaption(key, currentOptions));
            if (k >= 1 && key === 'tab_switch') {
              stop();
              if (typeof opts.onComplete === 'function') opts.onComplete();
              return;
            }
          } else {
            const phase = (elapsed % cycleMs) / cycleMs;
            const k = key === 'idle' || key === 'rest' || key === 'protein' ? phase : pingPong(phase);
            renderPose(drawerKey, k, currentOptions, resolveCaption(key, currentOptions));
          }
        }
        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
    }

    function play(sceneName, options = {}) {
      stop();
      const key = EXERCISE_ALIASES[sceneName] || sceneName || 'idle';
      currentScene = key;
      currentOptions = { ...options };

      if (typeof options.isDoneToday === 'boolean') {
        idleDoneFlag = options.isDoneToday;
      }

      const drawerKey = key === 'rest_paused' ? 'rest' : key;
      const def = SCENE_DRAWERS[drawerKey] || SCENE_DRAWERS.idle;
      const caption = resolveCaption(key, currentOptions);

      const initialK = reduced() ? def.keyframe : (key === 'protein' ? 0.5 : 0);
      renderPose(drawerKey, initialK, currentOptions, caption);

      if (reduced()) {
        if (typeof options.onComplete === 'function' && (options.reps || options.durationMs || key === 'finish' || key === 'tab_switch')) {
          const wait = options.durationMs || (key === 'tab_switch' ? 120 : 600);
          timeoutId = setTimeout(() => {
            stop();
            options.onComplete();
          }, wait);
        }
        return;
      }

      const explicitDuration = options.durationMs || (key === 'finish' ? 2800 : null);
      if (typeof explicitDuration === 'number' && explicitDuration > 0) {
        timeoutId = setTimeout(() => {
          stop();
          if (typeof options.onComplete === 'function') options.onComplete();
        }, explicitDuration);
      }

      if (key !== 'rest_paused') {
        startLoop(key, currentOptions);
      }
    }

    function updateRest(remainingMs, totalMs) {
      currentOptions.remainingMs = remainingMs;
      if (typeof totalMs === 'number') currentOptions.totalMs = totalMs;
      if (currentScene === 'rest' || currentScene === 'rest_paused') {
        renderPose('rest', 0, currentOptions, resolveCaption(currentScene, currentOptions));
      }
    }

    function setPaused(paused) {
      isPausedByVisibility = Boolean(paused);
      if (isPausedByVisibility) {
        if (rafId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!reduced() && currentScene !== 'rest_paused') {
        if (rafId === null) {
          startLoop(currentScene, currentOptions);
        }
      }
    }

    return {
      play,
      updateRest,
      setPaused,
      getScene: () => currentScene,
      hasActiveTimers: () => rafId !== null || timeoutId !== null,
      stop
    };
  }

  window.HediAsciiStage = {
    create: createAsciiStage
  };
})();
