(() => {
  'use strict';

  const STORAGE_KEY = 'hedi_pocket_terminal_v1';
  const LEGACY_STORAGE_KEY = 'hedi_ledger_state_v1';
  const REST_DURATION_MS = 90 * 1000;
  const PLUS_STEP_MS = 15 * 1000;
  const PROTEIN_GOAL_GRAMS = 100;
  const PROTEIN_COMPLETE_MIN = 90;

  const WORKOUTS = {
    A: {
      id: 'A',
      tabLabel: 'Workout A Mon',
      title: 'Workout A',
      subtitle: 'Shoulders, Upper Back & Lower Abs',
      primaryDay: 'Monday',
      backupDay: 'Tuesday',
      icsByDay: 'MO',
      exercises: [
        {
          id: 'a1',
          name: 'Feet-Elevated / Weighted Pushups',
          prescription: '3×8–12',
          cue: 'chest to floor; slow 3s descent',
          sets: 3
        },
        {
          id: 'a2',
          name: 'Dumbbell Bent-Over Rows',
          prescription: '3×10–12',
          cue: 'pull elbows to hips; flat back',
          sets: 3
        },
        {
          id: 'a3',
          name: 'Dumbbell Lateral Raises',
          prescription: '3×12–15',
          cue: 'lead with elbows; no swinging',
          sets: 3
        },
        {
          id: 'a4',
          name: 'Goblet Squats',
          prescription: '3×10–12',
          cue: 'chest upright; break parallel',
          sets: 3
        },
        {
          id: 'a5',
          name: 'Pelvis-Curl Lying Leg Raises',
          prescription: '3×10–15',
          cue: 'curl tailbone off floor at top',
          sets: 3
        }
      ]
    },
    B: {
      id: 'B',
      tabLabel: 'Workout B Fri',
      title: 'Workout B',
      subtitle: 'Posture, Arms & Weighted Abs',
      primaryDay: 'Friday',
      backupDay: 'Saturday',
      icsByDay: 'FR',
      exercises: [
        {
          id: 'b1',
          name: 'Dumbbell Overhead Press',
          prescription: '3×8–10',
          cue: 'full lockout overhead; ribs down',
          sets: 3
        },
        {
          id: 'b2',
          name: 'Single-Arm Dumbbell Row',
          prescription: '3×10–12 / side',
          cue: 'pause at top; full stretch down',
          sets: 3
        },
        {
          id: 'b3',
          name: 'Rear Delt Flyes (Light DBs)',
          prescription: '3×15',
          cue: 'open wide; set shoulders back',
          sets: 3
        },
        {
          id: 'b4',
          name: 'Dumbbell Romanian Deadlift (RDL)',
          prescription: '3×10–12',
          cue: 'hinge hips back; soft knees',
          sets: 3
        },
        {
          id: 'b5',
          name: 'Weighted Crunches',
          prescription: '3×10–15',
          cue: 'dumbbell on chest; curl ribs to hips',
          sets: 3
        }
      ]
    }
  };

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getMondayStart(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMonday);
    return d;
  }

  function getWeekKey(date = new Date()) {
    return getLocalDateKey(getMondayStart(date));
  }

  function getScheduledWorkout(date = new Date()) {
    const day = date.getDay();
    return (day === 5 || day === 6) ? 'B' : 'A';
  }

  function createEmptySets() {
    const sets = {};
    for (const key of ['A', 'B']) {
      for (const ex of WORKOUTS[key].exercises) {
        sets[ex.id] = [false, false, false];
      }
    }
    return sets;
  }

  function createEmptyLoads() {
    const loads = {};
    for (const key of ['A', 'B']) {
      for (const ex of WORKOUTS[key].exercises) {
        loads[ex.id] = '';
      }
    }
    return loads;
  }

  function createDefaultState() {
    return {
      weekKey: getWeekKey(),
      dateKey: getLocalDateKey(),
      activeTab: getScheduledWorkout(),
      daily: {
        posture: false,
        proteinGrams: 0,
        nutrition: false
      },
      completedWorkouts: {
        A: false,
        B: false
      },
      lastLoggedBanner: {
        A: null,
        B: null
      },
      sets: createEmptySets(),
      loads: createEmptyLoads(),
      prevLoads: createEmptyLoads(),
      history: [],
      weights: {},
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
        endTime: null,
        remainingMs: REST_DURATION_MS
      }
    };
  }

  function loadState() {
    const todayKey = getLocalDateKey();
    const currentWeekKey = getWeekKey();
    let parsed = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {
      parsed = null;
    }

    const base = createDefaultState();

    if (parsed && typeof parsed === 'object') {
      if (parsed.activeTab === 'A' || parsed.activeTab === 'B') {
        base.activeTab = parsed.activeTab;
      } else if (parsed.activeView === 'A' || parsed.activeView === 'B') {
        base.activeTab = parsed.activeView;
      }

      // Persist sets continuously across midnight unless finalized
      if (parsed.sets && typeof parsed.sets === 'object') {
        for (const key of Object.keys(base.sets)) {
          if (Array.isArray(parsed.sets[key]) && parsed.sets[key].length === 3) {
            base.sets[key] = parsed.sets[key].map(Boolean);
          }
        }
      }

      if (parsed.loads && typeof parsed.loads === 'object') {
        for (const key of Object.keys(base.loads)) {
          if (typeof parsed.loads[key] === 'string') {
            base.loads[key] = parsed.loads[key];
          }
        }
      }

      if (parsed.prevLoads && typeof parsed.prevLoads === 'object') {
        for (const key of Object.keys(base.prevLoads)) {
          if (typeof parsed.prevLoads[key] === 'string') {
            base.prevLoads[key] = parsed.prevLoads[key];
          }
        }
      }

      if (Array.isArray(parsed.history)) {
        base.history = parsed.history.filter(
          (entry) => entry && typeof entry === 'object' && typeof entry.date === 'string' && (entry.workout === 'A' || entry.workout === 'B')
        );
      }

      if (parsed.weights && typeof parsed.weights === 'object') {
        for (const [wk, val] of Object.entries(parsed.weights)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(wk) && typeof val === 'number' && Number.isFinite(val)) {
            base.weights[wk] = Math.round(val * 10) / 10;
          }
        }
      }

      // Daily Posture and Protein reset at midnight
      if (parsed.dateKey === todayKey && parsed.daily) {
        base.daily.posture = Boolean(parsed.daily.posture);
        const grams = typeof parsed.daily.proteinGrams === 'number' && Number.isFinite(parsed.daily.proteinGrams)
          ? Math.max(0, Math.round(parsed.daily.proteinGrams))
          : 0;
        base.daily.proteinGrams = grams;
        base.daily.nutrition = grams >= PROTEIN_COMPLETE_MIN;
      }

      // Weekly completion flags belong to the active week
      if (parsed.weekKey === currentWeekKey) {
        if (parsed.completedWorkouts) {
          base.completedWorkouts.A = Boolean(parsed.completedWorkouts.A);
          base.completedWorkouts.B = Boolean(parsed.completedWorkouts.B);
        }
        if (parsed.lastLoggedBanner && typeof parsed.lastLoggedBanner === 'object') {
          base.lastLoggedBanner.A = typeof parsed.lastLoggedBanner.A === 'string' ? parsed.lastLoggedBanner.A : null;
          base.lastLoggedBanner.B = typeof parsed.lastLoggedBanner.B === 'string' ? parsed.lastLoggedBanner.B : null;
        }
      }

      if (parsed.timer && typeof parsed.timer === 'object') {
        if (parsed.timer.status === 'running' && typeof parsed.timer.endTime === 'number') {
          const left = parsed.timer.endTime - Date.now();
          if (left > 0) {
            base.timer.status = 'running';
            base.timer.endTime = parsed.timer.endTime;
            base.timer.remainingMs = left;
          }
        } else if (parsed.timer.status === 'paused' && typeof parsed.timer.remainingMs === 'number') {
          base.timer.status = 'paused';
          base.timer.remainingMs = Math.max(1000, parsed.timer.remainingMs);
        }
      }
    }

    return base;
  }

  let state = loadState();
  const expandedCues = new Set();
  let lastOpenedCueId = null;
  let proteinStripOpen = false;
  let timerTickId = null;
  let audioCtx = null;

  function reconcileMidnightAndWeek() {
    let changed = false;
    const todayKey = getLocalDateKey();
    if (state.dateKey !== todayKey) {
      state.dateKey = todayKey;
      state.daily = { posture: false, proteinGrams: 0, nutrition: false };
      changed = true;
    }
    const currentWeekKey = getWeekKey();
    if (state.weekKey !== currentWeekKey) {
      state.weekKey = currentWeekKey;
      state.completedWorkouts = { A: false, B: false };
      state.lastLoggedBanner = { A: null, B: null };
      // Note: active sets are NOT wiped at midnight/rollover unless finalized via Finish Workout
      changed = true;
    }
    return changed;
  }

  function saveState() {
    reconcileMidnightAndWeek();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // DOM Elements
  const el = {
    openMenuBtn: document.getElementById('openMenuBtn'),
    closeMenuBtn: document.getElementById('closeMenuBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    menuDrawer: document.getElementById('menuDrawer'),
    postureToggle: document.getElementById('postureToggle'),
    postureText: document.getElementById('postureText'),
    proteinToggle: document.getElementById('proteinToggle'),
    proteinText: document.getElementById('proteinText'),
    proteinStrip: document.getElementById('proteinStrip'),
    tabA: document.getElementById('tabA'),
    tabB: document.getElementById('tabB'),
    exerciseList: document.getElementById('exerciseList'),
    asciiStagePre: document.getElementById('asciiStagePre'),
    asciiStageCaption: document.getElementById('asciiStageCaption'),
    finishWorkoutBtn: document.getElementById('finishWorkoutBtn'),
    sessionConfirm: document.getElementById('sessionConfirm'),
    restTime: document.getElementById('restTime'),
    timerPlus15Btn: document.getElementById('timerPlus15Btn'),
    timerStartPauseBtn: document.getElementById('timerStartPauseBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
    weightForm: document.getElementById('weightForm'),
    weightInput: document.getElementById('weightInput'),
    weightLog: document.getElementById('weightLog'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonBtn: document.getElementById('importJsonBtn'),
    importFileInput: document.getElementById('importFileInput'),
    backupStatusText: document.getElementById('backupStatusText'),
    enableNotifBtn: document.getElementById('enableNotifBtn'),
    notifStatusText: document.getElementById('notifStatusText'),
    downloadIcsBtn: document.getElementById('downloadIcsBtn'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn')
  };

  // Web Audio API (880Hz Sine Wave, 150ms, Unlocked on First User Interaction)
  function unlockAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('click', unlockAudio, { once: true });

  function playBeepCue() {
    try {
      unlockAudio();
      if (audioCtx) {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    } catch (_) {}

    if ('vibrate' in navigator) {
      try {
        navigator.vibrate([150]);
      } catch (_) {}
    }

    triggerRestNotification();
  }

  function triggerRestNotification() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const title = '90s rest complete';
    const options = {
      body: 'Ready for your next set.',
      icon: './icon-192.png',
      tag: 'hedi-rest-timer',
      renotify: true
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg && typeof reg.showNotification === 'function') {
          reg.showNotification(title, options).catch(() => new Notification(title, options));
        } else {
          new Notification(title, options);
        }
      }).catch(() => {
        try { new Notification(title, options); } catch (_) {}
      });
    } else {
      try { new Notification(title, options); } catch (_) {}
    }
  }

  // Pixel Mascot Stage Controller
  const stage = window.HediAsciiStage
    ? window.HediAsciiStage.create({
        preEl: el.asciiStagePre,
        captionEl: el.asciiStageCaption,
        isReducedMotion: prefersReducedMotion
      })
    : {
        play: () => {},
        updateRest: () => {},
        setPaused: () => {},
        getScene: () => 'idle',
        hasActiveTimers: () => false,
        stop: () => {}
      };

  function anySetActiveInWorkout(workoutId) {
    const workout = WORKOUTS[workoutId];
    if (!workout) return false;
    return workout.exercises.some((ex) => (state.sets[ex.id] || []).some(Boolean));
  }

  function getOpenCueInActiveWorkout() {
    const workout = WORKOUTS[state.activeTab];
    if (!workout) return null;
    if (lastOpenedCueId && expandedCues.has(lastOpenedCueId)) {
      if (workout.exercises.some((ex) => ex.id === lastOpenedCueId)) return lastOpenedCueId;
    }
    const found = workout.exercises.find((ex) => expandedCues.has(ex.id));
    return found ? found.id : null;
  }

  function syncBaselineStage() {
    if (proteinStripOpen) {
      stage.play('protein', { grams: state.daily.proteinGrams || 0 });
      return;
    }
    if (state.timer.status === 'running') {
      stage.play('rest', {
        remainingMs: state.timer.remainingMs,
        totalMs: REST_DURATION_MS
      });
      return;
    }
    if (state.timer.status === 'paused') {
      stage.play('rest_paused', {
        remainingMs: state.timer.remainingMs,
        totalMs: REST_DURATION_MS
      });
      return;
    }
    const openCueId = getOpenCueInActiveWorkout();
    if (openCueId) {
      stage.play(openCueId);
      return;
    }
    if (state.completedWorkouts[state.activeTab]) {
      stage.play('idle', { isDoneToday: true, caption: 'done for today.' });
      return;
    }
    if (anySetActiveInWorkout(state.activeTab)) {
      // Mid-session active stance
      stage.play('rest_ready', { caption: 'in session.' });
      return;
    }
    stage.play('idle', { isDoneToday: false, caption: 'ready.' });
  }

  // Rest Timer Controls
  function formatMs(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${pad2(minutes)}:${pad2(seconds)}`;
  }

  function clearTimerInterval() {
    if (timerTickId !== null) {
      clearInterval(timerTickId);
      timerTickId = null;
    }
  }

  function startRestTimer(durationMs = REST_DURATION_MS, opts = {}) {
    unlockAudio();
    clearTimerInterval();
    state.timer.status = 'running';
    state.timer.remainingMs = durationMs;
    state.timer.endTime = Date.now() + durationMs;
    saveState();
    renderTimer();
    if (!opts.deferStage) {
      stage.play('rest', {
        remainingMs: durationMs,
        totalMs: Math.max(REST_DURATION_MS, durationMs)
      });
    }
    timerTickId = setInterval(tickRestTimer, 200);
  }

  function pauseRestTimer() {
    if (state.timer.status !== 'running') return;
    clearTimerInterval();
    const left = Math.max(0, state.timer.endTime - Date.now());
    state.timer.status = left > 0 ? 'paused' : 'idle';
    state.timer.remainingMs = left > 0 ? left : REST_DURATION_MS;
    state.timer.endTime = null;
    saveState();
    renderTimer();
    syncBaselineStage();
  }

  function resetRestTimer() {
    clearTimerInterval();
    state.timer.status = 'idle';
    state.timer.remainingMs = REST_DURATION_MS;
    state.timer.endTime = null;
    saveState();
    renderTimer();
    syncBaselineStage();
  }

  function addFifteenSeconds() {
    if (state.timer.status === 'running' && state.timer.endTime) {
      state.timer.endTime += PLUS_STEP_MS;
      state.timer.remainingMs = Math.max(0, state.timer.endTime - Date.now());
      saveState();
      renderTimer();
      stage.updateRest(state.timer.remainingMs, Math.max(REST_DURATION_MS, state.timer.remainingMs));
    } else if (state.timer.status === 'paused') {
      state.timer.remainingMs += PLUS_STEP_MS;
      saveState();
      renderTimer();
      stage.updateRest(state.timer.remainingMs, Math.max(REST_DURATION_MS, state.timer.remainingMs));
    } else if (state.timer.status === 'finished') {
      startRestTimer(PLUS_STEP_MS);
    } else {
      startRestTimer(REST_DURATION_MS + PLUS_STEP_MS);
    }
  }

  function tickRestTimer() {
    if (state.timer.status !== 'running' || !state.timer.endTime) {
      clearTimerInterval();
      return;
    }
    const remaining = state.timer.endTime - Date.now();
    if (remaining <= 0) {
      clearTimerInterval();
      state.timer.status = 'finished';
      state.timer.remainingMs = 0;
      state.timer.endTime = null;
      saveState();
      renderTimer();
      playBeepCue();
      stage.play('rest_ready', {
        durationMs: 2000,
        onComplete: () => syncBaselineStage()
      });
      return;
    }
    state.timer.remainingMs = remaining;
    el.restTime.textContent = formatMs(remaining);
    stage.updateRest(remaining, Math.max(REST_DURATION_MS, remaining));
  }

  function renderTimer() {
    const { status, remainingMs } = state.timer;
    if (status === 'running') {
      el.restTime.textContent = formatMs(remainingMs);
      el.timerStartPauseBtn.textContent = 'PAUSE';
    } else if (status === 'paused') {
      el.restTime.textContent = formatMs(remainingMs);
      el.timerStartPauseBtn.textContent = 'RESUME';
    } else if (status === 'finished') {
      el.restTime.textContent = '00:00';
      el.timerStartPauseBtn.textContent = 'START';
    } else {
      el.restTime.textContent = formatMs(remainingMs || REST_DURATION_MS);
      el.timerStartPauseBtn.textContent = 'START';
    }
  }

  // Renderers
  function renderDailyStrip() {
    el.postureToggle.setAttribute('aria-checked', String(state.daily.posture));
    el.postureText.textContent = state.daily.posture ? '[✓] Posture' : '[ ] Posture';

    const grams = state.daily.proteinGrams || 0;
    const complete = grams >= PROTEIN_COMPLETE_MIN;
    state.daily.nutrition = complete;

    el.proteinToggle.classList.toggle('is-complete', complete);
    el.proteinToggle.setAttribute('aria-expanded', String(proteinStripOpen));
    el.proteinStrip.hidden = !proteinStripOpen;
    el.proteinText.textContent = complete
      ? `[✓] Protein ${grams}/${PROTEIN_GOAL_GRAMS}g`
      : `Protein ${grams}/${PROTEIN_GOAL_GRAMS}g`;
  }

  function renderTabs() {
    el.tabA.setAttribute('aria-selected', String(state.activeTab === 'A'));
    el.tabB.setAttribute('aria-selected', String(state.activeTab === 'B'));
    el.tabA.textContent = `${WORKOUTS.A.tabLabel}${state.completedWorkouts.A ? ' [✓]' : ''}`;
    el.tabB.textContent = `${WORKOUTS.B.tabLabel}${state.completedWorkouts.B ? ' [✓]' : ''}`;
  }

  function renderWorkoutTable() {
    const workout = WORKOUTS[state.activeTab];
    el.exerciseList.innerHTML = '';

    workout.exercises.forEach((exercise) => {
      const setStates = state.sets[exercise.id] || [false, false, false];
      const cueOpen = expandedCues.has(exercise.id);

      const row = document.createElement('div');
      row.className = 'exercise-row';
      row.setAttribute('role', 'row');

      const grid = document.createElement('div');
      grid.className = 'exercise-grid';

      // Left Cell: Name + Target Scheme (+ Form Cue on tap)
      const leftCell = document.createElement('div');
      leftCell.className = 'exercise-cell-left';
      leftCell.setAttribute('role', 'cell');

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'exercise-name-btn';
      nameBtn.setAttribute('aria-expanded', String(cueOpen));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'exercise-name';
      nameSpan.textContent = exercise.name;

      const schemeSpan = document.createElement('span');
      schemeSpan.className = 'exercise-scheme';
      schemeSpan.textContent = exercise.prescription;

      nameBtn.appendChild(nameSpan);
      nameBtn.appendChild(schemeSpan);
      leftCell.appendChild(nameBtn);

      // Middle Cell: Load Input
      const loadCell = document.createElement('div');
      loadCell.className = 'exercise-cell-load';
      loadCell.setAttribute('role', 'cell');

      const loadInput = document.createElement('input');
      loadInput.type = 'text';
      loadInput.className = 'load-input';
      loadInput.maxLength = 10;
      loadInput.autocomplete = 'off';
      loadInput.spellcheck = false;
      loadInput.setAttribute('aria-label', `${exercise.name} load`);
      const prevVal = state.prevLoads[exercise.id];
      loadInput.placeholder = prevVal ? `prev: ${prevVal}` : 'Load';
      loadInput.value = state.loads[exercise.id] || '';

      let editedLoad = false;
      loadInput.addEventListener('focus', () => {
        editedLoad = false;
        const v = loadInput.value.trim().toLowerCase();
        stage.play('load', { caption: v ? `load: ${v}.` : 'set load.' });
      });
      loadInput.addEventListener('input', () => {
        editedLoad = true;
        state.loads[exercise.id] = loadInput.value;
        saveState();
        stage.play('load', { caption: 'load updated.' });
      });
      loadInput.addEventListener('blur', () => {
        state.loads[exercise.id] = loadInput.value.trim();
        loadInput.value = state.loads[exercise.id];
        saveState();
        if (editedLoad) {
          stage.play('load', {
            caption: 'load updated.',
            durationMs: 800,
            onComplete: () => syncBaselineStage()
          });
        } else {
          syncBaselineStage();
        }
      });

      loadCell.appendChild(loadInput);

      // Right Cell: 3 Square Set Boxes (32x32)
      const setsCell = document.createElement('div');
      setsCell.className = 'exercise-cell-sets';
      setsCell.setAttribute('role', 'cell');

      setStates.forEach((done, setIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'set-btn';
        btn.setAttribute('aria-pressed', String(done));
        btn.setAttribute('aria-label', `${exercise.name}, set ${setIdx + 1}`);
        btn.textContent = String(setIdx + 1);
        btn.addEventListener('click', () => toggleExerciseSet(workout.id, exercise.id, setIdx, btn));
        setsCell.appendChild(btn);
      });

      grid.appendChild(leftCell);
      grid.appendChild(loadCell);
      grid.appendChild(setsCell);

      const cuePara = document.createElement('p');
      cuePara.className = 'exercise-cue';
      cuePara.textContent = exercise.cue;
      cuePara.hidden = !cueOpen;

      nameBtn.addEventListener('click', () => {
        const nextOpen = !expandedCues.has(exercise.id);
        if (nextOpen) {
          expandedCues.add(exercise.id);
          lastOpenedCueId = exercise.id;
          stage.play(exercise.id);
        } else {
          expandedCues.delete(exercise.id);
          if (lastOpenedCueId === exercise.id) lastOpenedCueId = null;
          syncBaselineStage();
        }
        nameBtn.setAttribute('aria-expanded', String(nextOpen));
        cuePara.hidden = !nextOpen;
      });

      row.appendChild(grid);
      row.appendChild(cuePara);
      el.exerciseList.appendChild(row);
    });

    el.finishWorkoutBtn.textContent = `Finish ${workout.title}`;

    const loggedDate = state.lastLoggedBanner[workout.id];
    if (loggedDate) {
      el.sessionConfirm.textContent = `LOGGED FOR ${loggedDate}`;
      el.sessionConfirm.hidden = false;
    } else {
      el.sessionConfirm.textContent = '';
      el.sessionConfirm.hidden = true;
    }
  }

  function renderWeightLog() {
    el.weightLog.innerHTML = '';
    const sortedWeeks = Object.keys(state.weights).sort();
    const currentWk = state.weekKey;
    const currentVal = state.weights[currentWk];
    if (typeof currentVal === 'number' && document.activeElement !== el.weightInput) {
      el.weightInput.value = currentVal.toFixed(1);
    }

    if (sortedWeeks.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'No weekly weights logged.';
      el.weightLog.appendChild(li);
      return;
    }

    // Compact 4-week delta log (most recent 4 weeks, newest first)
    const recentFour = sortedWeeks.slice(-4).reverse();
    recentFour.forEach((wk) => {
      const idx = sortedWeeks.indexOf(wk);
      const val = state.weights[wk];
      let deltaText = '';
      if (idx > 0) {
        const prev = state.weights[sortedWeeks[idx - 1]];
        const diff = Math.round((val - prev) * 10) / 10;
        const sign = diff > 0 ? '+' : '';
        deltaText = ` (${sign}${diff.toFixed(1)})`;
      }
      const li = document.createElement('li');
      li.textContent = `${wk}: ${val.toFixed(1)} kg${deltaText}`;
      el.weightLog.appendChild(li);
    });
  }

  function renderNotificationStatus() {
    if (!('Notification' in window)) {
      el.notifStatusText.textContent = 'Web notifications unsupported on this browser.';
      el.enableNotifBtn.disabled = true;
      return;
    }
    const perm = Notification.permission;
    if (perm === 'granted') {
      el.notifStatusText.textContent = 'ACTIVE: 90S REST ALERTS ENABLED';
      el.enableNotifBtn.textContent = 'Notifications Enabled';
    } else if (perm === 'denied') {
      el.notifStatusText.textContent = 'BLOCKED IN BROWSER SETTINGS';
      el.enableNotifBtn.textContent = 'Notifications Blocked';
    } else {
      el.notifStatusText.textContent = 'Permission not requested';
      el.enableNotifBtn.textContent = 'Enable Notifications';
    }
  }

  function renderAll() {
    renderDailyStrip();
    renderTabs();
    renderWorkoutTable();
    renderTimer();
    renderWeightLog();
    renderNotificationStatus();
  }

  // User Actions
  function toggleExerciseSet(workoutId, exerciseId, setIdx, btn) {
    const nextVal = !state.sets[exerciseId][setIdx];
    state.sets[exerciseId][setIdx] = nextVal;
    btn.setAttribute('aria-pressed', String(nextVal));

    if (nextVal) {
      startRestTimer(REST_DURATION_MS, { deferStage: true });
      stage.play(exerciseId, {
        reps: 2,
        onComplete: () => syncBaselineStage()
      });
    } else {
      syncBaselineStage();
    }

    saveState();
  }

  function finishActiveWorkout() {
    const id = state.activeTab;
    const workout = WORKOUTS[id];
    if (!workout) return;

    const todayKey = getLocalDateKey();
    const sessionLoads = {};

    workout.exercises.forEach((ex) => {
      const val = (state.loads[ex.id] || '').trim();
      if (val) {
        sessionLoads[ex.id] = val;
        state.prevLoads[ex.id] = val;
      } else if (state.prevLoads[ex.id]) {
        sessionLoads[ex.id] = state.prevLoads[ex.id];
      }
      state.sets[ex.id] = [false, false, false];
    });

    state.completedWorkouts[id] = true;
    state.lastLoggedBanner[id] = todayKey;
    state.history.push({
      date: todayKey,
      workout: id,
      loads: sessionLoads
    });

    saveState();
    renderTabs();
    renderWorkoutTable();

    stage.play('finish', {
      dateLabel: todayKey,
      onComplete: () => syncBaselineStage()
    });
  }

  function adjustProtein(delta) {
    reconcileMidnightAndWeek();
    const prev = state.daily.proteinGrams || 0;
    const next = Math.max(0, Math.min(400, prev + delta));
    state.daily.proteinGrams = next;
    state.daily.nutrition = next >= PROTEIN_COMPLETE_MIN;
    saveState();
    renderDailyStrip();
    stage.play('protein', { grams: next });
  }

  // ICS & JSON Backup Helpers
  function escapeIcsText(str) {
    return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  function formatIcsLocalDateTime(date, hour, minute) {
    return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(hour)}${pad2(minute)}00`;
  }

  function formatIcsUtcStamp(date = new Date()) {
    return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
  }

  function getNextWeekdayDate(targetDayIndex, fromDate = new Date()) {
    const result = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const delta = (targetDayIndex - result.getDay() + 7) % 7;
    result.setDate(result.getDate() + delta);
    return result;
  }

  function generateIcsContent() {
    const dtStamp = formatIcsUtcStamp();
    const nextMonday = getNextWeekdayDate(1);
    const nextFriday = getNextWeekdayDate(5);
    const specs = [
      { workout: WORKOUTS.A, startDate: nextMonday, hour: 8, minute: 0, slotTag: '0800' },
      { workout: WORKOUTS.A, startDate: nextMonday, hour: 12, minute: 0, slotTag: '1200' },
      { workout: WORKOUTS.B, startDate: nextFriday, hour: 8, minute: 0, slotTag: '0800' },
      { workout: WORKOUTS.B, startDate: nextFriday, hour: 12, minute: 0, slotTag: '1200' }
    ];

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//hedi//Pocket Terminal//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:hedi Training Alerts'
    ];

    for (const s of specs) {
      const descLines = [
        `${s.workout.title}: ${s.workout.subtitle}`,
        `Primary ${s.workout.primaryDay} (${s.workout.backupDay} is backup).`,
        ''
      ];
      s.workout.exercises.forEach((ex, i) => {
        descLines.push(`${i + 1}. ${ex.name} — ${ex.prescription}`);
      });

      lines.push(
        'BEGIN:VEVENT',
        `UID:hedi-${s.workout.id.toLowerCase()}-${s.slotTag}@hedi.local`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${formatIcsLocalDateTime(s.startDate, s.hour, s.minute)}`,
        `DTEND:${formatIcsLocalDateTime(s.startDate, s.hour, s.minute + 30)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${s.workout.icsByDay}`,
        `SUMMARY:${escapeIcsText(`hedi — ${s.workout.title}`)}`,
        `DESCRIPTION:${escapeIcsText(descLines.join('\n'))}`,
        'BEGIN:VALARM',
        'TRIGGER:PT0S',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`${s.workout.title} (${s.workout.backupDay} backup)`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  function downloadBlob(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setBackupStatus(msg) {
    el.backupStatusText.textContent = msg;
    el.backupStatusText.hidden = !msg;
  }

  function exportDataJson() {
    saveState();
    const json = JSON.stringify(state, null, 2);
    downloadBlob(json, 'application/json;charset=utf-8', `hedi-backup-${getLocalDateKey()}.json`);
    setBackupStatus(`EXPORTED: hedi-backup-${getLocalDateKey()}.json`);
  }

  function importDataJson(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Malformed JSON backup');
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      state = loadState();
      saveState();
      renderAll();
      syncBaselineStage();
      setBackupStatus('BACKUP RESTORED.');
    } catch (_) {
      setBackupStatus('ERROR: INVALID JSON BACKUP FILE.');
    }
  }

  function clearAllHistory() {
    const ok = typeof window.confirm === 'function'
      ? window.confirm('Clear all workout history, loads, and weights?')
      : true;
    if (!ok) return;

    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (_) {}

    state = createDefaultState();
    saveState();
    renderAll();
    syncBaselineStage();
    setBackupStatus('ALL HISTORY CLEARED.');
  }

  // Event Listeners
  el.postureToggle.addEventListener('click', () => {
    reconcileMidnightAndWeek();
    state.daily.posture = !state.daily.posture;
    saveState();
    renderDailyStrip();
    if (state.daily.posture) {
      stage.play('posture', {
        durationMs: 3000,
        onComplete: () => syncBaselineStage()
      });
    } else {
      syncBaselineStage();
    }
  });

  el.proteinToggle.addEventListener('click', () => {
    proteinStripOpen = !proteinStripOpen;
    renderDailyStrip();
    if (proteinStripOpen) {
      stage.play('protein', { grams: state.daily.proteinGrams || 0 });
    } else {
      syncBaselineStage();
    }
  });

  Array.from(el.proteinStrip.querySelectorAll('.protein-inc-btn')).forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-protein-action');
      if (action === 'reset') {
        reconcileMidnightAndWeek();
        state.daily.proteinGrams = 0;
        state.daily.nutrition = false;
        saveState();
        renderDailyStrip();
        stage.play('protein', { grams: 0 });
        return;
      }
      const delta = Number(btn.getAttribute('data-protein-delta'));
      if (Number.isFinite(delta)) {
        adjustProtein(delta);
      }
    });
  });

  [el.tabA, el.tabB].forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.getAttribute('data-view');
      if (!target || state.activeTab === target) return;
      state.activeTab = target;
      saveState();
      renderTabs();
      renderWorkoutTable();
      stage.play('tab_switch', {
        workoutId: target,
        onComplete: () => syncBaselineStage()
      });
    });
  });

  el.finishWorkoutBtn.addEventListener('click', finishActiveWorkout);

  el.timerStartPauseBtn.addEventListener('click', () => {
    if (state.timer.status === 'running') {
      pauseRestTimer();
    } else if (state.timer.status === 'paused') {
      startRestTimer(state.timer.remainingMs);
    } else {
      startRestTimer(REST_DURATION_MS);
    }
  });

  el.timerResetBtn.addEventListener('click', () => {
    resetRestTimer();
  });

  el.timerPlus15Btn.addEventListener('click', () => {
    addFifteenSeconds();
  });

  function openMenu() {
    proteinStripOpen = false;
    renderDailyStrip();
    setBackupStatus('');
    renderWeightLog();
    renderNotificationStatus();
    el.drawerBackdrop.hidden = false;
    el.menuDrawer.hidden = false;
    el.closeMenuBtn.focus();
  }

  function closeMenu() {
    el.drawerBackdrop.hidden = true;
    el.menuDrawer.hidden = true;
    el.openMenuBtn.focus();
  }

  el.openMenuBtn.addEventListener('click', openMenu);
  el.closeMenuBtn.addEventListener('click', closeMenu);
  el.drawerBackdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.menuDrawer.hidden) closeMenu();
      else if (proteinStripOpen) {
        proteinStripOpen = false;
        renderDailyStrip();
        syncBaselineStage();
      }
    }
  });

  el.weightForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const parsed = parseFloat(el.weightInput.value.trim().replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 300) return;
    const rounded = Math.round(parsed * 10) / 10;
    state.weights[state.weekKey] = rounded;
    el.weightInput.value = rounded.toFixed(1);
    el.weightInput.blur();
    saveState();
    renderWeightLog();
  });

  el.exportJsonBtn.addEventListener('click', exportDataJson);
  el.importJsonBtn.addEventListener('click', () => {
    el.importFileInput.value = '';
    el.importFileInput.click();
  });
  el.importFileInput.addEventListener('change', async () => {
    const file = el.importFileInput.files && el.importFileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      importDataJson(text);
    } catch (_) {
      setBackupStatus('ERROR: FAILED TO READ FILE.');
    }
  });

  el.clearHistoryBtn.addEventListener('click', clearAllHistory);

  el.enableNotifBtn.addEventListener('click', async () => {
    unlockAudio();
    if (!('Notification' in window)) return;
    try {
      await Notification.requestPermission();
      renderNotificationStatus();
    } catch (_) {
      renderNotificationStatus();
    }
  });

  el.downloadIcsBtn.addEventListener('click', () => {
    downloadBlob(generateIcsContent(), 'text/calendar;charset=utf-8', 'hedi-workout-alerts.ics');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (reconcileMidnightAndWeek()) saveState();
      if (state.timer.status === 'running') tickRestTimer();
      renderAll();
      stage.setPaused(false);
      syncBaselineStage();
    } else {
      stage.setPaused(true);
    }
  });

  // Initialize
  renderAll();
  if (state.timer.status === 'running') {
    timerTickId = setInterval(tickRestTimer, 200);
  }
  syncBaselineStage();

  // Register Service Worker with relative path
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
