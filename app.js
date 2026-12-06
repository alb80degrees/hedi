(() => {
  'use strict';

  const STORAGE_KEY = 'hedi_ledger_state_v1';
  const REST_DURATION_MS = 90 * 1000;
  const PLUS_STEP_MS = 15 * 1000;
  const PROTEIN_GOAL_GRAMS = 100;
  const PROTEIN_COMPLETE_MIN = 90;
  const BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

  const WORKOUTS = {
    A: {
      id: 'A',
      title: 'Workout A',
      subtitle: 'Shoulders, Upper Back & Lower Abs',
      primaryDay: 'Monday',
      backupDay: 'Tuesday',
      icsByDay: 'MO',
      exercises: [
        {
          id: 'a1',
          name: 'Feet-Elevated or Weighted Pushups',
          prescription: '3×8–12',
          cue: 'Chest to floor, slow 2–3s descent',
          sets: 3
        },
        {
          id: 'a2',
          name: 'Dumbbell Bent-Over Rows',
          prescription: '3×10–12',
          cue: 'Pull elbows to hips, flat back',
          sets: 3
        },
        {
          id: 'a3',
          name: 'Dumbbell Lateral Raises',
          prescription: '3×12–15',
          cue: 'Lead with elbows, no swinging',
          sets: 3
        },
        {
          id: 'a4',
          name: 'Goblet Squats',
          prescription: '3×10–12',
          cue: 'Chest upright, break parallel',
          sets: 3
        },
        {
          id: 'a5',
          name: 'Pelvis-Curl Lying Leg Raises',
          prescription: '3×10–15',
          cue: 'Curl tailbone off the floor at the top',
          sets: 3
        }
      ]
    },
    B: {
      id: 'B',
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
          cue: 'Full lockout overhead, ribs down',
          sets: 3
        },
        {
          id: 'b2',
          name: 'Single-Arm Dumbbell Row',
          prescription: '3×10–12 / side',
          cue: 'Pause at top, full stretch down',
          sets: 3
        },
        {
          id: 'b3',
          name: 'Rear Delt Flyes (Light DBs)',
          prescription: '3×15',
          cue: 'Fixes forward shoulder roll',
          sets: 3
        },
        {
          id: 'b4',
          name: 'Dumbbell Romanian Deadlift (RDL)',
          prescription: '3×10–12',
          cue: 'Hinge hips back, soft knees',
          sets: 3
        },
        {
          id: 'b5',
          name: 'Weighted Crunches',
          prescription: '3×10–15',
          cue: 'Dumbbell on chest, curl ribs to hips',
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

  function formatShortDateFromKey(dateKey) {
    if (!dateKey || typeof dateKey !== 'string') return '';
    const parts = dateKey.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function getMondayStart(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay(); // 0 Sun .. 6 Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMonday);
    return d;
  }

  function getWeekKey(date = new Date()) {
    return getLocalDateKey(getMondayStart(date));
  }

  function formatWeekLabel(date = new Date()) {
    const monday = getMondayStart(date);
    const month = monday.toLocaleDateString('en-US', { month: 'short' });
    return `Week of ${month} ${monday.getDate()}`;
  }

  // Friday (5) and Saturday (6) -> Workout B; Sunday (0) through Thursday (4) -> Workout A
  function getScheduledWorkout(date = new Date()) {
    const day = date.getDay();
    return (day === 5 || day === 6) ? 'B' : 'A';
  }

  function createEmptySets() {
    const sets = {};
    for (const workoutKey of ['A', 'B']) {
      for (const ex of WORKOUTS[workoutKey].exercises) {
        sets[ex.id] = [false, false, false];
      }
    }
    return sets;
  }

  function createEmptyLoads() {
    const loads = {};
    for (const workoutKey of ['A', 'B']) {
      for (const ex of WORKOUTS[workoutKey].exercises) {
        loads[ex.id] = '';
      }
    }
    return loads;
  }

  function loadState() {
    const todayKey = getLocalDateKey();
    const currentWeekKey = getWeekKey();
    let parsed = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (_) {
      parsed = null;
    }

    const base = {
      weekKey: currentWeekKey,
      dateKey: todayKey,
      activeView: getScheduledWorkout(),
      daily: {
        posture: false,
        proteinGrams: 0,
        nutrition: false
      },
      completedWorkouts: {
        A: false,
        B: false
      },
      completedDates: {
        A: null,
        B: null
      },
      sets: createEmptySets(),
      loads: createEmptyLoads(),
      weights: {},
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
        endTime: null,
        remainingMs: REST_DURATION_MS
      }
    };

    if (parsed && typeof parsed === 'object') {
      // Progressive overload loads persist across sessions and weeks
      if (parsed.loads && typeof parsed.loads === 'object') {
        for (const key of Object.keys(base.loads)) {
          if (typeof parsed.loads[key] === 'string') {
            base.loads[key] = parsed.loads[key];
          }
        }
      }

      // Weekly weight history persists across weeks
      if (parsed.weights && typeof parsed.weights === 'object') {
        for (const [wk, val] of Object.entries(parsed.weights)) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(wk) && typeof val === 'number' && Number.isFinite(val)) {
            base.weights[wk] = Math.round(val * 10) / 10;
          }
        }
      }

      // Daily posture & protein reset cleanly at midnight when dateKey changes
      if (parsed.dateKey === todayKey && parsed.daily) {
        base.daily.posture = Boolean(parsed.daily.posture);
        const grams = typeof parsed.daily.proteinGrams === 'number' && Number.isFinite(parsed.daily.proteinGrams)
          ? Math.max(0, Math.round(parsed.daily.proteinGrams))
          : (parsed.daily.nutrition ? PROTEIN_GOAL_GRAMS : 0);
        base.daily.proteinGrams = grams;
        base.daily.nutrition = grams >= PROTEIN_COMPLETE_MIN;
      }

      // Weekly sessions, completion dates, and sets persist across the active Monday-Sunday week
      if (parsed.weekKey === currentWeekKey) {
        if (parsed.completedWorkouts) {
          base.completedWorkouts.A = Boolean(parsed.completedWorkouts.A);
          base.completedWorkouts.B = Boolean(parsed.completedWorkouts.B);
        }
        if (parsed.completedDates && typeof parsed.completedDates === 'object') {
          base.completedDates.A = typeof parsed.completedDates.A === 'string' ? parsed.completedDates.A : null;
          base.completedDates.B = typeof parsed.completedDates.B === 'string' ? parsed.completedDates.B : null;
        }
        if (parsed.sets) {
          for (const key of Object.keys(base.sets)) {
            if (Array.isArray(parsed.sets[key]) && parsed.sets[key].length === 3) {
              base.sets[key] = parsed.sets[key].map(Boolean);
            }
          }
        }
      }

      // Restore timer accurately across reloads
      if (parsed.timer && typeof parsed.timer === 'object') {
        if (parsed.timer.status === 'running' && typeof parsed.timer.endTime === 'number') {
          const left = parsed.timer.endTime - Date.now();
          if (left > 0) {
            base.timer.status = 'running';
            base.timer.endTime = parsed.timer.endTime;
            base.timer.remainingMs = left;
          } else {
            base.timer.status = 'idle';
            base.timer.endTime = null;
            base.timer.remainingMs = REST_DURATION_MS;
          }
        } else if (parsed.timer.status === 'paused' && typeof parsed.timer.remainingMs === 'number') {
          base.timer.status = 'paused';
          base.timer.remainingMs = Math.max(1000, parsed.timer.remainingMs);
        } else if (parsed.timer.status === 'idle' && typeof parsed.timer.remainingMs === 'number') {
          base.timer.remainingMs = Math.max(1000, parsed.timer.remainingMs);
        }
      }
    }

    return base;
  }

  let state = loadState();
  const expandedCues = new Set();
  let lastOpenedCueId = null;
  let proteinPopoverOpen = false;
  let timerTickId = null;
  let spinnerIntervalId = null;
  let spinnerFrameIdx = 0;
  let readyFlashTimeoutId = null;
  let readyFlashActive = false;
  let proteinMeterTimers = [];
  const setMorphTimers = new WeakMap();
  let audioCtx = null;

  function reconcileDateAndWeek() {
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
      state.completedDates = { A: null, B: null };
      state.sets = createEmptySets();
      // state.loads and state.weights intentionally preserved across weeks
      changed = true;
    }
    return changed;
  }

  function saveState() {
    reconcileDateAndWeek();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors in restricted private modes
    }
  }

  // DOM Elements
  const el = {
    openMenuBtn: document.getElementById('openMenuBtn'),
    closeMenuBtn: document.getElementById('closeMenuBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    menuDrawer: document.getElementById('menuDrawer'),
    postureToggle: document.getElementById('postureToggle'),
    postureBracket: document.getElementById('postureBracket'),
    proteinToggle: document.getElementById('proteinToggle'),
    proteinMark: document.getElementById('proteinMark'),
    proteinLabel: document.getElementById('proteinLabel'),
    proteinPopover: document.getElementById('proteinPopover'),
    tabA: document.getElementById('tabA'),
    tabB: document.getElementById('tabB'),
    tabDoneA: document.getElementById('tabDoneA'),
    tabDoneB: document.getElementById('tabDoneB'),
    workoutProgress: document.getElementById('workoutProgress'),
    workoutProgressFill: document.getElementById('workoutProgressFill'),
    exerciseList: document.getElementById('exerciseList'),
    finishWorkoutBtn: document.getElementById('finishWorkoutBtn'),
    sessionConfirm: document.getElementById('sessionConfirm'),
    asciiStagePre: document.getElementById('asciiStagePre'),
    asciiStageCaption: document.getElementById('asciiStageCaption'),
    restBar: document.getElementById('restBar'),
    restSpinner: document.getElementById('restSpinner'),
    restPrefix: document.getElementById('restPrefix'),
    restTime: document.getElementById('restTime'),
    timerPlus15Btn: document.getElementById('timerPlus15Btn'),
    timerStartPauseBtn: document.getElementById('timerStartPauseBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
    weightWeekLabel: document.getElementById('weightWeekLabel'),
    weightForm: document.getElementById('weightForm'),
    weightInput: document.getElementById('weightInput'),
    weightSummary: document.getElementById('weightSummary'),
    enableNotifBtn: document.getElementById('enableNotifBtn'),
    notifStatusText: document.getElementById('notifStatusText'),
    downloadIcsBtn: document.getElementById('downloadIcsBtn'),
    overrideBtnA: document.getElementById('overrideBtnA'),
    overrideBtnB: document.getElementById('overrideBtnB'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonBtn: document.getElementById('importJsonBtn'),
    importFileInput: document.getElementById('importFileInput'),
    backupStatusText: document.getElementById('backupStatusText')
  };

  // Audio / Haptics / Web Notification for Rest Completion
  function ensureAudioReady() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playCompletionChime() {
    try {
      ensureAudioReady();
      if (audioCtx) {
        const now = audioCtx.currentTime;
        const notes = [587.33, 880.0];
        notes.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.16 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.28);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.3);
        });
      }
    } catch (_) {}

    if ('vibrate' in navigator) {
      try {
        navigator.vibrate([180, 90, 220]);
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
          reg.showNotification(title, options).catch(() => {
            new Notification(title, options);
          });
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

  // ASCII Micro-Animation Helpers
  function startSpinner() {
    stopSpinner();
    if (prefersReducedMotion()) return;
    spinnerFrameIdx = 0;
    el.restSpinner.hidden = false;
    el.restSpinner.textContent = BRAILLE_FRAMES[0];
    spinnerIntervalId = setInterval(() => {
      spinnerFrameIdx = (spinnerFrameIdx + 1) % BRAILLE_FRAMES.length;
      el.restSpinner.textContent = BRAILLE_FRAMES[spinnerFrameIdx];
    }, 120);
  }

  function stopSpinner() {
    if (spinnerIntervalId !== null) {
      clearInterval(spinnerIntervalId);
      spinnerIntervalId = null;
    }
    el.restSpinner.textContent = '';
    el.restSpinner.hidden = true;
  }

  function clearReadyFlash() {
    if (readyFlashTimeoutId !== null) {
      clearTimeout(readyFlashTimeoutId);
      readyFlashTimeoutId = null;
    }
    readyFlashActive = false;
  }

  function clearProteinMeterAnim() {
    proteinMeterTimers.forEach(clearTimeout);
    proteinMeterTimers = [];
  }

  function animateProteinGoalHit() {
    clearProteinMeterAnim();
    if (prefersReducedMotion()) {
      el.proteinMark.textContent = '[✓]';
      return;
    }
    el.proteinMark.textContent = '[  ]';
    proteinMeterTimers.push(
      setTimeout(() => { el.proteinMark.textContent = '[= ]'; }, 65),
      setTimeout(() => { el.proteinMark.textContent = '[==]'; }, 130),
      setTimeout(() => {
        el.proteinMark.textContent = '[✓]';
        proteinMeterTimers = [];
      }, 200)
    );
  }

  // Interactive ASCII Stage Controller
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

  function getOpenCueInActiveWorkout() {
    const workout = WORKOUTS[state.activeView];
    if (!workout) return null;
    if (lastOpenedCueId && expandedCues.has(lastOpenedCueId)) {
      const belongs = workout.exercises.some((ex) => ex.id === lastOpenedCueId);
      if (belongs) return lastOpenedCueId;
    }
    const found = workout.exercises.find((ex) => expandedCues.has(ex.id));
    return found ? found.id : null;
  }

  function syncBaselineStage() {
    if (proteinPopoverOpen) {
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
    stage.play('idle', {
      isDoneToday: Boolean(state.completedWorkouts[state.activeView])
    });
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
    ensureAudioReady();
    clearTimerInterval();
    clearReadyFlash();
    state.timer.status = 'running';
    state.timer.remainingMs = durationMs;
    state.timer.endTime = Date.now() + durationMs;
    saveState();
    startSpinner();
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
    stopSpinner();
    clearReadyFlash();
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
    stopSpinner();
    clearReadyFlash();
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
      stopSpinner();
      return;
    }
    const remaining = state.timer.endTime - Date.now();
    if (remaining <= 0) {
      clearTimerInterval();
      stopSpinner();
      state.timer.status = 'finished';
      state.timer.remainingMs = 0;
      state.timer.endTime = null;
      saveState();

      if (!prefersReducedMotion()) {
        readyFlashActive = true;
        renderTimer();
        readyFlashTimeoutId = setTimeout(() => {
          readyFlashActive = false;
          readyFlashTimeoutId = null;
          renderTimer();
        }, 1500);
      } else {
        renderTimer();
      }

      stage.play('rest_ready', {
        durationMs: 2200,
        onComplete: () => syncBaselineStage()
      });
      playCompletionChime();
      return;
    }
    state.timer.remainingMs = remaining;
    el.restTime.textContent = formatMs(remaining);
    stage.updateRest(remaining, Math.max(REST_DURATION_MS, remaining));
  }

  function renderTimer() {
    const { status, remainingMs } = state.timer;
    const isActive = status === 'running' || status === 'paused';
    const isFinished = status === 'finished';

    el.restBar.classList.toggle('is-active', isActive);
    el.restBar.classList.toggle('is-finished', isFinished);

    if (status === 'running') {
      el.restPrefix.hidden = true;
      el.restSpinner.hidden = prefersReducedMotion();
      el.restTime.textContent = formatMs(remainingMs);
      el.timerPlus15Btn.hidden = false;
      el.timerResetBtn.hidden = false;
      el.timerStartPauseBtn.textContent = 'Pause';
    } else if (status === 'paused') {
      el.restPrefix.hidden = true;
      el.restSpinner.hidden = true;
      el.restTime.textContent = formatMs(remainingMs);
      el.timerPlus15Btn.hidden = false;
      el.timerResetBtn.hidden = false;
      el.timerStartPauseBtn.textContent = 'Resume';
    } else if (isFinished) {
      el.restPrefix.hidden = true;
      el.restSpinner.hidden = true;
      el.restTime.textContent = readyFlashActive ? '[ READY ]' : '00:00';
      el.timerPlus15Btn.hidden = false;
      el.timerResetBtn.hidden = false;
      el.timerStartPauseBtn.textContent = 'Start';
    } else {
      // Quiet idle bar: "Rest 01:30" on left, subtle "Start" on right
      el.restPrefix.hidden = false;
      el.restSpinner.hidden = true;
      el.restTime.textContent = formatMs(remainingMs || REST_DURATION_MS);
      el.timerPlus15Btn.hidden = true;
      el.timerResetBtn.hidden = true;
      el.timerStartPauseBtn.textContent = 'Start';
    }
  }

  // Renderers
  function renderDailyStrip() {
    el.postureToggle.setAttribute('aria-checked', String(state.daily.posture));
    el.postureBracket.textContent = state.daily.posture ? '[✓]' : '[ ]';

    const grams = state.daily.proteinGrams || 0;
    const complete = grams >= PROTEIN_COMPLETE_MIN;
    state.daily.nutrition = complete;

    el.proteinToggle.classList.toggle('is-complete', complete);
    el.proteinToggle.setAttribute('aria-expanded', String(proteinPopoverOpen));
    el.proteinPopover.hidden = !proteinPopoverOpen;
    el.proteinLabel.textContent = `Protein ${grams}/${PROTEIN_GOAL_GRAMS}g`;

    if (complete) {
      if (proteinMeterTimers.length === 0) {
        el.proteinMark.textContent = '[✓]';
      }
    } else {
      clearProteinMeterAnim();
      el.proteinMark.textContent = '';
    }
  }

  function renderTabs() {
    el.tabA.setAttribute('aria-selected', String(state.activeView === 'A'));
    el.tabB.setAttribute('aria-selected', String(state.activeView === 'B'));
    el.tabDoneA.hidden = !state.completedWorkouts.A;
    el.tabDoneB.hidden = !state.completedWorkouts.B;
  }

  function renderProgressBar() {
    const workout = WORKOUTS[state.activeView];
    let completedCount = 0;
    const totalSets = workout.exercises.length * 3; // 15

    workout.exercises.forEach((ex) => {
      const setArr = state.sets[ex.id] || [false, false, false];
      setArr.forEach((done) => {
        if (done) completedCount += 1;
      });
    });

    const pct = (completedCount / totalSets) * 100;
    el.workoutProgress.setAttribute('aria-valuenow', String(completedCount));
    el.workoutProgressFill.style.width = `${pct}%`;
  }

  function renderSessionConfirm(workout) {
    const isLogged = state.completedWorkouts[workout.id];
    const loggedDateKey = state.completedDates[workout.id];
    if (isLogged && loggedDateKey) {
      el.sessionConfirm.textContent = `Logged for ${formatShortDateFromKey(loggedDateKey)}`;
      el.sessionConfirm.hidden = false;
    } else {
      el.sessionConfirm.textContent = '';
      el.sessionConfirm.hidden = true;
    }
  }

  function renderWorkoutPanel() {
    const workout = WORKOUTS[state.activeView];
    el.exerciseList.innerHTML = '';

    workout.exercises.forEach((exercise) => {
      const setStates = state.sets[exercise.id] || [false, false, false];
      const allDone = setStates.every(Boolean);
      const cueOpen = expandedCues.has(exercise.id);

      const li = document.createElement('li');
      li.className = `exercise-row${allDone ? ' all-sets-done' : ''}${cueOpen ? ' is-cue-open' : ''}`;

      const mainRow = document.createElement('div');
      mainRow.className = 'exercise-main';

      const lead = document.createElement('div');
      lead.className = 'exercise-lead';

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'exercise-name-btn';
      nameBtn.setAttribute('aria-expanded', String(cueOpen));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'exercise-name';
      nameSpan.textContent = exercise.name;

      const prescSpan = document.createElement('span');
      prescSpan.className = 'exercise-prescription';
      prescSpan.textContent = exercise.prescription;

      nameBtn.appendChild(nameSpan);
      nameBtn.appendChild(prescSpan);
      lead.appendChild(nameBtn);

      const controls = document.createElement('div');
      controls.className = 'exercise-controls';

      const loadInput = document.createElement('input');
      loadInput.type = 'text';
      loadInput.className = 'load-input';
      loadInput.placeholder = 'Load';
      loadInput.maxLength = 10;
      loadInput.autocomplete = 'off';
      loadInput.spellcheck = false;
      loadInput.setAttribute('aria-label', `${exercise.name} load`);
      loadInput.value = state.loads[exercise.id] || '';

      let editedLoad = false;
      loadInput.addEventListener('focus', () => {
        editedLoad = false;
        const val = loadInput.value.trim().toLowerCase();
        stage.play('load', {
          caption: val ? `load: ${val}.` : 'set working load.'
        });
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
            durationMs: 900,
            onComplete: () => syncBaselineStage()
          });
        } else {
          syncBaselineStage();
        }
      });

      const setGroup = document.createElement('div');
      setGroup.className = 'set-group';
      setGroup.setAttribute('role', 'group');
      setGroup.setAttribute('aria-label', `${exercise.name} sets`);

      setStates.forEach((done, setIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'set-btn';
        btn.setAttribute('aria-pressed', String(done));
        btn.setAttribute('aria-label', `${exercise.name}, set ${setIdx + 1}`);
        btn.textContent = String(setIdx + 1);
        btn.addEventListener('click', () => toggleExerciseSet(workout.id, exercise.id, setIdx, btn, li));
        setGroup.appendChild(btn);
      });

      controls.appendChild(loadInput);
      controls.appendChild(setGroup);

      mainRow.appendChild(lead);
      mainRow.appendChild(controls);

      const cueDrawer = document.createElement('div');
      cueDrawer.className = 'cue-drawer';
      cueDrawer.setAttribute('aria-hidden', String(!cueOpen));

      const cueInner = document.createElement('div');
      cueInner.className = 'cue-inner';

      const cuePara = document.createElement('p');
      cuePara.className = 'exercise-cue';
      cuePara.textContent = exercise.cue;

      cueInner.appendChild(cuePara);
      cueDrawer.appendChild(cueInner);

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
        li.classList.toggle('is-cue-open', nextOpen);
        nameBtn.setAttribute('aria-expanded', String(nextOpen));
        cueDrawer.setAttribute('aria-hidden', String(!nextOpen));
      });

      li.appendChild(mainRow);
      li.appendChild(cueDrawer);
      el.exerciseList.appendChild(li);
    });

    el.finishWorkoutBtn.textContent = `Finish ${workout.title}`;
    renderSessionConfirm(workout);
    renderProgressBar();
  }

  function renderMenuDrawer() {
    el.weightWeekLabel.textContent = formatWeekLabel();

    const currentWk = state.weekKey;
    const sortedWeeks = Object.keys(state.weights).sort();
    const priorWeeks = sortedWeeks.filter((wk) => wk < currentWk);
    const prevWk = priorWeeks.length > 0 ? priorWeeks[priorWeeks.length - 1] : null;
    const currentWeight = state.weights[currentWk];

    if (typeof currentWeight === 'number') {
      if (document.activeElement !== el.weightInput) {
        el.weightInput.value = currentWeight.toFixed(1);
      }
      if (prevWk !== null && typeof state.weights[prevWk] === 'number') {
        const delta = Math.round((currentWeight - state.weights[prevWk]) * 10) / 10;
        const sign = delta > 0 ? '+' : '';
        el.weightSummary.textContent = `${currentWeight.toFixed(1)} kg (${sign}${delta.toFixed(1)})`;
      } else {
        el.weightSummary.textContent = `${currentWeight.toFixed(1)} kg`;
      }
    } else {
      if (document.activeElement !== el.weightInput) {
        el.weightInput.value = '';
      }
      if (prevWk !== null && typeof state.weights[prevWk] === 'number') {
        el.weightSummary.textContent = `Last week: ${state.weights[prevWk].toFixed(1)} kg`;
      } else {
        el.weightSummary.textContent = 'No entry logged this week';
      }
    }

    el.overrideBtnA.textContent = state.completedWorkouts.A ? 'Workout A: Done [✓]' : 'Workout A: Open';
    el.overrideBtnB.textContent = state.completedWorkouts.B ? 'Workout B: Done [✓]' : 'Workout B: Open';

    renderNotificationStatus();
  }

  function renderNotificationStatus() {
    if (!('Notification' in window)) {
      el.notifStatusText.textContent = 'Web notifications unsupported on this browser; use calendar alerts below.';
      el.enableNotifBtn.disabled = true;
      el.enableNotifBtn.textContent = 'Notifications unavailable';
      return;
    }

    const perm = Notification.permission;
    if (perm === 'granted') {
      el.notifStatusText.textContent = 'Active: 90s rest alerts enabled.';
      el.enableNotifBtn.textContent = 'Notifications enabled';
    } else if (perm === 'denied') {
      el.notifStatusText.textContent = 'Blocked in browser settings. Enable in site permissions.';
      el.enableNotifBtn.textContent = 'Notifications blocked';
    } else {
      el.notifStatusText.textContent = 'Permission not requested yet.';
      el.enableNotifBtn.textContent = 'Enable notifications';
    }
  }

  function renderAll() {
    renderDailyStrip();
    renderTabs();
    renderWorkoutPanel();
    renderTimer();
    renderMenuDrawer();
  }

  // User Actions
  function toggleExerciseSet(workoutId, exerciseId, setIdx, btn, rowEl) {
    const existingTimers = setMorphTimers.get(btn);
    if (existingTimers) {
      existingTimers.forEach(clearTimeout);
      setMorphTimers.delete(btn);
    }

    const current = state.sets[exerciseId][setIdx];
    const nextVal = !current;
    state.sets[exerciseId][setIdx] = nextVal;

    btn.setAttribute('aria-pressed', String(nextVal));
    rowEl.classList.toggle('all-sets-done', state.sets[exerciseId].every(Boolean));

    if (nextVal) {
      startRestTimer(REST_DURATION_MS, { deferStage: true });
      stage.play(exerciseId, {
        reps: 2,
        onComplete: () => syncBaselineStage()
      });

      if (prefersReducedMotion()) {
        btn.textContent = String(setIdx + 1);
      } else {
        const frames = ['[', '/', '*', '✓'];
        btn.textContent = frames[0];
        const timers = [
          setTimeout(() => { btn.textContent = frames[1]; }, 60),
          setTimeout(() => { btn.textContent = frames[2]; }, 120),
          setTimeout(() => { btn.textContent = frames[3]; }, 180),
          setTimeout(() => {
            btn.textContent = String(setIdx + 1);
            setMorphTimers.delete(btn);
          }, 240)
        ];
        setMorphTimers.set(btn, timers);
      }
    } else {
      btn.textContent = String(setIdx + 1);
    }

    saveState();
    renderProgressBar();
  }

  function finishActiveWorkout() {
    const id = state.activeView;
    const workout = WORKOUTS[id];
    if (!workout) return;

    const loggedKey = getLocalDateKey();
    state.completedWorkouts[id] = true;
    state.completedDates[id] = loggedKey;

    workout.exercises.forEach((ex) => {
      state.sets[ex.id] = [false, false, false];
    });

    saveState();
    renderTabs();
    renderWorkoutPanel();
    renderMenuDrawer();
    stage.play('finish', {
      dateLabel: formatShortDateFromKey(loggedKey).toLowerCase(),
      onComplete: () => syncBaselineStage()
    });
  }

  function adjustProtein(delta) {
    reconcileDateAndWeek();
    const prevGrams = state.daily.proteinGrams || 0;
    const wasComplete = prevGrams >= PROTEIN_COMPLETE_MIN;
    const nextGrams = Math.max(0, Math.min(400, prevGrams + delta));
    const nowComplete = nextGrams >= PROTEIN_COMPLETE_MIN;

    state.daily.proteinGrams = nextGrams;
    state.daily.nutrition = nowComplete;

    if (!wasComplete && nowComplete) {
      animateProteinGoalHit();
    }
    saveState();
    renderDailyStrip();
    stage.play('protein', { grams: nextGrams });
  }

  // ICS Calendar Generation (RFC 5545 compliant, recurring RRULE + VALARM)
  function escapeIcsText(str) {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  }

  function formatIcsLocalDateTime(date, hour, minute) {
    return (
      `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
      `T${pad2(hour)}${pad2(minute)}00`
    );
  }

  function formatIcsUtcStamp(date = new Date()) {
    return (
      `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
      `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
    );
  }

  function getNextWeekdayDate(targetDayIndex, fromDate = new Date()) {
    const result = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const current = result.getDay();
    const delta = (targetDayIndex - current + 7) % 7;
    result.setDate(result.getDate() + delta);
    return result;
  }

  function buildWorkoutDescription(workout) {
    const lines = [
      `${workout.title}: ${workout.subtitle}`,
      `Schedule: Primary ${workout.primaryDay} (${workout.backupDay} is the backup day).`,
      '',
      'Exercises:'
    ];
    workout.exercises.forEach((ex, i) => {
      lines.push(`${i + 1}. ${ex.name} — ${ex.prescription} (${ex.cue})`);
    });
    lines.push('', 'Daily baseline: 10 Wall Slides + 90-110g protein (~1,900-2,100 kcal).');
    return lines.join('\n');
  }

  function generateIcsContent() {
    const dtStamp = formatIcsUtcStamp();
    const nextMonday = getNextWeekdayDate(1);
    const nextFriday = getNextWeekdayDate(5);

    const scheduleSpecs = [
      { workout: WORKOUTS.A, startDate: nextMonday, hour: 8, minute: 0, slotTag: '0800' },
      { workout: WORKOUTS.A, startDate: nextMonday, hour: 12, minute: 0, slotTag: '1200' },
      { workout: WORKOUTS.B, startDate: nextFriday, hour: 8, minute: 0, slotTag: '0800' },
      { workout: WORKOUTS.B, startDate: nextFriday, hour: 12, minute: 0, slotTag: '1200' }
    ];

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//hedi//Personal Training Ledger//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:hedi Training Alerts'
    ];

    for (const spec of scheduleSpecs) {
      const { workout, startDate, hour, minute, slotTag } = spec;
      const dtStart = formatIcsLocalDateTime(startDate, hour, minute);
      const dtEnd = formatIcsLocalDateTime(startDate, hour, minute + 30);
      const uid = `hedi-${workout.id.toLowerCase()}-${slotTag}@hedi.local`;
      const summary = `hedi — ${workout.title} (${workout.subtitle})`;
      const description = escapeIcsText(buildWorkoutDescription(workout));

      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${workout.icsByDay}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${description}`,
        'BEGIN:VALARM',
        'TRIGGER:PT0S',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`${workout.title} (${workout.backupDay} backup)`)}`,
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

  function downloadIcsFile() {
    downloadBlob(generateIcsContent(), 'text/calendar;charset=utf-8', 'hedi-workout-alerts.ics');
  }

  // JSON Backup Export & Import
  function setBackupStatus(msg) {
    el.backupStatusText.textContent = msg;
    el.backupStatusText.hidden = !msg;
  }

  function exportJsonBackup() {
    saveState();
    const json = JSON.stringify(state, null, 2);
    downloadBlob(json, 'application/json;charset=utf-8', `hedi-backup-${getLocalDateKey()}.json`);
    setBackupStatus('Backup exported.');
  }

  function importJsonBackup(rawText) {
    try {
      const incoming = JSON.parse(rawText);
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        throw new Error('Invalid JSON structure');
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
      state = loadState();
      saveState();
      renderAll();
      setBackupStatus('Backup restored.');
    } catch (_) {
      setBackupStatus('Invalid backup file.');
    }
  }

  // Event Listeners
  el.postureToggle.addEventListener('click', () => {
    reconcileDateAndWeek();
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
    proteinPopoverOpen = !proteinPopoverOpen;
    renderDailyStrip();
    if (proteinPopoverOpen) {
      stage.play('protein', { grams: state.daily.proteinGrams || 0 });
    } else {
      syncBaselineStage();
    }
  });

  Array.from(el.proteinPopover.querySelectorAll('[data-protein-delta]')).forEach((chip) => {
    chip.addEventListener('click', () => {
      const delta = Number(chip.getAttribute('data-protein-delta'));
      if (Number.isFinite(delta)) {
        adjustProtein(delta);
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!proteinPopoverOpen) return;
    const t = e.target;
    if (t && typeof t.closest === 'function' && !t.closest('.daily-strip-wrap')) {
      proteinPopoverOpen = false;
      renderDailyStrip();
      syncBaselineStage();
    }
  });

  [el.tabA, el.tabB].forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const targetView = tabBtn.getAttribute('data-view');
      if (!targetView || state.activeView === targetView) return;
      state.activeView = targetView;
      renderTabs();
      renderWorkoutPanel();
      stage.play('tab_switch', {
        workoutId: targetView,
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

  // Menu Slide-Over Drawer
  function openMenu() {
    proteinPopoverOpen = false;
    renderDailyStrip();
    setBackupStatus('');
    renderMenuDrawer();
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
      if (!el.menuDrawer.hidden) {
        closeMenu();
      } else if (proteinPopoverOpen) {
        proteinPopoverOpen = false;
        renderDailyStrip();
        syncBaselineStage();
      }
    }
  });

  el.weightForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = el.weightInput.value.trim().replace(',', '.');
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 300) {
      el.weightSummary.textContent = 'Enter a valid weight in kg (e.g. 53.0)';
      return;
    }
    const rounded = Math.round(parsed * 10) / 10;
    state.weights[state.weekKey] = rounded;
    el.weightInput.value = rounded.toFixed(1);
    el.weightInput.blur();
    saveState();
    renderMenuDrawer();
  });

  el.overrideBtnA.addEventListener('click', () => {
    const next = !state.completedWorkouts.A;
    state.completedWorkouts.A = next;
    state.completedDates.A = next ? (state.completedDates.A || getLocalDateKey()) : null;
    saveState();
    renderAll();
    syncBaselineStage();
  });

  el.overrideBtnB.addEventListener('click', () => {
    const next = !state.completedWorkouts.B;
    state.completedWorkouts.B = next;
    state.completedDates.B = next ? (state.completedDates.B || getLocalDateKey()) : null;
    saveState();
    renderAll();
    syncBaselineStage();
  });

  el.enableNotifBtn.addEventListener('click', async () => {
    ensureAudioReady();
    if (!('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      renderNotificationStatus();
      if (result === 'granted') {
        triggerRestNotification();
      }
    } catch (_) {
      renderNotificationStatus();
    }
  });

  el.downloadIcsBtn.addEventListener('click', downloadIcsFile);

  el.exportJsonBtn.addEventListener('click', exportJsonBackup);
  el.importJsonBtn.addEventListener('click', () => {
    el.importFileInput.value = '';
    el.importFileInput.click();
  });
  el.importFileInput.addEventListener('change', async () => {
    const file = el.importFileInput.files && el.importFileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      importJsonBackup(text);
    } catch (_) {
      setBackupStatus('Failed to read file.');
    }
  });

  // Reconcile timer & midnight rollover whenever user returns to the app; pause stage loop when hidden
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (reconcileDateAndWeek()) {
        saveState();
      }
      if (state.timer.status === 'running') {
        tickRestTimer();
      }
      renderAll();
      stage.setPaused(false);
      syncBaselineStage();
    } else {
      stage.setPaused(true);
    }
  });

  // Respond live if OS reduced-motion setting flips mid-session
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = () => {
      if (mq.matches) {
        stopSpinner();
        clearReadyFlash();
        clearProteinMeterAnim();
        renderAll();
        syncBaselineStage();
      } else {
        if (state.timer.status === 'running') {
          startSpinner();
        }
        syncBaselineStage();
      }
    };
    if (mq.addEventListener) {
      mq.addEventListener('change', onMotionChange);
    }
  }

  // Initialize
  renderAll();
  if (state.timer.status === 'running') {
    startSpinner();
    timerTickId = setInterval(tickRestTimer, 200);
  }
  syncBaselineStage();

  // Register Service Worker using relative path for GitHub Pages subpath compatibility
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
