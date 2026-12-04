(() => {
  'use strict';

  const STORAGE_KEY = 'hedi_ledger_state_v1';
  const REST_DURATION_MS = 90 * 1000;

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

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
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

  function computeRecommendedWorkout(completedSessions, date = new Date()) {
    const day = date.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
    // Sun (0), Mon (1), Tue (2) -> Workout A window; Wed (3) - Sat (6) -> Workout B window
    const calendarNext = (day === 0 || day === 1 || day === 2) ? 'A' : 'B';

    if (calendarNext === 'A' && completedSessions.A && !completedSessions.B) {
      return 'B';
    }
    if (calendarNext === 'B' && completedSessions.B && !completedSessions.A) {
      return 'A';
    }
    return calendarNext;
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
      activeView: null,
      mealDrawerOpen: false,
      daily: {
        posture: false,
        nutrition: false
      },
      completedWorkouts: {
        A: false,
        B: false
      },
      sets: createEmptySets(),
      timer: {
        status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
        endTime: null,
        remainingMs: REST_DURATION_MS
      }
    };

    if (parsed && typeof parsed === 'object') {
      // Preserve active view & meal drawer toggle
      if (['A', 'B', 'habits'].includes(parsed.activeView)) {
        base.activeView = parsed.activeView;
      }
      base.mealDrawerOpen = Boolean(parsed.mealDrawerOpen);

      // Daily habits reset cleanly at midnight when dateKey changes
      if (parsed.dateKey === todayKey && parsed.daily) {
        base.daily.posture = Boolean(parsed.daily.posture);
        base.daily.nutrition = Boolean(parsed.daily.nutrition);
      }

      // Weekly sessions and sets persist across the active Monday-Sunday week
      if (parsed.weekKey === currentWeekKey) {
        if (parsed.completedWorkouts) {
          base.completedWorkouts.A = Boolean(parsed.completedWorkouts.A);
          base.completedWorkouts.B = Boolean(parsed.completedWorkouts.B);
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
          base.timer.remainingMs = Math.max(1000, Math.min(REST_DURATION_MS, parsed.timer.remainingMs));
        }
      }
    }

    if (!base.activeView) {
      base.activeView = computeRecommendedWorkout(base.completedWorkouts);
    }

    return base;
  }

  let state = loadState();
  let timerTickId = null;
  let audioCtx = null;

  function saveState() {
    // Reconcile date rollover before saving
    const todayKey = getLocalDateKey();
    if (state.dateKey !== todayKey) {
      state.dateKey = todayKey;
      state.daily = { posture: false, nutrition: false };
    }
    const currentWeekKey = getWeekKey();
    if (state.weekKey !== currentWeekKey) {
      state.weekKey = currentWeekKey;
      state.completedWorkouts = { A: false, B: false };
      state.sets = createEmptySets();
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
    postureToggle: document.getElementById('postureToggle'),
    nutritionToggle: document.getElementById('nutritionToggle'),
    mealRefBtn: document.getElementById('mealRefBtn'),
    quickMealDrawer: document.getElementById('quickMealDrawer'),
    tabA: document.getElementById('tabA'),
    tabB: document.getElementById('tabB'),
    tabHabits: document.getElementById('tabHabits'),
    nextBadgeA: document.getElementById('nextBadgeA'),
    nextBadgeB: document.getElementById('nextBadgeB'),
    workoutView: document.getElementById('workoutView'),
    habitsView: document.getElementById('habitsView'),
    workoutTitle: document.getElementById('workoutTitle'),
    workoutStatusBadge: document.getElementById('workoutStatusBadge'),
    workoutSubtitle: document.getElementById('workoutSubtitle'),
    workoutScheduleNote: document.getElementById('workoutScheduleNote'),
    exerciseList: document.getElementById('exerciseList'),
    logSessionBtn: document.getElementById('logSessionBtn'),
    resetSetsBtn: document.getElementById('resetSetsBtn'),
    consistencySummary: document.getElementById('consistencySummary'),
    restBar: document.getElementById('restBar'),
    restLabel: document.getElementById('restLabel'),
    restTime: document.getElementById('restTime'),
    timerStartPauseBtn: document.getElementById('timerStartPauseBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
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
        const notes = [587.33, 880.0]; // D5 -> A5 crisp fifth interval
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
    } catch (_) {
      // Ignore audio errors if blocked
    }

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
    state.timer.status = 'running';
    state.timer.remainingMs = durationMs;
    state.timer.endTime = Date.now() + durationMs;
    saveState();
    renderTimer();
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
  }

  function resetRestTimer() {
    clearTimerInterval();
    state.timer.status = 'idle';
    state.timer.remainingMs = REST_DURATION_MS;
    state.timer.endTime = null;
    saveState();
    renderTimer();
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
      el.restTime.textContent = '00:00';
      el.timerStartPauseBtn.textContent = 'Start 90s rest';
    } else {
      el.restLabel.textContent = 'Rest timer';
      el.restTime.textContent = formatMs(REST_DURATION_MS);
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

    const loggedCount = Number(state.completedWorkouts.A) + Number(state.completedWorkouts.B);
    el.consistencySummary.textContent = `${loggedCount} of 2 logged`;

    el.postureToggle.setAttribute('aria-checked', String(state.daily.posture));
    el.nutritionToggle.setAttribute('aria-checked', String(state.daily.nutrition));

    el.mealRefBtn.setAttribute('aria-expanded', String(state.mealDrawerOpen));
    el.quickMealDrawer.hidden = !state.mealDrawerOpen;
  }

  function renderTabs() {
    const recommended = computeRecommendedWorkout(state.completedWorkouts);
    el.nextBadgeA.hidden = recommended !== 'A';
    el.nextBadgeB.hidden = recommended !== 'B';

    const views = [
      { btn: el.tabA, key: 'A' },
      { btn: el.tabB, key: 'B' },
      { btn: el.tabHabits, key: 'habits' }
    ];

    for (const item of views) {
      item.btn.setAttribute('aria-selected', String(state.activeView === item.key));
    }

    const showingHabits = state.activeView === 'habits';
    el.workoutView.hidden = showingHabits;
    el.habitsView.hidden = !showingHabits;
  }

  function renderWorkoutPanel() {
    if (state.activeView === 'habits') return;

    const workout = WORKOUTS[state.activeView];
    const recommended = computeRecommendedWorkout(state.completedWorkouts);
    const isLogged = state.completedWorkouts[workout.id];

    el.workoutTitle.textContent = workout.title;
    el.workoutSubtitle.textContent = workout.subtitle;
    el.workoutScheduleNote.textContent = workout.scheduleNote;

    el.workoutStatusBadge.classList.remove('is-logged', 'is-standby');
    if (isLogged) {
      el.workoutStatusBadge.textContent = 'Logged this week';
      el.workoutStatusBadge.classList.add('is-logged');
    } else if (recommended === workout.id) {
      el.workoutStatusBadge.textContent = 'Up next';
    } else {
      el.workoutStatusBadge.textContent = `${workout.primaryDay}`;
      el.workoutStatusBadge.classList.add('is-standby');
    }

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

      const prescSpan = document.createElement('span');
      prescSpan.className = 'exercise-prescription';
      prescSpan.textContent = exercise.prescription;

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
        btn.addEventListener('click', () => toggleExerciseSet(workout.id, exercise.id, setIdx));
        setGroup.appendChild(btn);
      });

      bottom.appendChild(prescSpan);
      bottom.appendChild(setGroup);

      li.appendChild(top);
      li.appendChild(bottom);
      el.exerciseList.appendChild(li);
    });

    if (isLogged) {
      el.logSessionBtn.textContent = `${workout.title} logged (undo)`;
      el.logSessionBtn.classList.add('is-logged-state');
    } else {
      el.logSessionBtn.textContent = `Log ${workout.title} session`;
      el.logSessionBtn.classList.remove('is-logged-state');
    }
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
  function toggleExerciseSet(workoutId, exerciseId, setIdx) {
    const current = state.sets[exerciseId][setIdx];
    const nextVal = !current;
    state.sets[exerciseId][setIdx] = nextVal;

    // Auto-start 90s rest timer right when checking a set complete
    if (nextVal) {
      startRestTimer(REST_DURATION_MS);
    }

    // Check if every set in this workout is now complete -> auto-mark session logged
    const allWorkoutDone = WORKOUTS[workoutId].exercises.every((ex) =>
      state.sets[ex.id].every(Boolean)
    );
    if (allWorkoutDone) {
      state.completedWorkouts[workoutId] = true;
    }

    saveState();
    renderHeaderAndHabits();
    renderTabs();
    renderWorkoutPanel();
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
    // targetDayIndex: 1 = Monday, 5 = Friday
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
  el.postureToggle.addEventListener('click', () => {
    state.daily.posture = !state.daily.posture;
    saveState();
    renderHeaderAndHabits();
  });

  el.nutritionToggle.addEventListener('click', () => {
    state.daily.nutrition = !state.daily.nutrition;
    saveState();
    renderHeaderAndHabits();
  });

  el.mealRefBtn.addEventListener('click', () => {
    state.mealDrawerOpen = !state.mealDrawerOpen;
    saveState();
    renderHeaderAndHabits();
  });

  el.weekPillA.addEventListener('click', () => {
    state.completedWorkouts.A = !state.completedWorkouts.A;
    saveState();
    renderAll();
  });

  el.weekPillB.addEventListener('click', () => {
    state.completedWorkouts.B = !state.completedWorkouts.B;
    saveState();
    renderAll();
  });

  [el.tabA, el.tabB, el.tabHabits].forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const targetView = tabBtn.getAttribute('data-view');
      if (!targetView || state.activeView === targetView) return;
      state.activeView = targetView;
      saveState();
      renderTabs();
      renderWorkoutPanel();
    });
  });

  el.logSessionBtn.addEventListener('click', () => {
    if (state.activeView !== 'A' && state.activeView !== 'B') return;
    const id = state.activeView;
    state.completedWorkouts[id] = !state.completedWorkouts[id];
    saveState();
    renderAll();
  });

  el.resetSetsBtn.addEventListener('click', () => {
    if (state.activeView !== 'A' && state.activeView !== 'B') return;
    const workout = WORKOUTS[state.activeView];
    workout.exercises.forEach((ex) => {
      state.sets[ex.id] = [false, false, false];
    });
    saveState();
    renderWorkoutPanel();
  });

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
        saveState();
      }
      if (state.timer.status === 'running') {
        tickRestTimer();
      }
      renderAll();
    }
  });

  // Initialize
  renderAll();
  if (state.timer.status === 'running') {
    timerTickId = setInterval(tickRestTimer, 200);
  }

  // Register Service Worker using relative path for GitHub Pages subpath compatibility
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
