(() => {
  'use strict';

  // =========================================================================
  // DECLARATIVE EXERCISE PROFILES (All 10 Workout A & B Exercises)
  // =========================================================================
  const EXERCISE_PROFILES = {
    a1: {
      id: 'a1',
      name: 'Pushups',
      entryLabel: 'PUSH-UP BOARD / PACE',
      targetReps: 10,
      tempo: { down: 3, hold: 1, up: 1 },
      phases: [
        { verb: 'LOWER', key: 'down', role: 'eccentric' },
        { verb: 'PAUSE', key: 'hold', role: 'hold' },
        { verb: 'PRESS', key: 'up', role: 'concentric' }
      ],
      unilateral: false,
      supportsTapMode: true,
      schematicType: 'pushup_board',
      modes: [
        {
          id: 'chest',
          label: 'CHEST (45°)',
          cue: 'Hands 1 palm wider than shoulders, mid-chest line. Elbows 45°; squeeze floor inward.'
        },
        {
          id: 'triceps',
          label: 'TRICEPS (TUCKED)',
          cue: 'Hands shoulder-width at lower ribs. Tuck elbows 15° tight to sides; drive through palms.'
        },
        {
          id: 'shoulders',
          label: 'SHOULDERS (FWD)',
          cue: 'Hands set slightly back & angled; lean crown forward ahead of hands to load front delts.'
        }
      ]
    },
    a2: {
      id: 'a2',
      name: 'Bent-Over Rows',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 11,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'PULL', key: 'up', role: 'concentric' },
        { verb: 'SQUEEZE', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'bent_row',
      modes: [
        {
          id: 'neutral',
          label: 'NEUTRAL GRIP',
          cue: '45° flat-back hinge, palms facing in. Sweep elbows back toward hip crease for lat bias.'
        },
        {
          id: 'pronated',
          label: 'PRONATED GRIP',
          cue: '45° flat-back hinge, palms facing shins. Pull slightly wider to target upper back & rhomboids.'
        }
      ]
    },
    a3: {
      id: 'a3',
      name: 'Lateral Raises',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 13,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'RAISE', key: 'up', role: 'concentric' },
        { verb: 'HOLD', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'lateral_raise',
      modes: [
        {
          id: 'scapular',
          label: '30° SCAPULAR',
          cue: 'Raise arms 30° forward of torso (not straight 90° sideways). Lead with elbows, traps relaxed.'
        },
        {
          id: 'strict',
          label: 'DEAD-STOP',
          cue: 'Pause beside outer thighs without swinging hips; stop right at shoulder height.'
        }
      ]
    },
    a4: {
      id: 'a4',
      name: 'Goblet Squats',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 11,
      tempo: { down: 3, hold: 1, up: 1 },
      phases: [
        { verb: 'LOWER', key: 'down', role: 'eccentric' },
        { verb: 'PAUSE', key: 'hold', role: 'hold' },
        { verb: 'PRESS', key: 'up', role: 'concentric' }
      ],
      unilateral: false,
      schematicType: 'goblet_squat',
      modes: [
        {
          id: 'flat',
          label: 'FLAT STANCE',
          cue: 'Feet shoulder-width, toes 15° out. Pin dumbbell to sternum; sit tall below parallel.'
        },
        {
          id: 'elevated',
          label: 'HEEL-ELEVATED',
          cue: 'Heels on 1–2cm plates. Keeps torso vertical and drives knees forward for quad emphasis.'
        }
      ]
    },
    a5: {
      id: 'a5',
      name: 'Pelvis-Curl Leg Raises',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 12,
      tempo: { down: 3, hold: 1, up: 1 },
      phases: [
        { verb: 'CURL', key: 'up', role: 'concentric' },
        { verb: 'HOLD', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'leg_raise',
      modes: [
        {
          id: 'straight',
          label: 'STRAIGHT LEG',
          cue: 'Anchor lower back flat into floor; peel tailbone 3–5cm off mat at the top of every rep.'
        },
        {
          id: 'tucked',
          label: 'SOFT KNEE',
          cue: 'Bend knees 25° to reduce hip-flexor strain while curling pelvis cleanly toward ribs.'
        }
      ]
    },
    b1: {
      id: 'b1',
      name: 'Overhead Press',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 9,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'PRESS', key: 'up', role: 'concentric' },
        { verb: 'HOLD', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'ohp',
      modes: [
        {
          id: 'neutral',
          label: 'NEUTRAL (45°)',
          cue: 'Elbows 35–45° forward in scapular plane. Keep ribs tucked down; lock out over mid-skull.'
        },
        {
          id: 'pronated',
          label: 'PRONATED',
          cue: 'Palms forward, forearms stacked vertically under wrists; squeeze glutes against arch.'
        }
      ]
    },
    b2: {
      id: 'b2',
      name: 'Single-Arm Row',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 11,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'PULL', key: 'up', role: 'concentric' },
        { verb: 'SQUEEZE', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: true,
      schematicType: 'single_row',
      modes: [
        {
          id: 'left',
          label: 'START LEFT',
          cue: 'Brace right hand on bench. Full lat stretch at bottom, sweep dumbbell back to left hip.'
        },
        {
          id: 'right',
          label: 'START RIGHT',
          cue: 'Brace left hand on bench. Full lat stretch at bottom, sweep dumbbell back to right hip.'
        }
      ]
    },
    b3: {
      id: 'b3',
      name: 'Rear Delt Flyes',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 15,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'PULL', key: 'up', role: 'concentric' },
        { verb: 'SQUEEZE', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'rear_delt',
      modes: [
        {
          id: 'wide',
          label: 'WIDE SWEEP',
          cue: 'Push knuckles wide toward walls without pinching upper traps; keep neck long.'
        },
        {
          id: 'angled',
          label: '45° BACK ARC',
          cue: 'Sweep elbows 45° back toward hips with neutral palms to isolate rear deltoids.'
        }
      ]
    },
    b4: {
      id: 'b4',
      name: 'Romanian Deadlift',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 11,
      tempo: { down: 3, hold: 1, up: 1 },
      phases: [
        { verb: 'HINGE', key: 'down', role: 'eccentric' },
        { verb: 'PAUSE', key: 'hold', role: 'hold' },
        { verb: 'DRIVE', key: 'up', role: 'concentric' }
      ],
      unilateral: false,
      schematicType: 'rdl',
      modes: [
        {
          id: 'standard',
          label: 'BILATERAL',
          cue: 'Keep shins vertical & knees soft. Push hips straight back; stop at mid-shin stretch.'
        },
        {
          id: 'close',
          label: 'SHAVE SHINS',
          cue: 'Keep dumbbells grazing thighs & shins with lats engaged so lower back never rounds.'
        }
      ]
    },
    b5: {
      id: 'b5',
      name: 'Weighted Crunches',
      entryLabel: 'OPEN CONSOLE',
      targetReps: 12,
      tempo: { down: 2, hold: 1, up: 1 },
      phases: [
        { verb: 'CURL', key: 'up', role: 'concentric' },
        { verb: 'HOLD', key: 'hold', role: 'hold' },
        { verb: 'LOWER', key: 'down', role: 'eccentric' }
      ],
      unilateral: false,
      schematicType: 'crunch',
      modes: [
        {
          id: 'sternum',
          label: 'CHEST ANCHOR',
          cue: 'Pin dumbbell to upper sternum; exhale fully and curl ribs down toward anchored pelvis.'
        },
        {
          id: 'reach',
          label: 'CEILING REACH',
          cue: 'Hold dumbbell arms-extended toward ceiling; peel shoulder blades cleanly off floor.'
        }
      ]
    }
  };

  // =========================================================================
  // MONOCHROME 1.5px SVG SCHEMATIC RENDERERS (Zero Rounded Corners)
  // =========================================================================
  function renderSchematicSvg(type, modeId, activeSide) {
    const svgOpen = '<svg class="console-svg" viewBox="0 0 320 124" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
    const svgClose = '</svg>';

    if (type === 'pushup_board') {
      const isChest = modeId === 'chest';
      const isTri = modeId === 'triceps';
      const isShld = modeId === 'shoulders';

      const slotStyle = (active) =>
        active
          ? 'fill="#000000" stroke="#000000" stroke-width="1.5"'
          : 'fill="#FFFFFF" stroke="#000000" stroke-width="1.2"';

      return (
        svgOpen +
        // Outer board frame + crosshair axes
        '<rect x="14" y="8" width="292" height="108" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<line x1="160" y1="8" x2="160" y2="116" stroke="#000000" stroke-width="1" stroke-dasharray="2 3"/>' +
        '<line x1="14" y1="60" x2="306" y2="60" stroke="#000000" stroke-width="1" stroke-dasharray="2 3"/>' +
        // Center PHONE HERE alignment box
        '<rect x="133" y="28" width="54" height="68" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<text x="160" y="59" text-anchor="middle" class="svg-mono">PHONE</text>' +
        '<text x="160" y="70" text-anchor="middle" class="svg-mono">HERE</text>' +
        // CHEST (45 deg) wide slots
        `<g transform="translate(42,54) rotate(-22)"><rect x="-8" y="-17" width="16" height="34" ${slotStyle(isChest)}/></g>` +
        `<g transform="translate(278,54) rotate(22)"><rect x="-8" y="-17" width="16" height="34" ${slotStyle(isChest)}/></g>` +
        // TRICEPS (15 deg tucked) inner vertical slots
        `<g transform="translate(92,62)"><rect x="-7" y="-16" width="14" height="32" ${slotStyle(isTri)}/></g>` +
        `<g transform="translate(228,62)"><rect x="-7" y="-16" width="14" height="32" ${slotStyle(isTri)}/></g>` +
        // SHOULDERS (forward lean) lower angled slots
        `<g transform="translate(66,92) rotate(-38)"><rect x="-7" y="-15" width="14" height="30" ${slotStyle(isShld)}/></g>` +
        `<g transform="translate(254,92) rotate(38)"><rect x="-7" y="-15" width="14" height="30" ${slotStyle(isShld)}/></g>` +
        // Mode-specific angle vectors
        (isChest
          ? '<line x1="42" y1="76" x2="26" y2="96" stroke="#000000" stroke-width="1.5"/>' +
            '<polygon points="24,99 30,96 26,91" fill="#000000"/>' +
            '<line x1="278" y1="76" x2="294" y2="96" stroke="#000000" stroke-width="1.5"/>' +
            '<polygon points="296,99 290,96 294,91" fill="#000000"/>' +
            '<text x="48" y="22" class="svg-mono-bold">45° ELBOW TRACK</text>'
          : '') +
        (isTri
          ? '<line x1="92" y1="82" x2="92" y2="105" stroke="#000000" stroke-width="1.5"/>' +
            '<polygon points="92,109 89,103 95,103" fill="#000000"/>' +
            '<line x1="228" y1="82" x2="228" y2="105" stroke="#000000" stroke-width="1.5"/>' +
            '<polygon points="228,109 225,103 231,103" fill="#000000"/>' +
            '<text x="86" y="22" class="svg-mono-bold">15° RIB TUCK</text>'
          : '') +
        (isShld
          ? '<line x1="160" y1="25" x2="160" y2="12" stroke="#000000" stroke-width="1.5"/>' +
            '<polygon points="160,9 156,15 164,15" fill="#000000"/>' +
            '<text x="202" y="22" class="svg-mono-bold">CROWN FWD LEAN</text>'
          : '') +
        svgClose
      );
    }

    if (type === 'bent_row') {
      const isNeutral = modeId === 'neutral';
      return (
        svgOpen +
        '<line x1="20" y1="112" x2="300" y2="112" stroke="#000000" stroke-width="1.5"/>' +
        // Side hinge figure geometry
        '<line x1="100" y1="112" x2="106" y2="82" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="106" y1="82" x2="92" y2="62" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="92" y1="62" x2="148" y2="28" stroke="#000000" stroke-width="2.2"/>' +
        '<circle cx="159" cy="21" r="6" fill="#000000"/>' +
        // 45 deg reference line
        '<line x1="92" y1="62" x2="150" y2="62" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        '<text x="30" y="24" class="svg-mono-bold">45° FLAT SPINE</text>' +
        // Arm pull trajectory to hip
        '<line x1="142" y1="32" x2="142" y2="88" stroke="#000000" stroke-width="1" stroke-dasharray="2 2"/>' +
        '<line x1="142" y1="88" x2="104" y2="62" stroke="#000000" stroke-width="1.5"/>' +
        '<polygon points="101,60 108,61 105,66" fill="#000000"/>' +
        '<rect x="135" y="88" width="14" height="6" fill="#000000"/>' +
        // Grip inset diagram on right
        '<rect x="208" y="24" width="90" height="72" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<text x="253" y="39" text-anchor="middle" class="svg-mono">GRIP AXIS</text>' +
        (isNeutral
          ? '<rect x="233" y="50" width="8" height="28" fill="#000000"/>' +
            '<rect x="265" y="50" width="8" height="28" fill="#000000"/>' +
            '<text x="253" y="90" text-anchor="middle" class="svg-mono-bold">PARALLEL</text>'
          : '<rect x="225" y="60" width="22" height="8" fill="#000000"/>' +
            '<rect x="259" y="60" width="22" height="8" fill="#000000"/>' +
            '<text x="253" y="90" text-anchor="middle" class="svg-mono-bold">OVERHAND</text>') +
        svgClose
      );
    }

    if (type === 'lateral_raise') {
      return (
        svgOpen +
        // Top-down torso
        '<rect x="136" y="42" width="48" height="22" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<circle cx="160" cy="53" r="8" fill="#000000"/>' +
        // 90 deg avoid dashed line
        '<line x1="40" y1="53" x2="136" y2="53" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        '<line x1="184" y1="53" x2="280" y2="53" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        '<text x="40" y="45" class="svg-mono">90° AVOID</text>' +
        // 30 deg scapular target vectors
        '<line x1="136" y1="53" x2="54" y2="96" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="184" y1="53" x2="266" y2="96" stroke="#000000" stroke-width="1.8"/>' +
        '<rect x="44" y="92" width="14" height="8" fill="#000000" transform="rotate(-28 51 96)"/>' +
        '<rect x="262" y="92" width="14" height="8" fill="#000000" transform="rotate(28 269 96)"/>' +
        '<text x="160" y="110" text-anchor="middle" class="svg-mono-bold">30° SCAPULAR PLANE</text>' +
        '<text x="160" y="22" text-anchor="middle" class="svg-mono">TOP-DOWN VIEW</text>' +
        svgClose
      );
    }

    if (type === 'goblet_squat') {
      const isElev = modeId === 'elevated';
      return (
        svgOpen +
        '<line x1="20" y1="112" x2="300" y2="112" stroke="#000000" stroke-width="1.5"/>' +
        // Parallel datum
        '<line x1="70" y1="78" x2="250" y2="78" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        '<text x="206" y="73" class="svg-mono">PARALLEL</text>' +
        // Side squat rig breaking parallel
        '<line x1="156" y1="110" x2="180" y2="76" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="180" y1="76" x2="132" y2="82" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="132" y1="82" x2="146" y2="34" stroke="#000000" stroke-width="2.2"/>' +
        '<circle cx="149" cy="23" r="6" fill="#000000"/>' +
        // Goblet block at chest
        '<rect x="156" y="36" width="11" height="16" fill="#000000"/>' +
        // Foot + optional heel wedge
        '<line x1="150" y1="110" x2="174" y2="112" stroke="#000000" stroke-width="1.8"/>' +
        (isElev
          ? '<polygon points="146,112 162,112 146,104" fill="#000000"/>' +
            '<text x="32" y="26" class="svg-mono-bold">HEEL WEDGE +2CM</text>'
          : '<text x="32" y="26" class="svg-mono-bold">FLAT FOOT TRIPOD</text>') +
        svgClose
      );
    }

    if (type === 'leg_raise') {
      const isTucked = modeId === 'tucked';
      return (
        svgOpen +
        '<line x1="20" y1="104" x2="300" y2="104" stroke="#000000" stroke-width="1.5"/>' +
        // Anchored lumbar zone
        '<rect x="82" y="99" width="76" height="5" fill="#000000"/>' +
        '<circle cx="70" cy="96" r="6" fill="#000000"/>' +
        '<text x="80" y="118" class="svg-mono-bold">LUMBAR ANCHOR</text>' +
        // Curled pelvis + raised legs
        (isTucked
          ? '<polyline points="156,98 168,86 184,50 166,30" fill="none" stroke="#000000" stroke-width="2"/>'
          : '<polyline points="156,98 168,86 154,22" fill="none" stroke="#000000" stroke-width="2"/>') +
        // Lowered hover ghost line
        '<line x1="158" y1="98" x2="246" y2="94" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        '<path d="M 234 92 A 74 74 0 0 0 166 28" fill="none" stroke="#000000" stroke-width="1.2"/>' +
        '<polygon points="164,28 171,26 168,33" fill="#000000"/>' +
        '<text x="192" y="42" class="svg-mono-bold">PELVIS CURL</text>' +
        svgClose
      );
    }

    if (type === 'ohp') {
      const isNeutral = modeId === 'neutral';
      return (
        svgOpen +
        '<line x1="20" y1="112" x2="300" y2="112" stroke="#000000" stroke-width="1.5"/>' +
        // Plumb vertical press axis
        '<line x1="140" y1="10" x2="140" y2="112" stroke="#000000" stroke-width="1" stroke-dasharray="3 3"/>' +
        // Standing side torso
        '<line x1="140" y1="112" x2="140" y2="74" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="140" y1="74" x2="140" y2="44" stroke="#000000" stroke-width="2.2"/>' +
        '<circle cx="138" cy="34" r="6" fill="#000000"/>' +
        // Overhead locked arm + dumbbell
        '<line x1="140" y1="46" x2="140" y2="18" stroke="#000000" stroke-width="1.8"/>' +
        '<rect x="132" y="12" width="16" height="6" fill="#000000"/>' +
        // Ribs down cue arrow
        '<line x1="164" y1="58" x2="147" y2="58" stroke="#000000" stroke-width="1.5"/>' +
        '<polygon points="144,58 150,55 150,61" fill="#000000"/>' +
        '<text x="170" y="61" class="svg-mono-bold">RIBS DOWN</text>' +
        `<text x="28" y="26" class="svg-mono-bold">${isNeutral ? '45° SCAPULAR GRIP' : 'PRONATED STACK'}</text>` +
        svgClose
      );
    }

    if (type === 'single_row') {
      const side = activeSide || (modeId === 'right' ? 'right' : 'left');
      const leftActive = side === 'left';
      return (
        svgOpen +
        // Top-down bench + torso + left/right row slots
        '<rect x="128" y="22" width="64" height="84" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<text x="160" y="67" text-anchor="middle" class="svg-mono">BENCH</text>' +
        // Left arm indicator
        `<rect x="44" y="42" width="64" height="40" fill="${leftActive ? '#000000' : '#FFFFFF'}" stroke="#000000" stroke-width="1.5"/>` +
        `<text x="76" y="65" text-anchor="middle" class="svg-mono-bold" fill="${leftActive ? '#FFFFFF' : '#000000'}">LEFT ARM</text>` +
        // Right arm indicator
        `<rect x="212" y="42" width="64" height="40" fill="${!leftActive ? '#000000' : '#FFFFFF'}" stroke="#000000" stroke-width="1.5"/>` +
        `<text x="244" y="65" text-anchor="middle" class="svg-mono-bold" fill="${!leftActive ? '#FFFFFF' : '#000000'}">RIGHT ARM</text>` +
        `<text x="160" y="15" text-anchor="middle" class="svg-mono-bold">ACTIVE: ${leftActive ? 'LEFT SIDE' : 'RIGHT SIDE'}</text>` +
        svgClose
      );
    }

    if (type === 'rear_delt') {
      return (
        svgOpen +
        '<rect x="136" y="48" width="48" height="22" fill="#FFFFFF" stroke="#000000" stroke-width="1.5"/>' +
        '<circle cx="160" cy="59" r="8" fill="#000000"/>' +
        // Wide outward-back sweep arcs
        '<path d="M 140 88 A 76 76 0 0 1 48 56" fill="none" stroke="#000000" stroke-width="1.6"/>' +
        '<path d="M 180 88 A 76 76 0 0 0 272 56" fill="none" stroke="#000000" stroke-width="1.6"/>' +
        '<rect x="40" y="50" width="12" height="7" fill="#000000"/>' +
        '<rect x="268" y="50" width="12" height="7" fill="#000000"/>' +
        '<text x="160" y="24" text-anchor="middle" class="svg-mono-bold">WIDE SWEEP — NO TRAP SHRUG</text>' +
        '<text x="160" y="112" text-anchor="middle" class="svg-mono">LEAD WITH KNUCKLES OUTWARD</text>' +
        svgClose
      );
    }

    if (type === 'rdl') {
      return (
        svgOpen +
        '<line x1="20" y1="112" x2="300" y2="112" stroke="#000000" stroke-width="1.5"/>' +
        // Vertical shin + hip hinge
        '<line x1="146" y1="112" x2="146" y2="82" stroke="#000000" stroke-width="2"/>' +
        '<line x1="146" y1="82" x2="116" y2="56" stroke="#000000" stroke-width="1.8"/>' +
        '<line x1="116" y1="56" x2="176" y2="44" stroke="#000000" stroke-width="2.2"/>' +
        '<circle cx="187" cy="42" r="6" fill="#000000"/>' +
        // Hips back arrow
        '<line x1="108" y1="56" x2="72" y2="56" stroke="#000000" stroke-width="1.5"/>' +
        '<polygon points="68,56 75,52 75,60" fill="#000000"/>' +
        '<text x="28" y="46" class="svg-mono-bold">HIPS BACK</text>' +
        // Vertical dumbbell path + Mid-shin stop marker
        '<line x1="154" y1="48" x2="154" y2="94" stroke="#000000" stroke-width="1.4" stroke-dasharray="2 2"/>' +
        '<rect x="148" y="92" width="14" height="6" fill="#000000"/>' +
        '<text x="172" y="98" class="svg-mono-bold">MID-SHIN STOP</text>' +
        svgClose
      );
    }

    // crunch
    return (
      svgOpen +
      '<line x1="20" y1="104" x2="300" y2="104" stroke="#000000" stroke-width="1.5"/>' +
      // Lumbar anchor + bent knees
      '<rect x="116" y="99" width="52" height="5" fill="#000000"/>' +
      '<polyline points="168,101 202,68 232,104" fill="none" stroke="#000000" stroke-width="1.8"/>' +
      // Curled upper torso + sternum weight
      '<line x1="118" y1="101" x2="84" y2="74" stroke="#000000" stroke-width="2.2"/>' +
      '<circle cx="74" cy="66" r="6" fill="#000000"/>' +
      '<rect x="96" y="70" width="12" height="8" fill="#000000" transform="rotate(36 102 74)"/>' +
      '<path d="M 88 54 A 46 46 0 0 1 134 74" fill="none" stroke="#000000" stroke-width="1.4"/>' +
      '<polygon points="136,77 130,73 136,70" fill="#000000"/>' +
      '<text x="108" y="42" class="svg-mono-bold">CURL RIBS TO HIPS</text>' +
      svgClose
    );
  }

  // =========================================================================
  // SET CONSOLE FACTORY
  // =========================================================================
  function createSetConsole({ containerEl, getAudioContext, unlockAudio, getSetProgress, onCompleteSet }) {
    let isOpen = false;
    let activeProfile = null;
    let activeModeId = null;
    let targetReps = 10;
    let leadInSeconds = 5;
    let soundEnabled = true;
    let pacerMode = 'tempo'; // 'tempo' | 'tap'

    // Pacer runtime state
    let pacerStatus = 'idle'; // 'idle' | 'lead_in' | 'running' | 'paused' | 'switch_sides' | 'completed'
    let currentRep = 0;
    let currentPhaseIdx = 0;
    let phaseEndTime = 0;
    let pausedRemainingMs = 0;
    let pausedFromStatus = 'running';
    let lastBeepSecond = -1;

    // Unilateral runtime state
    let unilateralStep = 1; // 1 = first arm, 2 = second arm
    let activeSide = 'left';

    let tickIntervalId = null;
    let closeTimeoutId = null;
    let wakeLockSentinel = null;

    // Build reusable console DOM once inside containerEl
    const root = document.createElement('section');
    root.className = 'set-console';
    root.id = 'setConsole';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'consoleTitle');
    root.hidden = true;

    root.innerHTML = `
      <header class="console-header">
        <div class="console-title-group">
          <h2 class="console-title" id="consoleTitle">Pushups</h2>
          <span class="console-set-badge" id="consoleSetBadge">SET 1 OF 3</span>
        </div>
        <div class="console-header-actions">
          <button type="button" class="console-hdr-btn" id="consoleSoundBtn">SOUND: ON</button>
          <button type="button" class="console-hdr-btn" id="consoleCloseBtn">CLOSE</button>
        </div>
      </header>

      <section class="console-schematic-panel" aria-label="Setup schematic">
        <div class="console-mode-bar" id="consoleModeBar" role="tablist"></div>
        <div class="console-svg-box" id="consoleSvgBox"></div>
        <p class="console-mode-cue" id="consoleModeCue"></p>
      </section>

      <section class="console-pacer-stage" id="consolePacerStage" aria-label="Tempo pacer">
        <div class="console-config-strip">
          <div class="console-leadin-group" role="group" aria-label="Lead-in countdown">
            <span class="console-cfg-label">LEAD-IN:</span>
            <button type="button" class="console-chip" data-leadin="0">0s</button>
            <button type="button" class="console-chip" data-leadin="3">3s</button>
            <button type="button" class="console-chip" data-leadin="5" aria-pressed="true">5s</button>
          </div>
          <button type="button" class="console-chip console-mode-toggle" id="consoleTapModeBtn" hidden>
            MODE: TEMPO
          </button>
        </div>

        <div class="console-readout-center" id="consoleReadoutCenter">
          <span class="console-substatus" id="consoleSubstatus">READY</span>
          <div class="console-rep-display" id="consoleRepDisplay">REP 00 / 10</div>
        </div>

        <div class="console-phase-bar" id="consolePhaseBar"></div>

        <button type="button" class="console-tap-pad" id="consoleTapPad" hidden>
          TAP ANYWHERE HERE EACH REP
        </button>
      </section>

      <footer class="console-footer">
        <button type="button" class="console-primary-btn" id="consolePrimaryBtn">START SET</button>
        <div class="console-secondary-row">
          <div class="console-target-box">
            <span class="console-target-label">TARGET:</span>
            <button type="button" class="console-step-btn" id="consoleRepMinus" aria-label="Decrease target reps">-</button>
            <span class="console-target-val" id="consoleTargetVal">10</span>
            <button type="button" class="console-step-btn" id="consoleRepPlus" aria-label="Increase target reps">+</button>
          </div>
          <button type="button" class="console-complete-btn" id="consoleCompleteBtn">COMPLETE &amp; LOG SET</button>
        </div>
      </footer>
    `;

    containerEl.appendChild(root);

    const ui = {
      title: root.querySelector('#consoleTitle'),
      setBadge: root.querySelector('#consoleSetBadge'),
      soundBtn: root.querySelector('#consoleSoundBtn'),
      closeBtn: root.querySelector('#consoleCloseBtn'),
      modeBar: root.querySelector('#consoleModeBar'),
      svgBox: root.querySelector('#consoleSvgBox'),
      modeCue: root.querySelector('#consoleModeCue'),
      leadInChips: Array.from(root.querySelectorAll('[data-leadin]')),
      tapModeBtn: root.querySelector('#consoleTapModeBtn'),
      substatus: root.querySelector('#consoleSubstatus'),
      repDisplay: root.querySelector('#consoleRepDisplay'),
      phaseBar: root.querySelector('#consolePhaseBar'),
      tapPad: root.querySelector('#consoleTapPad'),
      primaryBtn: root.querySelector('#consolePrimaryBtn'),
      repMinus: root.querySelector('#consoleRepMinus'),
      repPlus: root.querySelector('#consoleRepPlus'),
      targetVal: root.querySelector('#consoleTargetVal'),
      completeBtn: root.querySelector('#consoleCompleteBtn')
    };

    // =======================================================================
    // WEB AUDIO METRONOME & SCREEN WAKE LOCK
    // =======================================================================
    function playTone(freqHz, durationMs, delaySec = 0) {
      if (!soundEnabled) return;
      try {
        if (typeof unlockAudio === 'function') unlockAudio();
        const ctx = typeof getAudioContext === 'function' ? getAudioContext() : null;
        if (!ctx) return;
        const start = ctx.currentTime + delaySec;
        const dur = durationMs / 1000;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqHz, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.01);
      } catch (_) {}
    }

    function playPhaseCue(role) {
      if (role === 'eccentric') playTone(440, 80);
      else if (role === 'hold') playTone(660, 60);
      else playTone(880, 100);
    }

    function playCompletionChime() {
      playTone(660, 90, 0);
      playTone(990, 130, 0.11);
    }

    function playSwitchSidesChime() {
      playTone(550, 75, 0);
      playTone(550, 75, 0.12);
    }

    async function acquireWakeLock() {
      try {
        if ('wakeLock' in navigator && navigator.wakeLock && !wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', () => {
            wakeLockSentinel = null;
          });
        }
      } catch (_) {
        wakeLockSentinel = null;
      }
    }

    function releaseWakeLock() {
      if (wakeLockSentinel) {
        try {
          wakeLockSentinel.release().catch(() => {});
        } catch (_) {}
        wakeLockSentinel = null;
      }
    }

    function clearTimers() {
      if (tickIntervalId !== null) {
        clearInterval(tickIntervalId);
        tickIntervalId = null;
      }
      if (closeTimeoutId !== null) {
        clearTimeout(closeTimeoutId);
        closeTimeoutId = null;
      }
    }

    function padRep(n) {
      return String(Math.max(0, n)).padStart(2, '0');
    }

    // =======================================================================
    // RENDERERS
    // =======================================================================
    function renderHeader() {
      if (!activeProfile) return;
      ui.title.textContent = activeProfile.name;
      const prog = typeof getSetProgress === 'function' ? getSetProgress(activeProfile.id) : { completed: 0, total: 3 };
      const activeSetNum = Math.min(prog.total, prog.completed + 1);
      ui.setBadge.textContent = prog.completed >= prog.total
        ? `SET ${prog.total} OF ${prog.total} (DONE)`
        : `SET ${activeSetNum} OF ${prog.total}`;
      ui.soundBtn.textContent = soundEnabled ? 'SOUND: ON' : 'SOUND: OFF';
    }

    function renderSchematicSection() {
      if (!activeProfile) return;
      ui.modeBar.innerHTML = '';
      activeProfile.modes.forEach((m) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'console-mode-btn';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(m.id === activeModeId));
        btn.textContent = m.label;
        btn.addEventListener('click', () => {
          activeModeId = m.id;
          if (activeProfile.unilateral && pacerStatus === 'idle') {
            activeSide = m.id === 'right' ? 'right' : 'left';
          }
          renderSchematicSection();
          renderPacerReadout();
        });
        ui.modeBar.appendChild(btn);
      });

      const currentMode = activeProfile.modes.find((m) => m.id === activeModeId) || activeProfile.modes[0];
      ui.svgBox.innerHTML = renderSchematicSvg(activeProfile.schematicType, activeModeId, activeSide);
      ui.modeCue.textContent = currentMode ? currentMode.cue : '';
    }

    function renderConfigStrip() {
      ui.leadInChips.forEach((chip) => {
        const val = Number(chip.getAttribute('data-leadin'));
        chip.setAttribute('aria-pressed', String(val === leadInSeconds));
      });

      if (activeProfile && activeProfile.supportsTapMode) {
        ui.tapModeBtn.hidden = false;
        ui.tapModeBtn.textContent = pacerMode === 'tap' ? 'MODE: TAP' : 'MODE: TEMPO';
        ui.tapModeBtn.setAttribute('aria-pressed', String(pacerMode === 'tap'));
      } else {
        ui.tapModeBtn.hidden = true;
      }
    }

    function renderPhaseCells(activeIdx) {
      if (!activeProfile) return;
      ui.phaseBar.innerHTML = '';
      activeProfile.phases.forEach((ph, idx) => {
        const secs = activeProfile.tempo[ph.key];
        const cell = document.createElement('div');
        cell.className = `console-phase-cell${idx === activeIdx ? ' is-active' : ''}`;
        cell.textContent = `${ph.verb} ${secs}s`;
        ui.phaseBar.appendChild(cell);
      });
    }

    function renderPacerReadout() {
      if (!activeProfile) return;
      ui.targetVal.textContent = String(targetReps);

      const useTapPad = activeProfile.supportsTapMode && pacerMode === 'tap';
      ui.phaseBar.hidden = useTapPad;
      ui.tapPad.hidden = !useTapPad;

      const sidePrefix = activeProfile.unilateral
        ? `${activeSide.toUpperCase()} ARM — `
        : '';

      if (pacerStatus === 'idle') {
        ui.substatus.textContent = `${sidePrefix}READY`;
        ui.repDisplay.textContent = `REP 00 / ${padRep(targetReps)}`;
        ui.primaryBtn.textContent = 'START SET';
        renderPhaseCells(-1);
        if (useTapPad) ui.tapPad.textContent = 'PRESS START SET (OR TAP HERE)';
        return;
      }

      if (pacerStatus === 'lead_in') {
        const remSec = Math.max(1, Math.ceil((phaseEndTime - Date.now()) / 1000));
        ui.substatus.textContent = `${sidePrefix}GET IN POSITION`;
        ui.repDisplay.textContent = `READY IN ${remSec}s`;
        ui.primaryBtn.textContent = 'PAUSE';
        renderPhaseCells(-1);
        if (useTapPad) ui.tapPad.textContent = `GET IN POSITION (${remSec}s)`;
        return;
      }

      if (pacerStatus === 'switch_sides') {
        const remSec = Math.max(1, Math.ceil((phaseEndTime - Date.now()) / 1000));
        ui.substatus.textContent = `SWITCH TO ${activeSide.toUpperCase()} ARM`;
        ui.repDisplay.textContent = `SWITCH ${padRep(remSec)}s`;
        ui.primaryBtn.textContent = 'SKIP SWITCH';
        renderPhaseCells(-1);
        return;
      }

      if (pacerStatus === 'paused') {
        ui.substatus.textContent = `${sidePrefix}PAUSED`;
        ui.repDisplay.textContent = `REP ${padRep(currentRep)} / ${padRep(targetReps)}`;
        ui.primaryBtn.textContent = 'RESUME';
        renderPhaseCells(useTapPad ? -1 : currentPhaseIdx);
        return;
      }

      if (pacerStatus === 'completed') {
        ui.substatus.textContent = 'COMPLETE';
        ui.primaryBtn.textContent = 'DONE';
        renderPhaseCells(-1);
        return;
      }

      // pacerStatus === 'running'
      if (useTapPad) {
        ui.substatus.textContent = 'MANUAL TAP COUNTER';
        ui.repDisplay.textContent = `REP ${padRep(currentRep)} / ${padRep(targetReps)}`;
        ui.primaryBtn.textContent = 'PAUSE';
        ui.tapPad.textContent = 'TAP HERE EACH REP';
      } else {
        const ph = activeProfile.phases[currentPhaseIdx];
        const remSec = Math.max(1, Math.ceil((phaseEndTime - Date.now()) / 1000));
        ui.substatus.textContent = `${sidePrefix}${ph.verb} (${remSec}s)`;
        ui.repDisplay.textContent = `REP ${padRep(currentRep)} / ${padRep(targetReps)}`;
        ui.primaryBtn.textContent = 'PAUSE';
        renderPhaseCells(currentPhaseIdx);
      }
    }

    // =======================================================================
    // PACER STATE MACHINE
    // =======================================================================
    function enterActiveRepPhase(repNum, phaseIdx) {
      currentRep = repNum;
      currentPhaseIdx = phaseIdx;
      pacerStatus = 'running';
      const ph = activeProfile.phases[phaseIdx];
      const durMs = activeProfile.tempo[ph.key] * 1000;
      phaseEndTime = Date.now() + durMs;
      playPhaseCue(ph.role);
      renderPacerReadout();
    }

    function finishSetAndHandoff() {
      clearTimers();
      releaseWakeLock();
      pacerStatus = 'completed';
      playCompletionChime();

      let loggedSetNum = 1;
      if (typeof onCompleteSet === 'function' && activeProfile) {
        const res = onCompleteSet(activeProfile.id);
        if (typeof res === 'number') loggedSetNum = res;
      }

      renderHeader();
      renderPhaseCells(-1);
      ui.substatus.textContent = 'AUTO-LOGGED';
      ui.repDisplay.textContent = `SET ${loggedSetNum} LOGGED — RESTING`;
      ui.primaryBtn.textContent = 'CLOSE';

      closeTimeoutId = setTimeout(() => {
        close();
      }, 1200);
    }

    function enterUnilateralSwitch() {
      unilateralStep = 2;
      activeSide = activeSide === 'left' ? 'right' : 'left';
      pacerStatus = 'switch_sides';
      phaseEndTime = Date.now() + 15000;
      lastBeepSecond = 15;
      playSwitchSidesChime();
      renderSchematicSection();
      renderPacerReadout();
    }

    function beginSecondUnilateralSide() {
      if (pacerMode === 'tap') {
        pacerStatus = 'running';
        currentRep = 0;
        renderPacerReadout();
      } else {
        enterActiveRepPhase(1, 0);
      }
    }

    function tickPacer() {
      const now = Date.now();

      if (pacerStatus === 'lead_in') {
        const remMs = phaseEndTime - now;
        if (remMs <= 0) {
          if (activeProfile.supportsTapMode && pacerMode === 'tap') {
            pacerStatus = 'running';
            currentRep = 0;
            playTone(880, 90);
            renderPacerReadout();
          } else {
            enterActiveRepPhase(1, 0);
          }
          return;
        }
        const remSec = Math.ceil(remMs / 1000);
        if (remSec !== lastBeepSecond) {
          lastBeepSecond = remSec;
          playTone(520, 45);
          renderPacerReadout();
        }
        return;
      }

      if (pacerStatus === 'switch_sides') {
        const remMs = phaseEndTime - now;
        if (remMs <= 0) {
          beginSecondUnilateralSide();
          return;
        }
        const remSec = Math.ceil(remMs / 1000);
        if (remSec !== lastBeepSecond) {
          lastBeepSecond = remSec;
          if (remSec <= 3) playTone(520, 45);
          renderPacerReadout();
        }
        return;
      }

      if (pacerStatus === 'running') {
        if (activeProfile.supportsTapMode && pacerMode === 'tap') {
          return;
        }
        const remMs = phaseEndTime - now;
        if (remMs <= 0) {
          const nextPhase = currentPhaseIdx + 1;
          if (nextPhase < activeProfile.phases.length) {
            enterActiveRepPhase(currentRep, nextPhase);
          } else if (currentRep < targetReps) {
            enterActiveRepPhase(currentRep + 1, 0);
          } else if (activeProfile.unilateral && unilateralStep === 1) {
            enterUnilateralSwitch();
          } else {
            finishSetAndHandoff();
          }
        } else {
          const remSec = Math.ceil(remMs / 1000);
          if (remSec !== lastBeepSecond) {
            lastBeepSecond = remSec;
            renderPacerReadout();
          }
        }
      }
    }

    function startSet() {
      if (!activeProfile) return;
      if (typeof unlockAudio === 'function') unlockAudio();
      clearTimers();
      acquireWakeLock();

      unilateralStep = 1;
      if (activeProfile.unilateral) {
        activeSide = activeModeId === 'right' ? 'right' : 'left';
        renderSchematicSection();
      }

      if (leadInSeconds > 0) {
        pacerStatus = 'lead_in';
        phaseEndTime = Date.now() + leadInSeconds * 1000;
        lastBeepSecond = leadInSeconds;
        playTone(520, 45);
        renderPacerReadout();
      } else if (activeProfile.supportsTapMode && pacerMode === 'tap') {
        pacerStatus = 'running';
        currentRep = 0;
        playTone(880, 90);
        renderPacerReadout();
      } else {
        enterActiveRepPhase(1, 0);
      }

      tickIntervalId = setInterval(tickPacer, 80);
    }

    function pauseSet() {
      if (pacerStatus !== 'running' && pacerStatus !== 'lead_in') return;
      pausedFromStatus = pacerStatus;
      pausedRemainingMs = Math.max(200, phaseEndTime - Date.now());
      pacerStatus = 'paused';
      clearTimers();
      releaseWakeLock();
      renderPacerReadout();
    }

    function resumeSet() {
      if (pacerStatus !== 'paused') return;
      acquireWakeLock();
      pacerStatus = pausedFromStatus;
      phaseEndTime = Date.now() + pausedRemainingMs;
      lastBeepSecond = -1;
      renderPacerReadout();
      tickIntervalId = setInterval(tickPacer, 80);
    }

    function handleManualRepTap() {
      if (!activeProfile || !activeProfile.supportsTapMode || pacerMode !== 'tap') return;
      if (typeof unlockAudio === 'function') unlockAudio();

      if (pacerStatus === 'idle') {
        pacerStatus = 'running';
        currentRep = 0;
        acquireWakeLock();
      }
      if (pacerStatus !== 'running') return;

      currentRep += 1;
      if (currentRep >= targetReps) {
        finishSetAndHandoff();
      } else {
        playTone(880, 80);
        renderPacerReadout();
      }
    }

    // =======================================================================
    // PUBLIC API & EVENT BINDINGS
    // =======================================================================
    function open(exerciseId) {
      const profile = EXERCISE_PROFILES[exerciseId];
      if (!profile) return;

      clearTimers();
      releaseWakeLock();

      activeProfile = profile;
      activeModeId = profile.modes[0].id;
      targetReps = profile.targetReps;
      pacerMode = 'tempo';
      pacerStatus = 'idle';
      currentRep = 0;
      currentPhaseIdx = 0;
      unilateralStep = 1;
      activeSide = profile.unilateral && activeModeId === 'right' ? 'right' : 'left';

      isOpen = true;
      root.hidden = false;

      renderHeader();
      renderSchematicSection();
      renderConfigStrip();
      renderPacerReadout();
      ui.primaryBtn.focus();
    }

    function close() {
      if (!isOpen) return;
      clearTimers();
      releaseWakeLock();
      pacerStatus = 'idle';
      isOpen = false;
      root.hidden = true;
    }

    ui.closeBtn.addEventListener('click', close);

    ui.soundBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      if (soundEnabled && typeof unlockAudio === 'function') unlockAudio();
      renderHeader();
    });

    ui.leadInChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        leadInSeconds = Number(chip.getAttribute('data-leadin'));
        renderConfigStrip();
      });
    });

    ui.tapModeBtn.addEventListener('click', () => {
      if (!activeProfile || !activeProfile.supportsTapMode) return;
      clearTimers();
      releaseWakeLock();
      pacerStatus = 'idle';
      currentRep = 0;
      pacerMode = pacerMode === 'tempo' ? 'tap' : 'tempo';
      renderConfigStrip();
      renderPacerReadout();
    });

    ui.tapPad.addEventListener('click', handleManualRepTap);

    ui.primaryBtn.addEventListener('click', () => {
      if (pacerStatus === 'idle') {
        startSet();
      } else if (pacerStatus === 'running' || pacerStatus === 'lead_in') {
        pauseSet();
      } else if (pacerStatus === 'paused') {
        resumeSet();
      } else if (pacerStatus === 'switch_sides') {
        beginSecondUnilateralSide();
      } else if (pacerStatus === 'completed') {
        close();
      }
    });

    ui.repMinus.addEventListener('click', () => {
      targetReps = Math.max(1, targetReps - 1);
      renderPacerReadout();
    });

    ui.repPlus.addEventListener('click', () => {
      targetReps = Math.min(50, targetReps + 1);
      renderPacerReadout();
    });

    ui.completeBtn.addEventListener('click', () => {
      if (pacerStatus === 'completed') return;
      finishSetAndHandoff();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' && isOpen) {
        if (pacerStatus === 'running' || pacerStatus === 'lead_in') {
          pauseSet();
        } else {
          releaseWakeLock();
        }
      }
    });

    return {
      open,
      close,
      isOpen: () => isOpen,
      getEntryLabel: (exId) => (EXERCISE_PROFILES[exId] ? EXERCISE_PROFILES[exId].entryLabel : 'OPEN CONSOLE'),
      getProfiles: () => EXERCISE_PROFILES
    };
  }

  window.HediSetConsole = {
    create: createSetConsole,
    PROFILES: EXERCISE_PROFILES
  };
})();
