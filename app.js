(() => {
  'use strict';

  const STORAGE_KEY = 'hedi_ledger_state_v1';
  const REST_DURATION_MS = 90 * 1000;
  const PLUS_STEP_MS = 15 * 1000;
  const BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

  const WORKOUTS = {
    A: {
      id: 'A',
      title: 'Workout A',
      subtitle: 'Shoulders, Upper Back & Lower Abs',
      scheduleNote: 'Primary Monday, backup Tuesday',
      primaryDay: 'Monday',
      backupDay: 'Tuesday',
      icsByDay: 'MO',
      exercises: [
        {
          id: 'a1',
          name: 'Feet-Elevated or Weighted Pushups',
          prescription: '3 × 8–12',
          cue: 'Chest to floor, slow 2–3s descent',
          sets: 3
        },
        {
          id: 'a2',
          name: 'Dumbbell Bent-Over Rows',
          prescription: '3 × 10–12',
          cue: 'Pull elbows to hips, flat back',
          sets: 3
        },
        {
          id: 'a3',
          name: 'Dumbbell Lateral Raises',
          prescription: '3 × 12–15',
          cue: 'Lead with elbows, no swinging',
          sets: 3
        },
        {
          id: 'a4',
          name: 'Goblet Squats',
          prescription: '3 × 10–12',
          cue: 'Chest upright, break parallel',
          sets: 3
        },
        {
          id: 'a5',
          name: 'Pelvis-Curl Lying Leg Raises',
          prescription: '3 × 10–15',
          cue: 'Curl tailbone off the floor at the top',
          sets: 3
        }
      ]
    },
    B: {
      id: 'B',
      title: 'Workout B',
      subtitle: 'Posture, Arms & Weighted Abs',
      scheduleNote: 'Primary Friday, backup Saturday',
      primaryDay: 'Friday',
      backupDay: 'Saturday',
      icsByDay: 'FR',
      exercises: [
        {
          id: 'b1',
          name: 'Dumbbell Overhead Press',
          prescription: '3 × 8–10',
          cue: 'Full lockout overhead, ribs down',
          sets: 3
        },
        {
          id: 'b2',
          name: 'Single-Arm Dumbbell Row',
          prescription: '3 × 10–12 / side',
          cue: 'Pause at top, full stretch down',
          sets: 3
        },
        {
          id: 'b3',
          name: 'Rear Delt Flyes (Light DBs)',
          prescription: '3 × 15',
          cue: 'Fixes forward shoulder roll',
          sets: 3
        },
        {
          id: 'b4',
          name: 'Dumbbell Romanian Deadlift (RDL)',
          prescription: '3 × 10–12',
          cue: 'Hinge hips back, soft knees',
          sets: 3
        },
        {
          id: 'b5',
          name: 'Weighted Crunches',
          prescription: '3 × 10–15',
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

  function formatTodayStamp(date = new Date()) {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });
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
      mealDrawerOpen: false,
      daily: {
        posture: false,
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
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
        endTime: null,
        remainingMs: REST_DURATION_MS
      }
    };

    if (parsed && typeof parsed === 'object') {
      base.mealDrawerOpen = Boolean(parsed.mealDrawerOpen);

      // Progressive overload loads persist across sessions and weeks
      if (parsed.loads && typeof parsed.loads === 'object') {
        for (const key of Object.keys(base.loads)) {
          if (typeof parsed.loads[key] === 'string') {
            base.loads[key] = parsed.loads[key];
          }
        }
      }

      // Daily habits reset cleanly at midnight when dateKey changes
      if (parsed.dateKey === todayKey && parsed.daily) {
        base.daily.posture = Boolean(parsed.daily.posture);
        base.daily.nutrition = Boolean(parsed.daily.nutrition);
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
  let habitsManualExpand = false;
  let timerTickId = null;
  let spinnerIntervalId = null;
  let spinnerFrameIdx = 0;
  let readyFlashTimeoutId = null;
  let readyFlashActive = false;
  let habitsMeterTimers = [];
  let stampTimerIds = [];
  const setMorphTimers = new WeakMap();
  let audioCtx = null;

  function saveState() {
    const todayKey = getLocalDateKey();
    if (state.dateKey !== todayKey) {
      state.dateKey = todayKey;
      state.daily = { posture: false, nutrition: false };
      habitsManualExpand = false;
    }
    const currentWeekKey = getWeekKey();
    if (state.weekKey !== currentWeekKey) {
      state.weekKey = currentWeekKey;
      state.completedWorkouts = { A: false, B: false };
      state.completedDates = { A: null, B: null };
      state.sets = createEmptySets();
      // state.loads intentionally preserved across weeks
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota errors in restricted private modes
    }
  }

  // DOM Elements
  const el = {
    todayStamp: document.getElementById('todayStamp'),
    weekLabel: document.getElementById('weekLabel'),
    weekPillA: document.getElementById('weekPillA'),
    weekPillB: document.getElementById('weekPillB'),
    habitsSummaryBtn: document.getElementById('habitsSummaryBtn'),
    habitsMeter: document.getElementById('habitsMeter'),
    habitsSummaryAction: document.getElementById('habitsSummaryAction'),
    habitsExpanded: document.getElementById('habitsExpanded'),
    postureToggle: document.getElementById('postureToggle'),
    nutritionToggle: document.getElementById('nutritionToggle'),
    mealRefBtn: document.getElementById('mealRefBtn'),
    quickMealDrawer: document.getElementById('quickMealDrawer'),
    tabA: document.getElementById('tabA'),
    tabB: document.getElementById('tabB'),
    nextBadgeA: document.getElementById('nextBadgeA'),
    nextBadgeB: document.getElementById('nextBadgeB'),
    workoutProgress: document.getElementById('workoutProgress'),
    workoutProgressFill: document.getElementById('workoutProgressFill'),
    workoutTitle: document.getElementById('workoutTitle'),
    workoutStatusBadge: document.getElementById('workoutStatusBadge'),
    workoutSubtitle: document.getElementById('workoutSubtitle'),
    workoutScheduleNote: document.getElementById('workoutScheduleNote'),
    exerciseList: document.getElementById('exerciseList'),
    asciiStamp: document.getElementById('asciiStamp'),
    finishWorkoutBtn: document.getElementById('finishWorkoutBtn'),
    sessionConfirm: document.getElementById('sessionConfirm'),
    restBar: document.getElementById('restBar'),
    restLabel: document.getElementById('restLabel'),
    restTime: document.getElementById('restTime'),
    restSpinner: document.getElementById('restSpinner'),
    timerStartPauseBtn: document.getElementById('timerStartPauseBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
    timerPlus15Btn: document.getElementById('timerPlus15Btn'),
    openRemindersBtn: document.getElementById('openRemindersBtn'),
    closeRemindersBtn: document.getElementById('closeRemindersBtn'),
    drawerBackdrop: document.getElementById('drawerBackdrop'),
    remindersDrawer: document.getElementById('remindersDrawer'),
    enableNotifBtn: document.getElementById('enableNotifBtn'),
    notifStatusText: document.getElementById('notifStatusText'),
    downloadIcsBtn: document.getElementById('downloadIcsBtn')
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
      icon: './icon.svg',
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

  // ASCII Animation Helpers
  function startSpinner() {
    stopSpinner();
    if (prefersReducedMotion()) return;
    spinnerFrameIdx = 0;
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
  }

  function clearReadyFlash() {
    if (readyFlashTimeoutId !== null) {
      clearTimeout(readyFlashTimeoutId);
      readyFlashTimeoutId = null;
    }
    readyFlashActive = false;
    el.restTime.classList.remove('is-ready-flash');
  }

  function clearHabitsMeterAnim() {
    habitsMeterTimers.forEach(clearTimeout);
    habitsMeterTimers = [];
  }

  function animateHabitsMeter() {
    clearHabitsMeterAnim();
    if (prefersReducedMotion()) {
      el.habitsMeter.textContent = '[==]';
      return;
    }
    el.habitsMeter.textContent = '[  ]';
    habitsMeterTimers.push(
      setTimeout(() => { el.habitsMeter.textContent = '[= ]'; }, 70),
      setTimeout(() => { el.habitsMeter.textContent = '[==]'; }, 140),
      setTimeout(() => {
        el.habitsMeter.textContent = '[==]';
        habitsMeterTimers = [];
      }, 200)
    );
  }

  function clearStampTimers() {
    stampTimerIds.forEach(clearTimeout);
    stampTimerIds = [];
    el.asciiStamp.hidden = true;
    el.asciiStamp.textContent = '';
  }

  function playCompletionStamp(dateKey, workout) {
    clearStampTimers();
    const shortDate = formatShortDateFromKey(dateKey);

    if (prefersReducedMotion()) {
      renderSessionConfirm(workout);
      return;
    }

    const inner = ` [ SESSION LOGGED // ${shortDate.toUpperCase()} ] `;
    const rule = '─'.repeat(inner.length);
    const line1 = `┌${rule}┐`;
    const line2 = `│${inner}│`;
    const line3 = `└${rule}┘`;
    const totalCols = line1.length;

    el.sessionConfirm.hidden = true;
    el.asciiStamp.hidden = false;
    el.asciiStamp.textContent = '';

    const steps = 10;
    const stepMs = 40; // 10 * 40ms = 400ms left-to-right reveal
    for (let step = 1; step <= steps; step += 1) {
      const cols = Math.ceil((step / steps) * totalCols);
      const tid = setTimeout(() => {
        el.asciiStamp.textContent = [
          line1.slice(0, cols),
          line2.slice(0, cols),
          line3.slice(0, cols)
        ].join('\n');
      }, (step - 1) * stepMs);
      stampTimerIds.push(tid);
    }

    const settleTid = setTimeout(() => {
      clearStampTimers();
      renderSessionConfirm(WORKOUTS[state.activeView]);
    }, 2000);
    stampTimerIds.push(settleTid);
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

  function startRestTimer(durationMs = REST_DURATION_MS) {
    ensureAudioReady();
    clearTimerInterval();
    clearReadyFlash();
    state.timer.status = 'running';
    state.timer.remainingMs = durationMs;
    state.timer.endTime = Date.now() + durationMs;
    saveState();
    startSpinner();
    renderTimer();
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
  }

  function addFifteenSeconds() {
    if (state.timer.status === 'running' && state.timer.endTime) {
      state.timer.endTime += PLUS_STEP_MS;
      state.timer.remainingMs = Math.max(0, state.timer.endTime - Date.now());
      saveState();
      renderTimer();
    } else if (state.timer.status === 'paused') {
      state.timer.remainingMs += PLUS_STEP_MS;
      saveState();
      renderTimer();
    } else if (state.timer.status === 'finished') {
      startRestTimer(PLUS_STEP_MS);
    } else {
      state.timer.remainingMs = (state.timer.remainingMs || REST_DURATION_MS) + PLUS_STEP_MS;
      saveState();
      renderTimer();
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

      playCompletionChime();
      return;
    }
    state.timer.remainingMs = remaining;
    el.restTime.textContent = formatMs(remaining);
  }

  function renderTimer() {
    const { status, remainingMs } = state.timer;
    el.restBar.classList.toggle('is-running', status === 'running');
    el.restBar.classList.toggle('is-finished', status === 'finished');
    el.restTime.classList.toggle('is-ready-flash', status === 'finished' && readyFlashActive);

    if (status === 'running') {
      el.restLabel.textContent = 'Resting';
      el.restTime.textContent = formatMs(remainingMs);
      el.timerStartPauseBtn.textContent = 'Pause';
    } else if (status === 'paused') {
      el.restLabel.textContent = 'Rest paused';
      el.restTime.textContent = formatMs(remainingMs);
      el.timerStartPauseBtn.textContent = 'Resume';
    } else if (status === 'finished') {
      el.restLabel.textContent = 'Rest complete';
      el.restTime.textContent = readyFlashActive ? '[ READY ]' : '00:00';
      el.timerStartPauseBtn.textContent = 'Start 90s rest';
    } else {
      el.restLabel.textContent = 'Rest timer';
      el.restTime.textContent = formatMs(remainingMs || REST_DURATION_MS);
      el.timerStartPauseBtn.textContent = 'Start 90s rest';
    }
  }

  // Renderers
  function renderHeaderAndHabits() {
    el.todayStamp.textContent = formatTodayStamp();
    el.weekLabel.textContent = formatWeekLabel();

    el.weekPillA.classList.toggle('is-done', state.completedWorkouts.A);
    el.weekPillA.setAttribute('aria-pressed', String(state.completedWorkouts.A));

    el.weekPillB.classList.toggle('is-done', state.completedWorkouts.B);
    el.weekPillB.setAttribute('aria-pressed', String(state.completedWorkouts.B));

    el.postureToggle.setAttribute('aria-checked', String(state.daily.posture));
    el.nutritionToggle.setAttribute('aria-checked', String(state.daily.nutrition));

    el.mealRefBtn.setAttribute('aria-expanded', String(state.mealDrawerOpen));
    el.quickMealDrawer.hidden = !state.mealDrawerOpen;

    const bothDone = state.daily.posture && state.daily.nutrition;
    if (bothDone) {
      el.habitsSummaryBtn.hidden = false;
      el.habitsSummaryBtn.setAttribute('aria-expanded', String(habitsManualExpand));
      el.habitsSummaryAction.textContent = habitsManualExpand ? 'Collapse' : 'Expand';
      el.habitsExpanded.hidden = !habitsManualExpand;
      if (habitsMeterTimers.length === 0) {
        el.habitsMeter.textContent = '[==]';
      }
    } else {
      clearHabitsMeterAnim();
      el.habitsSummaryBtn.hidden = true;
      el.habitsExpanded.hidden = false;
    }
  }

  function renderTabs() {
    const scheduled = getScheduledWorkout();
    el.nextBadgeA.hidden = scheduled !== 'A';
    el.nextBadgeB.hidden = scheduled !== 'B';

    el.tabA.setAttribute('aria-selected', String(state.activeView === 'A'));
    el.tabB.setAttribute('aria-selected', String(state.activeView === 'B'));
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

  function renderWorkoutHeaderBadge(workout) {
    const scheduled = getScheduledWorkout();
    const isLogged = state.completedWorkouts[workout.id];

    el.workoutStatusBadge.classList.remove('is-logged', 'is-standby');
    if (isLogged) {
      el.workoutStatusBadge.textContent = 'Logged this week';
      el.workoutStatusBadge.classList.add('is-logged');
    } else if (scheduled === workout.id) {
      el.workoutStatusBadge.textContent = 'Up next';
    } else {
      el.workoutStatusBadge.textContent = workout.primaryDay;
      el.workoutStatusBadge.classList.add('is-standby');
    }
  }

  function renderSessionConfirm(workout) {
    const isLogged = state.completedWorkouts[workout.id];
    const loggedDateKey = state.completedDates[workout.id];
    if (isLogged && loggedDateKey && el.asciiStamp.hidden) {
      el.sessionConfirm.textContent = `Logged for ${formatShortDateFromKey(loggedDateKey)}`;
      el.sessionConfirm.hidden = false;
    } else {
      el.sessionConfirm.textContent = '';
      el.sessionConfirm.hidden = true;
    }
  }

  function renderWorkoutPanel() {
    const workout = WORKOUTS[state.activeView];

    el.workoutTitle.textContent = workout.title;
    el.workoutSubtitle.textContent = workout.subtitle;
    el.workoutScheduleNote.textContent = workout.scheduleNote;
    renderWorkoutHeaderBadge(workout);

    el.exerciseList.innerHTML = '';

    workout.exercises.forEach((exercise, idx) => {
      const setStates = state.sets[exercise.id] || [false, false, false];
      const allDone = setStates.every(Boolean);

      const li = document.createElement('li');
      li.className = `exercise-row${allDone ? ' all-sets-done' : ''}`;

      const top = document.createElement('div');
      top.className = 'exercise-top';

      const indexSpan = document.createElement('span');
      indexSpan.className = 'exercise-index';
      indexSpan.textContent = pad2(idx + 1);

      const infoDiv = document.createElement('div');
      infoDiv.className = 'exercise-info';

      const nameHeading = document.createElement('h3');
      nameHeading.className = 'exercise-name';
      nameHeading.textContent = exercise.name;

      const cuePara = document.createElement('p');
      cuePara.className = 'exercise-cue';
      cuePara.textContent = exercise.cue;

      infoDiv.appendChild(nameHeading);
      infoDiv.appendChild(cuePara);
      top.appendChild(indexSpan);
      top.appendChild(infoDiv);

      const bottom = document.createElement('div');
      bottom.className = 'exercise-bottom';

      const metaLeft = document.createElement('div');
      metaLeft.className = 'exercise-meta-left';

      const prescSpan = document.createElement('span');
      prescSpan.className = 'exercise-prescription';
      prescSpan.textContent = exercise.prescription;

      const loadInput = document.createElement('input');
      loadInput.type = 'text';
      loadInput.className = 'load-input';
      loadInput.placeholder = 'Load';
      loadInput.maxLength = 12;
      loadInput.autocomplete = 'off';
      loadInput.spellcheck = false;
      loadInput.setAttribute('aria-label', `${exercise.name} load`);
      loadInput.value = state.loads[exercise.id] || '';

      loadInput.addEventListener('input', () => {
        state.loads[exercise.id] = loadInput.value;
        saveState();
      });
      loadInput.addEventListener('blur', () => {
        state.loads[exercise.id] = loadInput.value.trim();
        loadInput.value = state.loads[exercise.id];
        saveState();
      });

      metaLeft.appendChild(prescSpan);
      metaLeft.appendChild(loadInput);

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

      bottom.appendChild(metaLeft);
      bottom.appendChild(setGroup);

      li.appendChild(top);
      li.appendChild(bottom);
      el.exerciseList.appendChild(li);
    });

    el.finishWorkoutBtn.textContent = `Finish ${workout.title}`;
    renderSessionConfirm(workout);
    renderProgressBar();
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
      el.notifStatusText.textContent = 'Blocked in browser settings. Enable notifications in site permissions.';
      el.enableNotifBtn.textContent = 'Notifications blocked';
    } else {
      el.notifStatusText.textContent = 'Permission not requested yet.';
      el.enableNotifBtn.textContent = 'Enable notifications';
    }
  }

  function renderAll() {
    renderHeaderAndHabits();
    renderTabs();
    renderWorkoutPanel();
    renderTimer();
    renderNotificationStatus();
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

    // Auto-start (or reset & start) 90s rest timer and run 240ms ASCII morph when checking complete
    if (nextVal) {
      startRestTimer(REST_DURATION_MS);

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
    renderHeaderAndHabits();
    renderWorkoutPanel();
    playCompletionStamp(loggedKey, workout);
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

  function downloadIcsFile() {
    const icsData = generateIcsContent();
    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hedi-workout-alerts.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Event Listeners
  el.habitsSummaryBtn.addEventListener('click', () => {
    habitsManualExpand = !habitsManualExpand;
    renderHeaderAndHabits();
  });

  el.postureToggle.addEventListener('click', () => {
    const wasBothDone = state.daily.posture && state.daily.nutrition;
    state.daily.posture = !state.daily.posture;
    const nowBothDone = state.daily.posture && state.daily.nutrition;
    if (!wasBothDone && nowBothDone) {
      habitsManualExpand = false;
      animateHabitsMeter();
    }
    saveState();
    renderHeaderAndHabits();
  });

  el.nutritionToggle.addEventListener('click', () => {
    const wasBothDone = state.daily.posture && state.daily.nutrition;
    state.daily.nutrition = !state.daily.nutrition;
    const nowBothDone = state.daily.posture && state.daily.nutrition;
    if (!wasBothDone && nowBothDone) {
      habitsManualExpand = false;
      animateHabitsMeter();
    }
    saveState();
    renderHeaderAndHabits();
  });

  el.mealRefBtn.addEventListener('click', () => {
    state.mealDrawerOpen = !state.mealDrawerOpen;
    saveState();
    renderHeaderAndHabits();
  });

  el.weekPillA.addEventListener('click', () => {
    clearStampTimers();
    const next = !state.completedWorkouts.A;
    state.completedWorkouts.A = next;
    state.completedDates.A = next ? (state.completedDates.A || getLocalDateKey()) : null;
    saveState();
    renderAll();
  });

  el.weekPillB.addEventListener('click', () => {
    clearStampTimers();
    const next = !state.completedWorkouts.B;
    state.completedWorkouts.B = next;
    state.completedDates.B = next ? (state.completedDates.B || getLocalDateKey()) : null;
    saveState();
    renderAll();
  });

  [el.tabA, el.tabB].forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const targetView = tabBtn.getAttribute('data-view');
      if (!targetView || state.activeView === targetView) return;
      clearStampTimers();
      state.activeView = targetView;
      renderTabs();
      renderWorkoutPanel();
    });
  });

  el.finishWorkoutBtn.addEventListener('click', finishActiveWorkout);

  el.timerStartPauseBtn.addEventListener('click', () => {
    if (state.timer.status === 'running') {
      pauseRestTimer();
    } else if (state.timer.status === 'paused') {
      startRestTimer(state.timer.remainingMs);
    } else {
      startRestTimer(state.timer.remainingMs || REST_DURATION_MS);
    }
  });

  el.timerResetBtn.addEventListener('click', () => {
    resetRestTimer();
  });

  el.timerPlus15Btn.addEventListener('click', () => {
    addFifteenSeconds();
  });

  function openDrawer() {
    renderNotificationStatus();
    el.drawerBackdrop.hidden = false;
    el.remindersDrawer.hidden = false;
    el.closeRemindersBtn.focus();
  }

  function closeDrawer() {
    el.drawerBackdrop.hidden = true;
    el.remindersDrawer.hidden = true;
    el.openRemindersBtn.focus();
  }

  el.openRemindersBtn.addEventListener('click', openDrawer);
  el.closeRemindersBtn.addEventListener('click', closeDrawer);
  el.drawerBackdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.remindersDrawer.hidden) {
      closeDrawer();
    }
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

  // Reconcile timer & midnight rollover whenever user returns to the app
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const todayKey = getLocalDateKey();
      if (state.dateKey !== todayKey) {
        state.dateKey = todayKey;
        state.daily = { posture: false, nutrition: false };
        habitsManualExpand = false;
        saveState();
      }
      if (state.timer.status === 'running') {
        tickRestTimer();
      }
      renderAll();
    }
  });

  // Also respond live if OS reduced-motion setting flips mid-session
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = () => {
      if (mq.matches) {
        stopSpinner();
        clearReadyFlash();
        clearStampTimers();
        clearHabitsMeterAnim();
        renderAll();
      } else if (state.timer.status === 'running') {
        startSpinner();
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

  // Register Service Worker using relative path for GitHub Pages subpath compatibility
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
