(() => {
  'use strict';

  const STORAGE_KEY = 'hedi_pocket_terminal_v1';
  const LEGACY_STORAGE_KEY = 'hedi_ledger_state_v1';
  const REST_DURATION_MS = 90 * 1000;
  const PLUS_STEP_MS = 15 * 1000;
  const PROTEIN_GOAL_GRAMS = 100;
  const PROTEIN_COMPLETE_MIN = 90;
  const BACKUP_OVERDUE_DAYS = 14;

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
          cue: 'pull to lower ribs (~45° elbows); flat back',
          sets: 3
        },
        {
          id: 'a3',
          name: 'Dumbbell Lateral Raises',
          prescription: '3×12–15',
          cue: '30° scapular plane; lead with elbows',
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
          cue: 'curl tailbone off floor; slow uncurl down',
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
          cue: 'braced flat back; full stretch to hip drive',
          sets: 3
        },
        {
          id: 'b3',
          name: 'Rear Delt Flyes (Light DBs)',
          prescription: '3×15',
          cue: 'shoulders down; sweep wide, minimal blade pinch',
          sets: 3
        },
        {
          id: 'b4',
          name: 'Dumbbell Romanian Deadlift (RDL)',
          prescription: '3×10–12',
          cue: 'push hips back; stop when hips stop moving back',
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

  function parseDateKeyMs(dateKey) {
    if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return NaN;
    const [y, m, d] = dateKey.split('-').map(Number);
    return new Date(y, m - 1, d).getTime();
  }

  function daysBetweenKeys(fromKey, toKey) {
    const a = parseDateKeyMs(fromKey);
    const b = parseDateKeyMs(toKey);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
    return Math.floor((b - a) / (24 * 60 * 60 * 1000));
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
      sessions: {
        A: { activeSessionDate: null },
        B: { activeSessionDate: null }
      },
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
      lastExportDate: null,
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
        endTimestamp: null,
        remainingMs: REST_DURATION_MS
      }
    };
  }

  // Safe localStorage wrapper with graceful degradation
  let storageWarningMsg = '';

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      storageWarningMsg = 'STORAGE UNAVAILABLE — RUNNING IN MEMORY ONLY';
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (_) {
      storageWarningMsg = 'STORAGE UNAVAILABLE — CHANGES NOT SAVED';
      renderStorageNotice();
      return false;
    }
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (_) {
      storageWarningMsg = 'STORAGE UNAVAILABLE — RUNNING IN MEMORY ONLY';
      renderStorageNotice();
    }
  }

  function hydrateState(parsed) {
    const todayKey = getLocalDateKey();
    const currentWeekKey = getWeekKey();
    const base = createDefaultState();

    if (!parsed || typeof parsed !== 'object') return base;

    if (parsed.activeTab === 'A' || parsed.activeTab === 'B') {
      base.activeTab = parsed.activeTab;
    } else if (parsed.activeView === 'A' || parsed.activeView === 'B') {
      base.activeTab = parsed.activeView;
    }

    // Hydrate activeSessionDate per workout
    if (parsed.sessions && typeof parsed.sessions === 'object') {
      for (const id of ['A', 'B']) {
        const s = parsed.sessions[id];
        if (s && typeof s.activeSessionDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.activeSessionDate)) {
          base.sessions[id].activeSessionDate = s.activeSessionDate;
        }
      }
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
        if (typeof parsed.prevLoads[key] === 'string' && parsed.prevLoads[key].trim()) {
          base.prevLoads[key] = parsed.prevLoads[key].trim();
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

    if (typeof parsed.lastExportDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastExportDate)) {
      base.lastExportDate = parsed.lastExportDate;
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

    // Wall-clock drift-proof timer restoration
    if (parsed.timer && typeof parsed.timer === 'object') {
      const ts = typeof parsed.timer.endTimestamp === 'number'
        ? parsed.timer.endTimestamp
        : (typeof parsed.timer.endTime === 'number' ? parsed.timer.endTime : null);
      if (parsed.timer.status === 'running' && ts !== null) {
        const left = ts - Date.now();
        if (left > 0) {
          base.timer.status = 'running';
          base.timer.endTimestamp = ts;
          base.timer.remainingMs = left;
        } else {
          base.timer.status = 'finished';
          base.timer.endTimestamp = null;
          base.timer.remainingMs = 0;
        }
      } else if (parsed.timer.status === 'paused' && typeof parsed.timer.remainingMs === 'number') {
        base.timer.status = 'paused';
        base.timer.endTimestamp = null;
        base.timer.remainingMs = Math.max(1000, parsed.timer.remainingMs);
      }
    }

    return base;
  }

  function loadState() {
    let parsed = null;
    const raw = safeStorageGet(STORAGE_KEY) || safeStorageGet(LEGACY_STORAGE_KEY);
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch (_) {
        parsed = null;
        storageWarningMsg = 'STORAGE CORRUPTED — RESET TO DEFAULT STATE';
      }
    }
    return hydrateState(parsed);
  }

  let state = loadState();
  const expandedCues = new Set();
  let lastOpenedCueId = null;
  let proteinStripOpen = false;
  let timerTickId = null;
  let flashTimerId = null;
  let audioCtx = null;

  // Failsafe transient state
  let finishConfirm = null;       // { workoutId, timerId }
  let lastLogUndo = null;         // { workoutId, dateKey, prevSets, prevCompleted, prevBanner, prevSessionDate, prevLoadsSnapshot, historyEntry, timerId }
  let proteinUndo = null;         // { lastProteinCount, timerId }
  let clearHistoryConfirmId = null;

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
      changed = true;
    }
    return changed;
  }

  function saveState() {
    reconcileMidnightAndWeek();
    safeStorageSet(STORAGE_KEY, JSON.stringify(state));
  }

  // DOM Elements
  const el = {
    pocketTerminal: document.getElementById('pocketTerminal'),
    stagePane: document.getElementById('stagePane'),
    openMenuBtn: document.getElementById('openMenuBtn'),
    menuBackupDot: document.getElementById('menuBackupDot'),
    storageNotice: document.getElementById('storageNotice'),
    closeMenuBtn: document.getElementById('closeMenuBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    menuDrawer: document.getElementById('menuDrawer'),
    postureToggle: document.getElementById('postureToggle'),
    postureText: document.getElementById('postureText'),
    proteinToggle: document.getElementById('proteinToggle'),
    proteinText: document.getElementById('proteinText'),
    proteinStrip: document.getElementById('proteinStrip'),
    proteinResetBtn: document.getElementById('proteinResetBtn'),
    tabA: document.getElementById('tabA'),
    tabB: document.getElementById('tabB'),
    staleBanner: document.getElementById('staleBanner'),
    staleBannerCopy: document.getElementById('staleBannerCopy'),
    staleLogBtn: document.getElementById('staleLogBtn'),
    staleResumeBtn: document.getElementById('staleResumeBtn'),
    staleDiscardBtn: document.getElementById('staleDiscardBtn'),
    exerciseList: document.getElementById('exerciseList'),
    dailySection: document.getElementById('dailySection'),
    asciiStageViewport: document.getElementById('asciiStageViewport'),
    asciiStagePre: document.getElementById('asciiStagePre'),
    asciiStageCaption: document.getElementById('asciiStageCaption'),
    finishWorkoutBtn: document.getElementById('finishWorkoutBtn'),
    sessionConfirm: document.getElementById('sessionConfirm'),
    sessionConfirmText: document.getElementById('sessionConfirmText'),
    undoFinishBtn: document.getElementById('undoFinishBtn'),
    restBar: document.getElementById('restBar'),
    restTime: document.getElementById('restTime'),
    timerPlus15Btn: document.getElementById('timerPlus15Btn'),
    timerStartPauseBtn: document.getElementById('timerStartPauseBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
    weightForm: document.getElementById('weightForm'),
    weightInput: document.getElementById('weightInput'),
    weightLog: document.getElementById('weightLog'),
    backupOverdueNotice: document.getElementById('backupOverdueNotice'),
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
      icon: './icons/icon-192.png',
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

  function findWorkoutIdForExercise(exerciseId) {
    for (const wId of ['A', 'B']) {
      if (WORKOUTS[wId].exercises.some((ex) => ex.id === exerciseId)) return wId;
    }
    return state.activeTab;
  }

  function getExerciseSetProgress(exerciseId) {
    const arr = state.sets[exerciseId] || [false, false, false];
    const completed = arr.filter(Boolean).length;
    return { completed, total: arr.length };
  }

  function completeNextSetFromConsole(exerciseId) {
    const workoutId = findWorkoutIdForExercise(exerciseId);
    if (!state.sets[exerciseId]) {
      state.sets[exerciseId] = [false, false, false];
    }
    const arr = state.sets[exerciseId];
    let targetIdx = arr.findIndex((done) => !done);
    let loggedSetNum = arr.length;
    if (targetIdx !== -1) {
      arr[targetIdx] = true;
      loggedSetNum = targetIdx + 1;
    }
    clearFinishConfirm();
    state.sessions[workoutId].activeSessionDate = getLocalDateKey();
    saveState();
    startRestTimer(REST_DURATION_MS, { deferStage: false });
    renderStaleBanner();
    renderWorkoutTable();
    return loggedSetNum;
  }

  // Unified Interactive Set Console & Digital Push-Up Board
  const setConsole = window.HediSetConsole && (el.stagePane || el.pocketTerminal)
    ? window.HediSetConsole.create({
        containerEl: el.stagePane || el.pocketTerminal,
        getAudioContext: () => audioCtx,
        unlockAudio,
        getSetProgress: getExerciseSetProgress,
        onCompleteSet: completeNextSetFromConsole
      })
    : null;

  function countCheckedSets(workoutId) {
    const workout = WORKOUTS[workoutId];
    if (!workout) return 0;
    let count = 0;
    workout.exercises.forEach((ex) => {
      (state.sets[ex.id] || []).forEach((done) => {
        if (done) count += 1;
      });
    });
    return count;
  }

  function getStaleSession() {
    const todayKey = getLocalDateKey();
    const order = state.activeTab === 'A' ? ['A', 'B'] : ['B', 'A'];
    for (const id of order) {
      const count = countCheckedSets(id);
      const sessDate = state.sessions[id] && state.sessions[id].activeSessionDate;
      if (count >= 1 && sessDate && sessDate < todayKey) {
        return { id, date: sessDate, count };
      }
    }
    return null;
  }

  function isBackupOverdue() {
    if (state.history.length < 3) return false;
    if (!state.lastExportDate) return true;
    return daysBetweenKeys(state.lastExportDate, getLocalDateKey()) >= BACKUP_OVERDUE_DAYS;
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
    if (countCheckedSets(state.activeTab) > 0) {
      stage.play('rest_ready', { caption: 'in session.' });
      return;
    }
    stage.play('idle', { isDoneToday: false, caption: 'ready.' });
  }

  // Drift-Proof Wall-Clock Rest Timer Controls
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

  function triggerTimerVisualFlash() {
    if (flashTimerId !== null) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
    el.restBar.classList.add('is-flash');
    flashTimerId = setTimeout(() => {
      el.restBar.classList.remove('is-flash');
      flashTimerId = null;
    }, 1500);
  }

  function startRestTimer(durationMs = REST_DURATION_MS, opts = {}) {
    unlockAudio();
    clearTimerInterval();
    if (flashTimerId !== null) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
    el.restBar.classList.remove('is-flash');

    state.timer.status = 'running';
    state.timer.remainingMs = durationMs;
    state.timer.endTimestamp = Date.now() + durationMs;
    saveState();
    renderTimer();
    if (!opts.deferStage) {
      stage.play('rest', {
        remainingMs: durationMs,
        totalMs: Math.max(REST_DURATION_MS, durationMs)
      });
    }
    timerTickId = setInterval(reconcileRestTimer, 200);
  }

  function pauseRestTimer() {
    if (state.timer.status !== 'running') return;
    clearTimerInterval();
    const left = Math.max(0, (state.timer.endTimestamp || 0) - Date.now());
    state.timer.status = left > 0 ? 'paused' : 'idle';
    state.timer.remainingMs = left > 0 ? left : REST_DURATION_MS;
    state.timer.endTimestamp = null;
    saveState();
    renderTimer();
    syncBaselineStage();
  }

  function resetRestTimer() {
    clearTimerInterval();
    if (flashTimerId !== null) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
    el.restBar.classList.remove('is-flash');
    state.timer.status = 'idle';
    state.timer.remainingMs = REST_DURATION_MS;
    state.timer.endTimestamp = null;
    saveState();
    renderTimer();
    syncBaselineStage();
  }

  function addFifteenSeconds() {
    if (state.timer.status === 'running' && state.timer.endTimestamp) {
      state.timer.endTimestamp += PLUS_STEP_MS;
      state.timer.remainingMs = Math.max(0, state.timer.endTimestamp - Date.now());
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

  function reconcileRestTimer() {
    if (state.timer.status !== 'running' || !state.timer.endTimestamp) {
      clearTimerInterval();
      return;
    }
    const remaining = state.timer.endTimestamp - Date.now();
    if (remaining <= 0) {
      clearTimerInterval();
      state.timer.status = 'finished';
      state.timer.remainingMs = 0;
      state.timer.endTimestamp = null;
      saveState();
      renderTimer();
      triggerTimerVisualFlash();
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

  // Failsafe Helpers (Confirmations & Undo)
  function clearFinishConfirm() {
    if (finishConfirm) {
      clearTimeout(finishConfirm.timerId);
      finishConfirm = null;
    }
  }

  function clearLastLogUndo() {
    if (lastLogUndo) {
      clearTimeout(lastLogUndo.timerId);
      lastLogUndo = null;
    }
  }

  function clearProteinUndo() {
    if (proteinUndo) {
      clearTimeout(proteinUndo.timerId);
      proteinUndo = null;
    }
  }

  function clearHistoryConfirmReset() {
    if (clearHistoryConfirmId !== null) {
      clearTimeout(clearHistoryConfirmId);
      clearHistoryConfirmId = null;
    }
    el.clearHistoryBtn.textContent = 'Clear History';
    el.clearHistoryBtn.classList.remove('is-confirming');
  }

  // Renderers
  function renderStorageNotice() {
    if (storageWarningMsg) {
      el.storageNotice.textContent = storageWarningMsg;
      el.storageNotice.hidden = false;
    } else {
      el.storageNotice.textContent = '';
      el.storageNotice.hidden = true;
    }
  }

  function renderBackupNudge() {
    const overdue = isBackupOverdue();
    el.menuBackupDot.hidden = !overdue;
    el.backupOverdueNotice.hidden = !overdue;
  }

  function renderStaleBanner() {
    const stale = getStaleSession();
    if (!stale) {
      el.staleBanner.hidden = true;
      return;
    }
    el.staleBannerCopy.textContent = `UNLOGGED WORKOUT ${stale.id} FROM ${stale.date} (${stale.count}/15 SETS)`;
    el.staleLogBtn.textContent = `LOG FOR ${stale.date}`;
    el.staleBanner.hidden = false;
  }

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

    if (proteinUndo) {
      el.proteinResetBtn.textContent = 'UNDO';
      el.proteinResetBtn.setAttribute('data-protein-action', 'undo');
    } else {
      el.proteinResetBtn.textContent = 'Reset';
      el.proteinResetBtn.setAttribute('data-protein-action', 'reset');
    }
  }

  function renderTabs() {
    el.tabA.setAttribute('aria-selected', String(state.activeTab === 'A'));
    el.tabB.setAttribute('aria-selected', String(state.activeTab === 'B'));
    el.tabA.textContent = `${WORKOUTS.A.tabLabel}${state.completedWorkouts.A ? ' [✓]' : ''}`;
    el.tabB.textContent = `${WORKOUTS.B.tabLabel}${state.completedWorkouts.B ? ' [✓]' : ''}`;
  }

  function renderFinishButton() {
    const id = state.activeTab;
    const workout = WORKOUTS[id];
    const checkedCount = countCheckedSets(id);

    if (finishConfirm && finishConfirm.workoutId === id) {
      if (checkedCount === 0) {
        el.finishWorkoutBtn.textContent = '0 SETS CHECKED — TAP AGAIN TO LOG';
      } else {
        el.finishWorkoutBtn.textContent = `${checkedCount}/15 SETS — TAP AGAIN TO LOG PARTIAL`;
      }
      return;
    }

    if (checkedCount === 15) {
      el.finishWorkoutBtn.textContent = `ALL 15 SETS DONE — FINISH WORKOUT ${id}`;
    } else {
      el.finishWorkoutBtn.textContent = `Finish ${workout.title}`;
    }
  }

  function renderSessionConfirmBanner() {
    const id = state.activeTab;
    const loggedDate = state.lastLoggedBanner[id];
    const canUndo = Boolean(lastLogUndo && lastLogUndo.workoutId === id);

    if (loggedDate) {
      el.sessionConfirmText.textContent = `LOGGED FOR ${loggedDate}`;
      el.undoFinishBtn.hidden = !canUndo;
      el.sessionConfirm.hidden = false;
    } else {
      el.sessionConfirmText.textContent = '';
      el.undoFinishBtn.hidden = true;
      el.sessionConfirm.hidden = true;
    }
  }

  function renderWorkoutTable() {
    const workout = WORKOUTS[state.activeTab];
    el.exerciseList.innerHTML = '';

    workout.exercises.forEach((exercise) => {
      const setStates = state.sets[exercise.id] || [false, false, false];
      const cueOpen = expandedCues.has(exercise.id);

      const row = document.createElement('div');
      row.className = 'exercise-row';
      row.dataset.exerciseId = exercise.id;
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

      // Middle Cell: Load Input (protected ghost placeholder)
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
        const trimmed = loadInput.value.trim();
        state.loads[exercise.id] = trimmed;
        loadInput.value = trimmed;
        // Never overwrite prevLoads if user accidentally cleared the input
        const ghost = state.prevLoads[exercise.id];
        loadInput.placeholder = ghost ? `prev: ${ghost}` : 'Load';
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

      const cueRow = document.createElement('div');
      cueRow.className = 'exercise-cue-row';
      cueRow.hidden = !cueOpen;

      const cuePara = document.createElement('p');
      cuePara.className = 'exercise-cue';
      cuePara.textContent = exercise.cue;
      cueRow.appendChild(cuePara);

      if (setConsole) {
        const consoleBtn = document.createElement('button');
        consoleBtn.type = 'button';
        consoleBtn.className = 'open-console-btn';
        consoleBtn.textContent = setConsole.getEntryLabel(exercise.id);
        consoleBtn.addEventListener('click', () => {
          if (!el.menuDrawer.hidden) {
            clearHistoryConfirmReset();
            el.drawerBackdrop.hidden = true;
            el.menuDrawer.hidden = true;
          }
          setConsole.open(exercise.id);
        });
        cueRow.appendChild(consoleBtn);
      }

      nameBtn.addEventListener('click', () => {
        const nextOpen = !expandedCues.has(exercise.id);
        expandedCues.clear();
        Array.from(el.exerciseList.querySelectorAll('.exercise-row')).forEach((otherRow) => {
          const otherBtn = otherRow.querySelector('.exercise-name-btn');
          const otherCue = otherRow.querySelector('.exercise-cue-row');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          if (otherCue) otherCue.hidden = true;
        });

        if (nextOpen) {
          expandedCues.add(exercise.id);
          lastOpenedCueId = exercise.id;
          nameBtn.setAttribute('aria-expanded', 'true');
          cueRow.hidden = false;
          stage.play(exercise.id);
        } else {
          lastOpenedCueId = null;
          syncBaselineStage();
        }
        fitAsciiStage();
      });

      row.appendChild(grid);
      row.appendChild(cueRow);
      el.exerciseList.appendChild(row);
    });

    renderFinishButton();
    renderSessionConfirmBanner();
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

  function fitAsciiStage() {
    if (!el.asciiStageViewport || !el.asciiStagePre) return;
    const availW = el.asciiStageViewport.clientWidth;
    const availH = el.asciiStageViewport.clientHeight;
    const natW = el.asciiStagePre.offsetWidth || 302;
    const natH = el.asciiStagePre.offsetHeight || 151;
    if (availW <= 0 || availH <= 0) return;
    const isDesktop = window.innerWidth >= 900;
    const scale = isDesktop
      ? Math.min((availW * 0.88) / natW, (availH * 0.82) / natH)
      : Math.min(1, (availW - 4) / natW, (availH - 2) / natH);
    el.asciiStagePre.style.transform = `translate(-50%, -50%) scale(${Math.max(0.2, scale).toFixed(3)})`;
  }

  function renderAll() {
    renderStorageNotice();
    renderBackupNudge();
    renderDailyStrip();
    renderTabs();
    renderStaleBanner();
    renderWorkoutTable();
    renderTimer();
    renderWeightLog();
    renderNotificationStatus();
    fitAsciiStage();
  }

  // User Actions
  function toggleExerciseSet(workoutId, exerciseId, setIdx, btn) {
    clearFinishConfirm();
    const nextVal = !state.sets[exerciseId][setIdx];
    state.sets[exerciseId][setIdx] = nextVal;
    btn.setAttribute('aria-pressed', String(nextVal));

    if (nextVal) {
      // Record activeSessionDate whenever a set is marked complete
      state.sessions[workoutId].activeSessionDate = getLocalDateKey();
      startRestTimer(REST_DURATION_MS, { deferStage: true });
      stage.play(exerciseId, {
        reps: 2,
        onComplete: () => syncBaselineStage()
      });
    } else {
      // Unchecking must NEVER reset or stop an already-running rest timer
      if (countCheckedSets(workoutId) === 0) {
        state.sessions[workoutId].activeSessionDate = null;
      }
      if (state.timer.status !== 'running') {
        syncBaselineStage();
      }
    }

    saveState();
    renderFinishButton();
    renderStaleBanner();
  }

  function logWorkoutSession(workoutId, logDateKey, opts = {}) {
    const workout = WORKOUTS[workoutId];
    if (!workout) return;

    clearFinishConfirm();
    clearLastLogUndo();

    // Snapshot pre-log state for 8-second UNDO
    const prevSets = {};
    const prevLoadsSnapshot = {};
    const sessionLoads = {};

    workout.exercises.forEach((ex) => {
      prevSets[ex.id] = [...(state.sets[ex.id] || [false, false, false])];
      prevLoadsSnapshot[ex.id] = state.prevLoads[ex.id] || '';

      const val = (state.loads[ex.id] || '').trim();
      if (val) {
        sessionLoads[ex.id] = val;
        state.prevLoads[ex.id] = val;
      } else if (state.prevLoads[ex.id]) {
        // Never overwrite history with empty string; preserve lastCompletedLoad
        sessionLoads[ex.id] = state.prevLoads[ex.id];
      }
      state.sets[ex.id] = [false, false, false];
    });

    const prevCompleted = state.completedWorkouts[workoutId];
    const prevBanner = state.lastLoggedBanner[workoutId];
    const prevSessionDate = state.sessions[workoutId].activeSessionDate;

    state.sessions[workoutId].activeSessionDate = null;
    state.completedWorkouts[workoutId] = true;
    state.lastLoggedBanner[workoutId] = logDateKey;

    const historyEntry = {
      date: logDateKey,
      workout: workoutId,
      loads: sessionLoads
    };
    state.history.push(historyEntry);

    if (opts.allowUndo !== false) {
      const undoTimerId = setTimeout(() => {
        lastLogUndo = null;
        renderSessionConfirmBanner();
      }, 8000);
      lastLogUndo = {
        workoutId,
        dateKey: logDateKey,
        prevSets,
        prevCompleted,
        prevBanner,
        prevSessionDate,
        prevLoadsSnapshot,
        historyEntry,
        timerId: undoTimerId
      };
    }

    saveState();
    renderBackupNudge();
    renderTabs();
    renderStaleBanner();
    renderWorkoutTable();

    stage.play('finish', {
      dateLabel: logDateKey,
      onComplete: () => syncBaselineStage()
    });
  }

  function handleFinishWorkoutClick() {
    const id = state.activeTab;
    const checkedCount = countCheckedSets(id);

    if (checkedCount === 15) {
      logWorkoutSession(id, getLocalDateKey(), { allowUndo: true });
      return;
    }

    // 2-tap confirmation guardrail for 0 or 1..14 sets (no browser alert/confirm)
    if (finishConfirm && finishConfirm.workoutId === id) {
      logWorkoutSession(id, getLocalDateKey(), { allowUndo: true });
      return;
    }

    clearFinishConfirm();
    const tid = setTimeout(() => {
      finishConfirm = null;
      renderFinishButton();
    }, 4000);
    finishConfirm = { workoutId: id, timerId: tid };
    renderFinishButton();
  }

  function undoLastWorkoutLog() {
    if (!lastLogUndo) return;
    const snap = lastLogUndo;
    clearLastLogUndo();

    const idx = state.history.lastIndexOf(snap.historyEntry);
    if (idx !== -1) {
      state.history.splice(idx, 1);
    }

    Object.keys(snap.prevSets).forEach((exId) => {
      state.sets[exId] = [...snap.prevSets[exId]];
      state.prevLoads[exId] = snap.prevLoadsSnapshot[exId];
    });

    state.completedWorkouts[snap.workoutId] = snap.prevCompleted;
    state.lastLoggedBanner[snap.workoutId] = snap.prevBanner;
    state.sessions[snap.workoutId].activeSessionDate = snap.prevSessionDate;

    saveState();
    renderAll();
    syncBaselineStage();
  }

  function adjustProtein(delta) {
    reconcileMidnightAndWeek();
    clearProteinUndo();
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
    const todayKey = getLocalDateKey();
    state.lastExportDate = todayKey;
    saveState();
    renderBackupNudge();
    const json = JSON.stringify(state, null, 2);
    downloadBlob(json, 'application/json;charset=utf-8', `hedi-backup-${todayKey}.json`);
    setBackupStatus(`EXPORTED: hedi-backup-${todayKey}.json`);
  }

  function isValidBackupObject(parsed) {
    return Boolean(
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      Array.isArray(parsed.history) &&
      parsed.sessions &&
      typeof parsed.sessions === 'object' &&
      !Array.isArray(parsed.sessions) &&
      parsed.daily &&
      typeof parsed.daily === 'object' &&
      !Array.isArray(parsed.daily)
    );
  }

  function importDataJson(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!isValidBackupObject(parsed)) {
        throw new Error('Missing expected keys');
      }
      const hydrated = hydrateState(parsed);
      const serialized = JSON.stringify(hydrated);
      if (!safeStorageSet(STORAGE_KEY, serialized)) {
        return;
      }
      state = hydrated;
      clearFinishConfirm();
      clearLastLogUndo();
      clearProteinUndo();
      renderAll();
      syncBaselineStage();
      setBackupStatus('BACKUP RESTORED.');
    } catch (_) {
      setBackupStatus('INVALID BACKUP FILE — NOTHING CHANGED');
    }
  }

  function handleClearHistoryClick() {
    if (clearHistoryConfirmId === null) {
      el.clearHistoryBtn.textContent = 'CONFIRM WIPE? (TAP AGAIN)';
      el.clearHistoryBtn.classList.add('is-confirming');
      clearHistoryConfirmId = setTimeout(() => {
        clearHistoryConfirmReset();
      }, 4000);
      return;
    }

    clearHistoryConfirmReset();
    clearFinishConfirm();
    clearLastLogUndo();
    clearProteinUndo();
    safeStorageRemove(STORAGE_KEY);
    safeStorageRemove(LEGACY_STORAGE_KEY);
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
        const prevCount = state.daily.proteinGrams || 0;
        clearProteinUndo();
        state.daily.proteinGrams = 0;
        state.daily.nutrition = false;
        if (prevCount > 0) {
          const tid = setTimeout(() => {
            proteinUndo = null;
            renderDailyStrip();
          }, 5000);
          proteinUndo = { lastProteinCount: prevCount, timerId: tid };
        }
        saveState();
        renderDailyStrip();
        stage.play('protein', { grams: 0 });
        return;
      }
      if (action === 'undo' && proteinUndo) {
        const restored = proteinUndo.lastProteinCount;
        clearProteinUndo();
        state.daily.proteinGrams = restored;
        state.daily.nutrition = restored >= PROTEIN_COMPLETE_MIN;
        saveState();
        renderDailyStrip();
        stage.play('protein', { grams: restored });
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
      clearFinishConfirm();
      state.activeTab = target;
      saveState();
      renderTabs();
      renderStaleBanner();
      renderWorkoutTable();
      stage.play('tab_switch', {
        workoutId: target,
        onComplete: () => syncBaselineStage()
      });
    });
  });

  // Stale Session Banner Actions
  el.staleLogBtn.addEventListener('click', () => {
    const stale = getStaleSession();
    if (!stale) return;
    logWorkoutSession(stale.id, stale.date, { allowUndo: true });
  });

  el.staleResumeBtn.addEventListener('click', () => {
    const stale = getStaleSession();
    if (!stale) return;
    state.sessions[stale.id].activeSessionDate = getLocalDateKey();
    state.activeTab = stale.id;
    saveState();
    renderAll();
    syncBaselineStage();
  });

  el.staleDiscardBtn.addEventListener('click', () => {
    const stale = getStaleSession();
    if (!stale) return;
    WORKOUTS[stale.id].exercises.forEach((ex) => {
      state.sets[ex.id] = [false, false, false];
    });
    state.sessions[stale.id].activeSessionDate = null;
    saveState();
    renderAll();
    syncBaselineStage();
  });

  el.finishWorkoutBtn.addEventListener('click', handleFinishWorkoutClick);
  el.undoFinishBtn.addEventListener('click', undoLastWorkoutLog);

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
    clearHistoryConfirmReset();
    renderDailyStrip();
    setBackupStatus('');
    renderBackupNudge();
    renderWeightLog();
    renderNotificationStatus();
    el.drawerBackdrop.hidden = false;
    el.menuDrawer.hidden = false;
    el.closeMenuBtn.focus();
  }

  function closeMenu() {
    clearHistoryConfirmReset();
    el.drawerBackdrop.hidden = true;
    el.menuDrawer.hidden = true;
    el.openMenuBtn.focus();
  }

  el.openMenuBtn.addEventListener('click', openMenu);
  el.closeMenuBtn.addEventListener('click', closeMenu);
  el.drawerBackdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (e.defaultPrevented || (setConsole && setConsole.isOpen())) return;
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
      setBackupStatus('INVALID BACKUP FILE — NOTHING CHANGED');
    }
  });

  el.clearHistoryBtn.addEventListener('click', handleClearHistoryClick);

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

  function handleForegroundResume() {
    if (reconcileMidnightAndWeek()) saveState();
    if (state.timer.status === 'running') {
      reconcileRestTimer();
      if (state.timer.status === 'running' && timerTickId === null) {
        timerTickId = setInterval(reconcileRestTimer, 200);
      }
    }
    renderAll();
    stage.setPaused(false);
    syncBaselineStage();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      handleForegroundResume();
    } else {
      stage.setPaused(true);
    }
  });

  window.addEventListener('focus', () => {
    handleForegroundResume();
  });

  document.addEventListener('click', (e) => {
    if (proteinStripOpen && el.dailySection && !el.dailySection.contains(e.target)) {
      proteinStripOpen = false;
      renderDailyStrip();
    }
  });

  window.addEventListener('resize', fitAsciiStage);
  if (typeof ResizeObserver !== 'undefined' && el.asciiStageViewport) {
    const ro = new ResizeObserver(() => fitAsciiStage());
    ro.observe(el.asciiStageViewport);
  }

  // Initialize
  renderAll();
  fitAsciiStage();
  if (state.timer.status === 'running') {
    reconcileRestTimer();
    if (state.timer.status === 'running') {
      timerTickId = setInterval(reconcileRestTimer, 200);
    }
  }
  syncBaselineStage();

  // Register Service Worker with relative path
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
