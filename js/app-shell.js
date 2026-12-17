/* =========================================================
   首页 / 课程 / 设置 / 定时提醒
   —— 网页与安卓 APP 共用：网页用 Notification API + 页面内提醒，
      APP 内走 @capacitor/local-notifications（原生定时，关掉页面也能弹）
   —— 学习进度、错题、设置全部存 localStorage
   ========================================================= */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const W = window.WUXING;
  const A = window.ALMANAC;
  const C = window.COURSE;
  const DY = window.DAOYIN;
  /* 版本号：与 app/android/app/build.gradle 的 versionName 同步，发版时两处一起改 */
  const APP_VERSION = '1.9.2';

  const KEY = 'xwb.app.v1';
  const CONSENT_KEY = 'xwb_privacy_consent_v1';
  const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const platform = () => (window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'web');
  const isIOS = () => platform() === 'ios';
  /* iOS 每个 App 最多只保留 64 条待发本地通知，超出的由系统直接丢弃；留 4 条余量 */
  const IOS_PENDING_LIMIT = 60;

  /* ---------------- 设置与进度 ---------------- */
  const DEFAULTS = {
    theme: 'auto',
    notify: { enabled: true, shichen: true, term: true, study: true, silent: false, studyHour: 20 },
    hours: { 5: true, 7: true, 9: true, 11: true, 13: true, 15: true, 17: true, 19: true, 21: true },
    progress: { done: {}, quiz: {}, wrong: {}, streak: 0, lastDay: '' }
  };
  const S = {
    theme: DEFAULTS.theme,
    notify: Object.assign({}, DEFAULTS.notify),
    hours: Object.assign({}, DEFAULTS.hours),
    progress: JSON.parse(JSON.stringify(DEFAULTS.progress))
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s.theme) S.theme = s.theme;
      if (s.notify) Object.assign(S.notify, s.notify);
      if (s.hours) Object.assign(S.hours, s.hours);
      if (s.progress) Object.assign(S.progress, s.progress);
    }
  } catch (e) { /* 存储损坏时用默认值 */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 隐私模式下忽略 */ }
  }

  /* ---------------- 外观主题 ----------------
     auto：跟随系统；light / dark：手动锁定。
     3D 视口在浅色主题下仍保持深色（见 css 的 [data-theme=light] .stage）。 */
  const THEME_MEDIA = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function resolveTheme(mode) {
    if (mode === 'light') return 'light';
    if (mode === 'dark') return 'dark';
    return THEME_MEDIA && THEME_MEDIA.matches ? 'light' : 'dark';
  }
  function applyTheme(mode) {
    const m = mode || S.theme || 'auto';
    const resolved = resolveTheme(m);
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#f7f2e7' : '#050a12');
    if (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar) {
      try {
        window.Capacitor.Plugins.StatusBar.setStyle({ style: resolved === 'light' ? 'LIGHT' : 'DARK' });
      } catch (e) { /* 插件缺失时忽略 */ }
    }
  }
  if (THEME_MEDIA && THEME_MEDIA.addEventListener) {
    THEME_MEDIA.addEventListener('change', () => {
      if ((S.theme || 'auto') === 'auto') applyTheme('auto');
    });
  }
  applyTheme(S.theme);

  function dayKey(d) {
    const x = d || new Date();
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }
  const todayKey = () => dayKey(new Date());

  /* 连续天数：今天已记过就不重复，昨天记过则 +1，否则从 1 开始 */
  function bumpStreak() {
    const t = todayKey();
    if (S.progress.lastDay === t) return;
    const y = dayKey(new Date(Date.now() - 86400000));
    S.progress.streak = S.progress.lastDay === y ? (S.progress.streak || 0) + 1 : 1;
    S.progress.lastDay = t;
  }

  /* ---------------- 通知封装 ---------------- */
  /* 渠道 id：静音与响铃必须分开建（Android 渠道创建后不可改声音） */
  const chan = base => base + (S.notify.silent ? '_silent' : '');

  /* 时辰通知正文：气血流注提示 + 当前时辰的导引动作 */
  function shichenBody(s) {
    const dy = DY && DY.forMeridian(s.meridian);
    return dy && dy.name ? `${s.tip}｜导引：${dy.name}` : s.tip;
  }

  async function setupChannels() {
    if (!isNative()) return;
    const { LocalNotifications } = window.Capacitor.Plugins;
    if (!LocalNotifications.createChannel) return;
    const defs = [
      ['shichen', '时辰提醒', '气血流注、当令经脉与久坐导引'],
      ['term', '节气提醒', '二十四节气养生提示'],
      ['study', '学习提醒', '每日一课与复习']
    ];
    for (const [id, name, description] of defs) {
      for (const silent of [false, true]) {
        try {
          await LocalNotifications.createChannel({
            id: id + (silent ? '_silent' : ''),
            name: silent ? name + '（静音）' : name,
            description,
            importance: silent ? 2 : 3,
            visibility: 1,
            lights: !silent,
            vibration: !silent,
            useDefaultSound: !silent,
            useDefaultVibrate: !silent
          });
        } catch (e) { console.warn('[notify] channel', id, e); }
      }
    }
  }

  /* 重建排程 = 全取消 + 全重建，而启动、开关、点通知、回前台都会触发。
     并发执行会互相覆盖（旧列表把刚关掉的时段又写回来），这里用一条 Promise 链串行化。 */
  let reschedChain = Promise.resolve();
  let reschedTimer = null;

  const Notify = {
    async ensurePermission() {
      if (isNative()) {
        const { LocalNotifications } = window.Capacitor.Plugins;
        const st = await LocalNotifications.checkPermissions();
        if (st.display === 'granted') return true;
        const req = await LocalNotifications.requestPermissions();
        return req.display === 'granted';
      }
      if (!('Notification' in window)) return false;
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      return (await Notification.requestPermission()) === 'granted';
    },

    /* Android 12+ 精确闹钟授权状态；未授权时插件会降级成不精确闹钟，锁屏会延迟 */
    async exactStatus() {
      if (!isNative()) return 'web';
      const { LocalNotifications } = window.Capacitor.Plugins;
      try {
        const st = await LocalNotifications.checkExactNotificationSetting();
        return st.exact_alarm || 'unknown';
      } catch (e) { return 'unknown'; }
    },

    /* 跳到系统「闹钟和提醒」授权页；用户改完后系统可能重建 Activity，回来会重新 boot */
    async openExactSetting() {
      if (!isNative()) return false;
      const { LocalNotifications } = window.Capacitor.Plugins;
      if (!LocalNotifications.changeExactNotificationSetting) return false;
      await LocalNotifications.changeExactNotificationSetting();
      return true;
    },

    /* 打开系统设置页。Android 的通知/精确闹钟权限只能由系统页面关闭，
       应用内开关只负责停止排程，不能替用户撤销系统授权。 */
    async openSystemSettings(page) {
      if (!isNative()) return false;
      const p = window.Capacitor.Plugins.AppSettings;
      if (!p || !p.open) return false;
      try { await p.open({ page: page || 'notifications' }); return true; }
      catch (e) { console.warn('[settings]', e); return false; }
    },

    /* 当前系统里登记的通知条数（诊断用） */
    async pendingCount() {
      if (!isNative()) return 0;
      const { LocalNotifications } = window.Capacitor.Plugins;
      try {
        const p = await LocalNotifications.getPending();
        return (p && p.notifications ? p.notifications.length : 0);
      } catch (e) { return -1; }
    },

    /* 立即发一条（测试 / 网页在前台时） */
    async now(title, body, tag) {
      if (isNative()) {
        const { LocalNotifications } = window.Capacitor.Plugins;
        const id = Math.floor(Date.now() % 2000000000);
        await LocalNotifications.schedule({
          notifications: [{
            id, title, body,
            channelId: chan(tag === 'term' ? 'term' : tag === 'study' ? 'study' : 'shichen'),
            schedule: { at: new Date(Date.now() + 1500) },
            smallIcon: 'ic_stat_acupoint',
            ...(isIOS() && !S.notify.silent ? { sound: 'default' } : {})
          }]
        });
        return;
      }
      if ('Notification' in window && Notification.permission === 'granted' && !document.hidden) {
        // 网页在前台时系统通知常被折叠，直接用页面内提醒条
        pageToast(title, body);
        return;
      }
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, tag });
      } else {
        pageToast(title, body);
      }
    },

    /* 重建全部定时（APP 内）：9 个时辰点 + 节气 + 学习提醒
       iOS 与 Android 策略不同：
       - iOS 系统只保留最近 64 条待发通知，超出的静默丢弃。时辰正文只跟整点有关，
         用「每天固定时刻」重复触发器只占 9 条；节气 26 条；剩余额度按天排学习提醒。
       - Android 无条数上限，但重复闹钟在 Doze 下会延迟，仍按天预排 14 天一次性通知。
       重建入口有多个（启动、改设置、点通知、回前台），必须串行执行。 */
    reschedule() {
      const run = reschedChain.then(() => this._reschedule());
      reschedChain = run.catch(() => {});
      return run;
    },

    /* 连续点多个时辰格子时合并成一次重建 */
    rescheduleSoon(delay) {
      if (reschedTimer) clearTimeout(reschedTimer);
      reschedTimer = setTimeout(() => {
        reschedTimer = null;
        this.reschedule()
          .then(r => console.log('[notify] rescheduled', r.count))
          .catch(console.warn);
      }, delay || 400);
    },

    async _reschedule() {
      if (!isNative()) return { mode: 'web', count: 0 };
      const { LocalNotifications } = window.Capacitor.Plugins;
      const ios = isIOS();
      /* iOS 不传 sound 就是静音；要响铃必须显式给 default */
      const iosSound = ios && !S.notify.silent ? { sound: 'default' } : {};
      await setupChannels();
      try {
        const pending = await LocalNotifications.getPending();
        if (pending && pending.notifications && pending.notifications.length) {
          await LocalNotifications.cancel({ notifications: pending.notifications });
        }
      } catch (e) { /* 老版本无 getPending：同 id 会被覆盖 */ }

      const list = [];
      if (S.notify.enabled && S.notify.shichen) {
        if (ios) {
          /* 每天固定时刻重复：正文取自 shichenAt(h)，与日期无关；改时段/静音设置时整体重建 */
          for (const h of A.REMIND_HOURS) {
            if (!S.hours[h]) continue;
            const s = A.shichenAt(h, W);
            list.push({
              id: 21000 + h,
              title: `${s.zhi}时 · ${s.name}`,
              body: shichenBody(s),
              schedule: { on: { hour: h, minute: 0 }, repeats: true },
              ...iosSound
            });
          }
        } else {
          /* 不要用 on + repeats：插件重排重复闹钟时用 RTC（不唤醒设备），
             锁屏/Doze 下 05:00、07:00 这类点会拖到用户亮屏才补发。
             改为按天预排一次性 at（14 天 × 最多 9 个点），每次启动/改设置重建。 */
          const now = new Date();
          for (let d = 0; d < 14; d++) {
            for (const h of A.REMIND_HOURS) {
              if (!S.hours[h]) continue;
              const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, 0, 0, 0);
              if (at <= now) continue;
              const s = A.shichenAt(h, W);
              list.push({
                id: 20000 + d * 100 + h,
                title: `${s.zhi}时 · ${s.name}`,
                body: shichenBody(s),
                channelId: chan('shichen'),
                smallIcon: 'ic_stat_acupoint',
                schedule: { at, allowWhileIdle: true }
              });
            }
          }
        }
      }
      if (S.notify.enabled && S.notify.term) {
        const y = new Date().getFullYear();
        const now = new Date();
        const upcoming = A.termsInYear(y).concat(A.termsInYear(y + 1))
          .map(t => ({ t, at: new Date(t.date.getFullYear(), t.date.getMonth(), t.date.getDate(), 8, 0, 0) }))
          .filter(x => x.at > now)
          .slice(0, 26);
        upcoming.forEach(({ t, at }, i) => {
          const info = A.termInfo(t.name);
          list.push({
            id: 300 + i,
            title: `${t.name} · 节气养生`,
            body: `${info.acts ? info.acts[0] : ''} ${info.eat ? '饮食：' + info.eat : ''}`.trim(),
            channelId: chan('term'),
            smallIcon: 'ic_stat_acupoint',
            schedule: { at, allowWhileIdle: true },
            ...iosSound
          });
        });
      }
      if (S.notify.enabled && S.notify.study) {
        // 每日一课的内容每天不同，所以按天排（用重复闹钟会导致内容停在排程当天）
        // iOS 按剩余额度排最近这些天，打开 App / 回到前台时自动续排
        const days = ios ? Math.max(0, IOS_PENDING_LIMIT - list.length) : 90;
        const now = new Date();
        for (let d = 0; d < days; d++) {
          const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, S.notify.studyHour, 30, 0);
          if (at <= now) continue;
          const lesson = C.lessonForDate(at);
          list.push({
            id: 900 + d,
            title: '今日一课',
            body: `${lesson.title} —— 5 个穴位，5 道小题`,
            channelId: chan('study'),
            smallIcon: 'ic_stat_acupoint',
            schedule: { at, allowWhileIdle: true },
            ...iosSound
          });
        }
      }
      if (!list.length) return { mode: 'native', count: 0 };
      const res = await LocalNotifications.schedule({ notifications: list });
      // 记录重建时间：iOS 回到前台时据此续排，避免一次性通知用完后断档
      try { localStorage.setItem('xwb.notify.builtAt', String(Date.now())); } catch (e) { /* 忽略 */ }
      return { mode: 'native', count: list.length, ids: (res && res.notifications ? res.notifications.map(n => n.id) : []) };
    }
  };

  /* 页面内提醒条 */
  let toastTimer = null;
  function pageToast(title, body) {
    let el = $('shell-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'shell-toast';
      el.className = 'shell-toast';
      el.innerHTML = '<b></b><span></span><i>×</i>';
      el.querySelector('i').onclick = () => { el.hidden = true; };
      document.body.appendChild(el);
    }
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = body;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 9000);
  }

  /* 网页版：页面打开时按时提醒（系统通知或页内条） */
  const fired = {};
  function fireOnce(key, title, body, tag) {
    if (fired[key]) return;
    fired[key] = true;
    Notify.now(title, body, tag);
  }
  function webTick() {
    if (isNative() || !S.notify.enabled) return;
    const d = new Date();
    const h = d.getHours();
    const m = d.getMinutes();
    const dk = dayKey(d);
    if (m === 0 && S.hours[h] && S.notify.shichen) {
      const s = A.shichenAt(h, W);
      fireOnce('sc:' + dk + ':' + h, `${s.zhi}时 · ${s.name}`, shichenBody(s), 'shichen');
    }
    if (m === 0 && h === 8 && S.notify.term) {
      const t = A.currentTerm(d);
      if (t.isTermDay) {
        const info = A.termInfo(t.current.name);
        fireOnce('term:' + dk, `${t.current.name} · 节气养生`, (info.acts || []).join('；'), 'term');
      }
    }
    if (m === 30 && h === S.notify.studyHour && S.notify.study) {
      const lesson = C.lessonForDate(d);
      fireOnce('study:' + dk, '今日一课', `${lesson.title} —— 5 个穴位，5 道小题`, 'study');
    }
  }

  /* ---------------- 知识弹层：统一开关 / 导航 ---------------- */
  const KN_NAMES = { pulse: '脉诊', classics: '经典', wuxing: '五行', shiliao: '食疗', emotion: '情志' };

  function closeModalById(kind) {
    const id = kind === 'pulse' ? 'pulse-modal' : kind === 'pulse-wave' ? 'pulse-wave-modal'
      : kind === 'classics' ? 'classics-modal' : kind === 'shiliao' ? 'shiliao-modal'
      : kind === 'emotion' ? 'emotion-modal'
      : kind === 'reflex' ? 'reflex-modal' : 'wx-modal';
    const m = $(id);
    if (m) m.hidden = true;
    if (kind === 'pulse' && window.PULSE_UI) return window.PULSE_UI.close();
    if (kind === 'classics' && window.CLASSICS_UI) return window.CLASSICS_UI.close();
    if (kind === 'wuxing' && window.WUXING_UI) return window.WUXING_UI.close();
    if (kind === 'shiliao' && window.SHILIAO_UI) return window.SHILIAO_UI.close();
    if (kind === 'emotion' && window.EMOTION_UI) return window.EMOTION_UI.close();
    if (kind === 'pulse-wave' && window.PULSE_UI) return window.PULSE_UI.closeWave();
    if (kind === 'reflex' && window.REFLEX_UI) return window.REFLEX_UI.close();
  }

  function closeKnowledgePanels() {
    ['wx-modal', 'pulse-modal', 'pulse-wave-modal', 'classics-modal', 'shiliao-modal', 'emotion-modal', 'reflex-modal'].forEach(id => {
      const m = $(id);
      if (!m || m.hidden) return;
      if (id === 'wx-modal') closeModalById('wuxing');
      else if (id === 'pulse-modal') closeModalById('pulse');
      else if (id === 'pulse-wave-modal') closeModalById('pulse-wave');
      else if (id === 'classics-modal') closeModalById('classics');
      else if (id === 'shiliao-modal') closeModalById('shiliao');
      else if (id === 'emotion-modal') closeModalById('emotion');
      else if (id === 'reflex-modal') closeModalById('reflex');
      else m.hidden = true;
    });
    markKnowledge(null);
    closeDaoyin();
  }

  function closeKnMenus() {
    document.querySelectorAll('.kn-menu').forEach(m => { m.hidden = true; });
    document.querySelectorAll('[data-kn-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }

  function markKnowledge(kind) {
    // 知识入口已常驻为 3D 上方的三张卡片：高亮当前板块
    document.querySelectorAll('.kn-card').forEach(b =>
      b.classList.toggle('active', !!kind && b.dataset.kn === kind));
    closeKnMenus();
  }

  function openKnowledge(kind, tab, opts) {
    // 主动打开知识页 = 用户已离开原内容，3D 上的「‹ 返回…」不再有效
    clearAtlasReturn();
    // 3D 上还在放演示：先收起轨迹与徽标，别让动画留在弹层后面
    if (window.__acu && window.__acu.demoActive && window.__acu.demoActive()
        && window.__acu.stopDemo) {
      window.__acu.stopDemo();
    }
    closeKnowledgePanels();
    let ok = false;
    if (kind === 'pulse' && window.PULSE_UI) {
      window.PULSE_UI.open(tab || 'gb'); ok = true;
    } else if (kind === 'classics' && window.CLASSICS_UI) {
      window.CLASSICS_UI.open(tab || 'seasons'); ok = true;
    } else if (kind === 'wuxing' && window.WUXING_UI) {
      window.WUXING_UI.open(tab || 'shichen'); ok = true;
    } else if (kind === 'shiliao' && window.SHILIAO_UI) {
      if (opts && opts.recipe) window.SHILIAO_UI.openRecipe(opts.recipe);
      else window.SHILIAO_UI.open(tab || 'now');
      ok = true;
    } else if (kind === 'emotion' && window.EMOTION_UI) {
      window.EMOTION_UI.open(tab || 'body'); ok = true;
    }
    if (ok) markKnowledge(kind);
    else pageToast('内容尚未就绪', '3D 与知识数据加载完成后再试一次');
  }

  function resetKnowledge(modal) {
    if (!modal) return;
    if (modal.id === 'wx-modal' && window.WUXING_UI && window.WUXING_UI.reset) window.WUXING_UI.reset();
    else if (modal.id === 'pulse-modal' && window.PULSE_UI && window.PULSE_UI.reset) window.PULSE_UI.reset();
    else if (modal.id === 'classics-modal' && window.CLASSICS_UI && window.CLASSICS_UI.reset) window.CLASSICS_UI.reset();
    else if (modal.id === 'shiliao-modal' && window.SHILIAO_UI && window.SHILIAO_UI.reset) window.SHILIAO_UI.reset();
    else if (modal.id === 'emotion-modal' && window.EMOTION_UI && window.EMOTION_UI.reset) window.EMOTION_UI.reset();
  }

  /* ---------------- 从课程 / 知识页跳到 3D 后的返回入口 ---------------- */
  let atlasReturn = null;

  function setAtlasReturn(ctx) {
    atlasReturn = ctx || null;
    const btn = $('atlas-return');
    const text = $('atlas-return-text');
    if (!btn || !text) return;
    // 注意：button 是 replaced element，display:inline-flex 会盖掉 [hidden]{display:none}，
    // 只设 hidden 属性按钮仍会显示。必须同步切 inline style。
    if (!atlasReturn) { btn.hidden = true; btn.style.display = 'none'; return; }
    let label = '返回';
    if (atlasReturn.kind === 'course') label = '返回课程 · ' + (atlasReturn.title || '');
    else if (atlasReturn.kind === 'home') label = '返回今日';
    else if (KN_NAMES[atlasReturn.kind]) label = '返回' + (atlasReturn.label || KN_NAMES[atlasReturn.kind]);
    text.textContent = label;
    btn.title = '回到刚才的学习内容：' + label.replace(/^返回/, '');
    btn.setAttribute('aria-label', btn.title);
    btn.style.display = 'inline-flex';
    btn.hidden = false;
  }
  const clearAtlasReturn = () => setAtlasReturn(null);

  /* 用户在 3D 里自己操作（选穴 / 选经 / 复位）后，原来的「‹ 返回…」已过时。
     演示进行中保留：用户要能停演示回到五行。 */
  function clearReturnUnlessDemo() {
    if (atlasReturn && atlasReturn.kind !== 'course' && atlasReturn.kind !== 'home'
        && window.__acu && window.__acu.demoActive && window.__acu.demoActive()) return;
    if (atlasReturn && atlasReturn.kind === 'course') return;
    clearAtlasReturn();
  }

  /* 知识页 / 演示里「返回…」按钮直接回到原标签页（不经 3D 返回入口） */
  function backTo(kind, tab) {
    openKnowledge(kind, tab);
  }

  function doAtlasReturn() {
    const ctx = atlasReturn;
    if (!ctx) return;
    clearAtlasReturn();
    if (ctx.kind === 'course') {
      const lesson = C.byId[ctx.lessonId] || currentLesson;
      openShell('course');
      if (lesson) {
        currentLesson = lesson;
        courseMode = ctx.mode === 'quiz' && quizState ? 'quiz' : 'lesson';
        renderCourse();
        $('shell-scroll').scrollTop = 0;
      }
    } else if (ctx.kind === 'home') {
      openShell('home');
    } else {
      openKnowledge(ctx.kind, ctx.tab);
    }
  }

  /* 记录“从哪里跳到 3D”，回来后可以一键返回原处 */
  function rememberShellReturn() {
    if ($('shell-view').hidden) return;
    if (currentTab === 'course' && currentLesson) {
      setAtlasReturn({
        kind: 'course',
        lessonId: currentLesson.id,
        mode: courseMode === 'quiz' ? 'quiz' : 'lesson',
        title: currentLesson.title
      });
    } else if (currentTab === 'home') {
      setAtlasReturn({ kind: 'home', title: '今日' });
    }
  }

  /* ---------------- 3D 跳转 ---------------- */
  function jumpPoint(code) {
    if (!code) return;
    rememberShellReturn();
    closeShell();
    if (window.__acu && window.__acu.focusPoint) window.__acu.focusPoint(code);
    else pageToast('3D 尚未就绪', '人体模型加载完成后再试一次');
  }
  function jumpMeridian(id) {
    rememberShellReturn();
    closeShell();
    if (window.__acu && window.__acu.focusMeridian) window.__acu.focusMeridian(id);
    else pageToast('3D 尚未就绪', '人体模型加载完成后再试一次');
  }

  /* ---------------- 今日首页 ---------------- */
  function pointName(code) {
    const p = (window.ACU_POINTS || []).find(x => x.c === code);
    return p ? p.n : code;
  }
  function meridianName(id) {
    const m = (window.MERIDIANS || []).find(x => x.id === id);
    return m ? m.name : id;
  }
  function point(code) {
    return (window.ACU_POINTS || []).find(x => x.c === code) || {};
  }
  function seasonColor(sj) {
    return { 春: '#6ecf8a', 夏: '#ff7a6e', 长夏: '#e0b357', 秋: '#dfe6ee', 冬: '#63a8ff' }[sj] || '#4fd1ff';
  }

  function renderHome() {
    const now = new Date();
    const sum = A.todaySummary(now, W);
    const sc = sum.shichen;
    const t = sum.term;
    const lesson = C.lessonForDate(now);
    const lessonDone = S.progress.done[todayKey()] === lesson.id;
    const tInfo = sum.termInfo;
    const activeHours = A.REMIND_HOURS.filter(h => S.hours[h]);
    const nextHour = activeHours.find(h => h > now.getHours()) || activeHours[0] || null;
    const nextSc = nextHour ? A.shichenAt(nextHour, W) : null;
    const mer = window.MERIDIANS.find(m => m.id === sc.meridian) || {};
    const nz = sum.naZi;
    const focusP = sc.focus ? point(sc.focus) : null;
    const SL = window.SHILIAO;
    const seasonFoods = SL ? SL.forSeason(sum.season).slice(0, 3) : [];
    const dy = DY ? DY.forMeridian(sc.meridian) : null;
    const desk = DY ? DY.deskFor(now) : null;
    const EM = window.EMOTION;
    const emSeason = EM ? (EM.SEASONS.find(s => s.key === sum.season) || EM.SEASONS[0]) : null;

    const hosts = {
      'shichen-card': `
        <div class="notify-banner" id="notify-banner" hidden>
          <span>提醒已开启，但通知权限未授权，到点不会弹出。</span>
          <button class="btn" data-act="perm">开启通知</button>
        </div>
        <div class="home-hero">
          <div class="hero-date">
            <strong>${now.getMonth() + 1} 月 ${now.getDate()} 日</strong>
            <span>${sum.ganzhi.name}年 · ${t.current.name}后第 ${t.daysSinceCurrent} 天</span>
          </div>
          <div class="hero-term">
            <span class="hero-term-name">${t.current.name}</span>
            <span>距 ${t.next.name} ${t.daysToNext} 天</span>
          </div>
        </div>
        <div class="home-block now-shichen" style="--mc:${mer.color || '#4fd1ff'}">
          <div class="block-head">
            <h3><em>${sc.zhi}时</em> ${sc.name}</h3>
            <span class="pill">${sc.range}</span>
          </div>
          <p class="block-tip">${sc.tip}</p>
          <ul class="act-list">${(sc.acts || []).map(a => `<li>${a}</li>`).join('')}</ul>
          <div class="block-actions">
            <button class="btn btn-primary" data-act="meridian" data-id="${sc.meridian}">在 3D 中看「${sc.name}」</button>
            ${sc.focus ? `<button class="btn" data-act="point" data-code="${sc.focus}">查看${focusP.name || pointName(sc.focus)}</button>` : ''}
            ${S.notify.enabled && nextSc ? `<span class="muted">下一提醒 ${pad(nextHour)}:00 · ${nextSc.zhi}时</span>` : '<span class="muted">提醒未开启</span>'}
          </div>
        </div>`,
      'daoyin-card': dy ? `
        <div class="home-block daoyin-block" style="--mc:${mer.color || '#4fd1ff'}">
          <div class="block-head">
            <h3>久坐 · 导引</h3>
            <span class="pill">${sc.zhi}时 · ${dy.source}${dy.no ? ' · ' + dy.no : ''}</span>
          </div>
          <div class="dy-head">
            <b>${dy.name}</b>
            <span>${dy.duration}</span>
          </div>
          <p class="dy-why">${dy.why}</p>
          <ol class="dy-steps">${dy.steps.map(x => `<li>${x}</li>`).join('')}</ol>
          <p class="dy-breath"><i>呼吸</i>${dy.breath}</p>
          <div class="dy-desk">
            <div class="dy-desk-head">
              <span class="dy-tag">坐久了</span>
              <b>${desk.name}</b>
              <em>${desk.duration}</em>
            </div>
            <p>${desk.steps[0]} ${desk.steps[1]}</p>
          </div>
          <p class="dy-caution">注意：${dy.caution}</p>
          <div class="block-actions">
            <button class="btn btn-primary" data-act="daoyin" data-tab="shichen">十二时辰导引</button>
            <button class="btn" data-act="daoyin" data-tab="baduanjin">八段锦八式</button>
            ${dy.points && dy.points[0] ? `<button class="btn" data-act="point" data-code="${dy.points[0]}">按揉${pointName(dy.points[0])}</button>` : ''}
            <span class="muted">${dy.night ? '夜间以卧养为主，不必起身活动' : '每坐 45–60 分钟起身一次'}</span>
          </div>
        </div>` : '',
      'term-card': `
        <div class="home-block term-block" style="--mc:${seasonColor(sum.season)}">
          <div class="block-head">
            <h3>${t.current.name} · ${t.current.season}季养生</h3>
            <span class="pill">${tInfo.wu || ''}${tInfo.zang ? ' · ' + tInfo.zang : ''}</span>
          </div>
          <blockquote>${tInfo.quote || ''}</blockquote>
          <ul class="act-list">${(tInfo.acts || []).map(a => `<li>${a}</li>`).join('')}</ul>
          ${tInfo.eat ? `
          <button class="food-entry" data-act="shiliao" type="button" title="打开食疗 · 四季食养">
            <span class="food-ico">食</span>
            <span class="food-txt">
              <b>饮食</b>
              <em>${tInfo.eat}</em>
              <i>看${sum.season}季食疗推荐与做法 →</i>
            </span>
          </button>
          ${seasonFoods.length ? `<div class="food-chips">${seasonFoods.map(f =>
            `<button class="food-chip" data-act="recipe" data-recipe="${f.id}" type="button">${f.name}</button>`).join('')}</div>` : ''}` : ''}
          <p class="muted src">内容据《素问·四气调神大论》与通行养生资料整理；食谱为家常做法，学习参考，不构成诊疗建议</p>
        </div>`,
      'emotion-card': emSeason ? `
        <div class="home-block emotion-block" style="--mc:${seasonColor(sum.season)}">
          <div class="block-head">
            <h3>情志 · ${emSeason.key}季调神</h3>
            <span class="pill">${emSeason.el} · ${emSeason.zang} · 宜防${emSeason.emo}</span>
          </div>
          <p class="block-tip">${emSeason.tip}</p>
          <blockquote>${emSeason.quote}</blockquote>
          <ul class="act-list">${emSeason.acts.slice(0, 2).map(a => `<li>${a}</li>`).join('')}</ul>
          <div class="block-actions">
            <button class="btn btn-primary" data-act="emotion" data-tab="season">情志调摄 · 哪里难受查情绪</button>
            ${emSeason.points && emSeason.points[0] ? `<button class="btn" data-act="point" data-code="${emSeason.points[0]}">按揉${pointName(emSeason.points[0])}</button>` : ''}
            <span class="muted">传统理论科普，仅供自我觉察参考</span>
          </div>
        </div>` : '',
      'kaixue-card': nz ? `
        <div class="home-block">
          <div class="block-head"><h3>今日开穴 · 纳子法</h3><span class="pill">虚补母 · 实泻子</span></div>
          <div class="kx-row">
            <button class="kx-chip" data-act="point" data-code="${nz.bu}"><span>补</span>${pointName(nz.bu)}<em>${nz.bu}</em></button>
            <button class="kx-chip" data-act="point" data-code="${nz.xie}"><span>泻</span>${pointName(nz.xie)}<em>${nz.xie}</em></button>
          </div>
          <p class="muted">当令${meridianName(nz.meridian)}，属${nz.element}；依《难经·六十九难》。点穴位可在 3D 中查看定位。</p>
        </div>` : '',
      'lesson-card': `
        <div class="home-block lesson-block ${lessonDone ? 'is-done' : ''}">
          <div class="block-head">
            <h3>今日一课</h3>
            <span class="pill">${lessonDone ? '今日已完成' : '未完成'}</span>
          </div>
          <h4>${lesson.title}</h4>
          <p class="muted">${lesson.key}</p>
          <div class="block-actions">
            <button class="btn btn-primary" data-act="course">${lessonDone ? '复习这一课' : '开始学习'}</button>
            <span class="muted">连续 ${S.progress.streak} 天 · 已通关 ${Object.keys(S.progress.quiz).length} 课</span>
          </div>
        </div>`
    };
    $('pane-home').innerHTML = Object.keys(hosts).map(k => `<div id="${k}">${hosts[k]}</div>`).join('');
    refreshNotifyBanner();
  }

  /* 首页提示：提醒开着但未授权时给一键申请入口（首启仍不自动弹系统权限） */
  function refreshNotifyBanner() {
    const el = $('notify-banner');
    if (!el) return;
    if (!isNative() || !S.notify.enabled) { el.hidden = true; return; }
    const { LocalNotifications } = window.Capacitor.Plugins;
    LocalNotifications.checkPermissions().then(st => {
      el.hidden = st.display === 'granted';
    }).catch(() => { el.hidden = false; });
  }

  /* ---------------- 导引弹层 ---------------- */
  let daoyinTab = 'shichen';
  const DY_PANES = { shichen: 'daoyin-shichen', baduanjin: 'daoyin-baduanjin', desk: 'daoyin-desk' };

  function dyPointBtns(points) {
    return (points || []).map(code =>
      `<button class="dy-point" data-act="point" data-code="${code}">按揉 ${pointName(code)}</button>`).join('');
  }

  function dyMoveCard(m, opts) {
    const o = opts || {};
    return `<article class="dy-card ${o.now ? 'is-now' : ''}">
      <header class="dy-card-head">
        ${o.time ? `<span class="dy-time">${o.time}</span>` : ''}
        <b>${o.title || m.source}</b>
        <span class="dy-src">${o.sub != null ? o.sub : (m.no || '')}</span>
      </header>
      <div class="dy-move"><strong>${m.name}</strong><em>${m.duration}</em></div>
      <p class="dy-why">${m.why}</p>
      <ol class="dy-steps">${(m.steps || []).map(x => `<li>${x}</li>`).join('')}</ol>
      <p class="dy-breath"><i>呼吸</i>${m.breath}</p>
      <p class="dy-caution">注意：${m.caution}</p>
      ${m.points && m.points.length ? `<div class="dy-points">${dyPointBtns(m.points)}</div>` : ''}
    </article>`;
  }

  function renderDaoyin() {
    if (!DY) return;
    Object.keys(DY_PANES).forEach(k => {
      const el = $(DY_PANES[k]);
      if (el) el.hidden = k !== daoyinTab;
    });
    document.querySelectorAll('#daoyin-tabs .wx-tab').forEach(b =>
      b.classList.toggle('active', b.dataset.daoyinTab === daoyinTab));
    if (daoyinTab === 'shichen') renderDaoyinShichen();
    else if (daoyinTab === 'baduanjin') renderDaoyinBaduanjin();
    else renderDaoyinDesk();
    const body = document.querySelector('#daoyin-modal .wx-body');
    if (body) body.scrollTop = 0;
  }

  function renderDaoyinShichen() {
    const cur = W.shichen(new Date());
    const nowMove = DY.forMeridian(cur.meridian);
    const rows = W.SHICHEN.map(s => {
      const m = DY.forMeridian(s.meridian);
      return dyMoveCard(m, {
        time: `${pad(s.from)}:00–${pad(s.to)}:00`,
        title: `${s.zhi}时 · ${s.name}`,
        sub: `${m.source}${m.no ? ' · ' + m.no : ''}`,
        now: s.meridian === cur.meridian
      });
    }).join('');
    $('daoyin-shichen').innerHTML = `
      <div class="dy-note">十二时辰各配一式，原则是「白天动、夜间养」：子丑时以睡眠为主，醒着只做卧姿调息；寅时熟睡为要，早醒者动作宜轻。传统导引参考，疼痛或不适即停。</div>
      <div class="dy-now-banner">
        <span class="dy-tag">当前 · ${cur.zhi}时</span>
        <b>${nowMove.name}</b>
        <em>${nowMove.duration}</em>
        <p>${nowMove.why}</p>
      </div>
      <div class="dy-list">${rows}</div>`;
  }

  function renderDaoyinBaduanjin() {
    $('daoyin-baduanjin').innerHTML = `
      <div class="dy-note">八段锦八式，取国家体育总局《健身气功·八段锦》通行套路。整套约 8–10 分钟；时间不够时，按今日页当前时辰只做一式。动作以「松、慢、匀」为度，不追求幅度。</div>
      <div class="dy-list">${DY.baduanjin().map(m => dyMoveCard(m, {
        title: m.source + (m.no ? ' · ' + m.no : ''),
        sub: ''
      })).join('')}</div>`;
  }

  function renderDaoyinDesk() {
    $('daoyin-desk').innerHTML = `
      <div class="dy-note">久坐不是「坐够 8 小时再补一场运动」。每坐 45–60 分钟起身 1 分钟，比周末一次猛练更实际。下面四式都能在工位完成，动作幅度以不引起疼痛为度。</div>
      <div class="dy-list">${DY.DESK.map(m => dyMoveCard(m, {
        title: '久坐微运动',
        sub: m.duration
      })).join('')}</div>`;
  }

  function openDaoyin(tab) {
    const modal = $('daoyin-modal');
    if (!modal || !DY) return;
    daoyinTab = DY_PANES[tab] ? tab : 'shichen';
    modal.hidden = false;
    renderDaoyin();
  }

  function closeDaoyin() {
    const modal = $('daoyin-modal');
    if (modal) modal.hidden = true;
  }

  function bindDaoyin() {
    const tabs = $('daoyin-tabs');
    if (tabs) tabs.addEventListener('click', e => {
      const b = e.target.closest('[data-daoyin-tab]');
      if (!b) return;
      daoyinTab = DY_PANES[b.dataset.daoyinTab] ? b.dataset.daoyinTab : 'shichen';
      renderDaoyin();
    });
    const modal = $('daoyin-modal');
    if (modal) modal.addEventListener('click', e => { if (e.target === modal) closeDaoyin(); });
  }

  /* ---------------- 课程 ---------------- */
  let courseMode = 'list';   // list | lesson | quiz
  let currentLesson = null;
  let quizState = null;

  function renderCourse() {
    const pane = $('pane-course');
    if (courseMode === 'quiz') return renderQuiz();
    if (courseMode === 'lesson') return renderLesson();
    const today = todayKey();
    const lesson = C.lessonForDate(new Date());
    const cards = C.LESSONS.map((l, i) => {
      const done = !!S.progress.quiz[l.id];
      const tdone = S.progress.done[today] === l.id;
      const isToday = l.id === lesson.id;
      return `<button class="course-card ${done ? 'done' : ''} ${isToday ? 'today' : ''}" data-lesson="${l.id}">
        <span class="cc-idx">${pad(i + 1)}</span>
        <span class="cc-main">
          <strong>${l.title}</strong>
          <em>${l.unit}${isToday ? ' · 今日' : ''}</em>
        </span>
        <span class="cc-state">${done ? '✓ 已通关' : tdone ? '已学' : ''}</span>
      </button>`;
    }).join('');
    const doneCount = Object.keys(S.progress.quiz).length;
    const wrongCount = Object.keys(S.progress.wrong).length;
    pane.innerHTML = `
      <div class="course-top">
        <div class="course-stat"><b>${doneCount}</b><span>/ ${C.LESSONS.length} 课通关</span></div>
        <div class="course-stat"><b>${S.progress.streak}</b><span>连续天数</span></div>
        <div class="course-stat"><b>${wrongCount}</b><span>待复习错题</span></div>
      </div>
      <p class="pane-note">每日一课按 ${C.LESSONS.length} 课循环；通关需答对 5 题中的 4 题以上。内容依《针灸学》教材与 GB/T 12346-2021 定位整理，仅供学习参考。</p>
      <div class="course-list">${cards}</div>`;
  }

  function renderLesson() {
    const l = currentLesson;
    const mer = window.MERIDIANS.find(m => m.id === l.meridian) || {};
    const pts = l.pts.map(([name, note]) => {
      const p = (window.ACU_POINTS || []).find(x => x.n === name) || {};
      return `<button class="pt-row" data-act="point" data-code="${p.c || ''}">
        <span class="pt-name">${name}</span>
        <span class="pt-code">${p.c || ''}</span>
        <span class="pt-note">${note}</span>
      </button>`;
    }).join('');
    $('pane-course').innerHTML = `
      <button class="back-link" data-act="course-back">‹ 返回课程列表</button>
      <div class="lesson-head" style="--mc:${mer.color || '#4fd1ff'}">
        <span class="pill">${l.unit}</span>
        <h2>${l.title}</h2>
        <p>${l.key}</p>
      </div>
      <div class="lesson-block">
        <h3>循行要点</h3>
        <p>${l.route}</p>
        <button class="btn" data-act="meridian" data-id="${l.meridian}">在 3D 中看${mer.short || l.meridian}循行</button>
      </div>
      <div class="lesson-block">
        <h3>代表穴位（点击可在 3D 中定位）</h3>
        <div class="pt-list">${pts}</div>
      </div>
      <div class="lesson-block">
        <h3>常用配伍</h3>
        <p>${l.pair}</p>
      </div>
      <div class="block-actions">
        <button class="btn btn-primary" data-act="quiz-start">${S.progress.quiz[l.id] ? '再测一次' : '开始小测（5 题）'}</button>
        <button class="btn" data-act="mark-study">标记「今日已学」</button>
      </div>`;
  }

  function startQuiz() {
    const q = C.QUIZ[currentLesson.id] || [];
    quizState = {
      i: 0,
      answers: [],
      order: q.map(item => {
        const idx = item.o.map((_, k) => k);
        // 选项随机顺序，避免答案总在第一位
        for (let a = idx.length - 1; a > 0; a--) {
          const b = Math.floor(Math.random() * (a + 1));
          [idx[a], idx[b]] = [idx[b], idx[a]];
        }
        return idx;
      })
    };
    courseMode = 'quiz';
    renderQuiz();
  }

  function renderQuiz() {
    const q = C.QUIZ[currentLesson.id];
    const i = quizState.i;
    if (i >= q.length) return renderQuizResult();
    const item = q[i];
    const order = quizState.order[i];
    const picked = quizState.answers[i];
    const opts = order.map((orig, k) => {
      const cls = picked == null ? '' : (orig === item.a ? 'right' : (k === picked ? 'wrong' : 'dim'));
      return `<button class="quiz-opt ${cls}" data-pick="${k}" ${picked != null ? 'disabled' : ''}>${item.o[orig]}</button>`;
    }).join('');
    $('pane-course').innerHTML = `
      <div class="quiz-head">
        <span class="pill">${currentLesson.title}</span>
        <span>第 ${i + 1} / ${q.length} 题</span>
      </div>
      <div class="quiz-bar"><i style="width:${(i / q.length) * 100}%"></i></div>
      <h3 class="quiz-q">${item.q}</h3>
      <div class="quiz-opts">${opts}</div>
      <div class="quiz-nav">
        <button class="btn" data-act="quiz-prev" ${i === 0 ? 'disabled' : ''}>‹ 上一题</button>
        <span class="qn-spacer"></span>
        <button class="btn btn-primary" data-act="quiz-next" ${picked == null ? 'disabled' : ''}>${i + 1 === q.length ? '看结果' : '下一题'}</button>
      </div>`;
  }

  function renderQuizResult() {
    const q = C.QUIZ[currentLesson.id];
    const keys = Object.keys(S.progress.wrong);
    let correct = 0;
    quizState.answers.forEach((picked, i) => {
      const orig = picked == null ? -1 : quizState.order[i][picked];
      if (orig === q[i].a) correct++;
      else S.progress.wrong[currentLesson.id + ':' + i] = { at: Date.now(), lesson: currentLesson.id, q: i };
    });
    const pass = correct >= 4;
    if (pass) {
      S.progress.quiz[currentLesson.id] = Date.now();
      S.progress.done[todayKey()] = currentLesson.id;
      bumpStreak();
      // 本课答对的题从错题本移除
      quizState.answers.forEach((picked, i) => {
        if (quizState.order[i][picked] === q[i].a) delete S.progress.wrong[currentLesson.id + ':' + i];
      });
    }
    save();
    const wrongNow = Object.keys(S.progress.wrong).length;
    $('pane-course').innerHTML = `
      <div class="quiz-result ${pass ? 'pass' : 'fail'}">
        <div class="qr-score">${correct}<span>/ ${q.length}</span></div>
        <h3>${pass ? '通关！' : '再练一练'}</h3>
        <p>${pass ? `这一课已完成，错题本还剩 ${wrongNow} 条。` : '答对 4 题以上即可通关，错题已记入错题本。'}</p>
        <div class="block-actions">
          <button class="btn btn-primary" data-act="quiz-start">再测一次</button>
          <button class="btn" data-act="course-back">返回列表</button>
        </div>
      </div>`;
  }

  /* ---------------- 设置 ---------------- */
  function permText(state) {
    return {
      granted: '已授权',
      denied: '已拒绝，请到系统或浏览器设置中允许',
      prompt: '未授权，点右侧申请',
      promptWithRationale: '未授权，点右侧申请',
      unsupported: '当前环境不支持通知'
    }[state] || state;
  }

  function renderSettings() {
    const native = isNative();
    const perm = native ? '检测中…' : ('Notification' in window ? permText(Notification.permission) : '当前浏览器不支持');
    const row = (title, desc, control, act) => `
      <div class="set-row"${act ? ` data-act="${act}"` : ''}><div><b>${title}</b>${desc ? `<p>${desc}</p>` : ''}</div>${control ? `<div>${control}</div>` : ''}</div>`;
    const sw = (on, act) => `<button class="switch ${on ? 'on' : ''}" data-act="${act}" aria-pressed="${on}"><i></i></button>`;
    const hourChips = A.REMIND_HOURS.map(h =>
      `<button class="hour-chip ${S.hours[h] ? 'on' : ''}" data-hour="${h}">${pad(h)}:00</button>`).join('');
    const themeOpt = (m, label) =>
      `<button class="theme-opt ${(S.theme || 'auto') === m ? 'on' : ''}" data-act="theme" data-mode="${m}" aria-pressed="${(S.theme || 'auto') === m}">${label}</button>`;
    $('pane-settings').innerHTML = `
      <div class="set-group">
        <h3>外观</h3>
        ${row('主题', '浅色为宣纸底，深色为墨夜；3D 视口始终深色，保证穴位与解剖结构的对比', `<div class="theme-seg">${themeOpt('auto', '跟随系统')}${themeOpt('light', '浅色')}${themeOpt('dark', '深色')}</div>`)}
      </div>
      <div class="set-group">
        <h3>提醒</h3>
        ${row('通知总开关', native ? '关闭后不再发送任何提醒（系统通知权限需在系统设置里单独关闭）' : '网页版仅在页面打开时提醒，安装 App 才能关屏提醒', sw(S.notify.enabled, 'toggle-notify'), 'toggle-notify')}
        ${row('时辰提醒', '卯时到亥时，气血流注、当令经脉与久坐导引', sw(S.notify.shichen, 'toggle-shichen'), 'toggle-shichen')}
        ${row('节气提醒', '每个节气当天 08:00 发送养生提示', sw(S.notify.term, 'toggle-term'), 'toggle-term')}
        ${row('学习提醒', `每天 ${pad(S.notify.studyHour)}:30 提醒今日一课`, sw(S.notify.study, 'toggle-study'), 'toggle-study')}
        ${row('静音', '只显示通知，不响铃、不振动', sw(S.notify.silent, 'toggle-silent'), 'toggle-silent')}
      </div>
      <div class="set-group">
        <h3>提醒时段（05:00–21:00，夜间静默）</h3>
        <div class="hour-grid">${hourChips}</div>
      </div>
      <div class="set-group">
        <h3>通知状态</h3>
        ${row('系统权限', `<span id="perm-state">${perm}</span>；通知权限只能到系统设置里关闭`, `<button class="btn" id="perm-btn" data-act="perm">申请权限</button>`)}
        ${platform() === 'android' ? row('精确提醒', 'Android 12+ 需单独允许「闹钟和提醒」，否则锁屏会延迟；授权后也只能在系统页面关闭', `<span id="exact-state">检测中…</span><button class="btn" id="exact-btn" data-act="exact">去开启</button>`) : ''}
        ${platform() === 'android' ? row('后台运行', '国产系统的省电策略会冻结后台闹钟，到点不响。需允许「自启动」并把省电策略设为「无限制」', `<button class="btn" data-act="autostart">去设置</button>`) : ''}
        ${row('已排程', '系统里当前登记的提醒条数；改设置或升级后可重建', `<span id="pending-state">检测中…</span><button class="btn" data-act="resched">重建</button>`)}
        ${row('立即测试', '发一条测试通知，确认能收到', `<button class="btn" data-act="test">发送</button>`)}
        <p class="pane-note">到点不响多为系统限制：MIUI / 华为 / OPPO / vivo 需允许「自启动」并把省电策略设为「无限制」；Android 12+ 还要允许「闹钟和提醒」。开机或长期待机后，超过 5 分钟的旧提醒会直接丢弃、不再补发，避免一次弹出多条。</p>
      </div>
      <div class="set-group">
        <h3>学习数据</h3>
        ${row('学习进度', `已通关 ${Object.keys(S.progress.quiz).length} 课，错题 ${Object.keys(S.progress.wrong).length} 条`, `<button class="btn" data-act="clear-data">清除</button>`)}
      </div>
      <div class="set-group">
        <h3>关于与来源</h3>
        ${row('版本', `${APP_VERSION} · 循经识穴 · 经络穴位 3D 图谱`)}
        ${row('数据与模型', '坐标 Acu361（CC BY-SA 4.0）；人体与解剖分层 Z-Anatomy / BodyParts3D（CC BY-SA）；Three.js（MIT）')}
        ${row('标准参照', 'GB/T 12346-2021 经穴名称与定位；WHO 标准针灸穴位定位（2008）')}
        ${row('食疗内容', '食养原则据《中国居民膳食指南（2022）》；食药物质范围据国家卫健委目录及 2023 年第 9 号公告；食谱为家常做法')}
        ${row('许可说明', 'Acu361 / Z-Anatomy 均要求署名并相同方式共享；点「查看」看完整署名', `<button class="btn" data-act="licenses">查看</button>`)}
        <div class="license-box" id="license-box" hidden>
          <h4>Acu361 · 穴位坐标与经线</h4>
          <p>Zhang, Reese, He, Zhu（Purdue University）<br>来源：github.com/Elwyn921/Acu361<br>DOI：10.5281/zenodo.24448101<br>许可：CC BY-SA 4.0（creativecommons.org/licenses/by-sa/4.0/）</p>
          <p>本项目改动：抽取 361 个经穴及印堂、太阳的坐标，并据此追加中文释义、取穴与配伍（文字为本项目自撰）。</p>
          <h4>Z-Anatomy / BodyParts3D · 人体与解剖网格</h4>
          <p>z-anatomy.com · lifesciencedb.jp/bp3d（BodyParts3D，© DBCLS 日本）<br>许可：CC BY-SA 4.0 / CC BY-SA 2.1 JP</p>
          <p>本项目改动：网格重新打包为 GLB、合并材质，并做中文器官命名。</p>
          <h4>Three.js r128 · MIT</h4>
          <p>Copyright © 2010-2021 three.js authors。许可全文：</p>
          <pre class="license-pre">Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.</pre>
          <h4>数据许可</h4>
          <p>data/acu361 下的坐标、经线与人体网格按 CC BY-SA 4.0 提供；再分发时请保留署名、修改说明与相同许可。应用界面与文字说明为独立内容。</p>
        </div>
        ${row('隐私政策', '完整政策、权限说明与数据删除方式；可撤回同意', `<button class="btn" data-act="privacy">查看</button><button class="btn" data-act="revoke-consent">撤回</button>`)}
        ${row('APP 备案号', '工信部移动应用备案（上架前填写）', `<span class="set-beian" id="app-beian">办理中</span>`)}
        ${row('隐私', '本应用不收集、不上传任何个人数据；学习进度只保存在本机')}
        ${row('免责声明', '仅供学习参考，不构成诊疗建议；针刺、艾灸请由专业医师操作')}
        ${row('诊断', '排查问题时用：复制最近的操作 / 报错记录', `<button class="btn" data-act="diag">复制</button>`)}
      </div>
      <p class="pane-note">本应用为学习与保健参考，不构成诊疗建议；穴位定位依 GB/T 12346-2021，养生内容依《素问·四气调神大论》等传统典籍整理。针刺、艾灸等操作请由专业医师进行。</p>`;

    if (native) {
      const { LocalNotifications } = window.Capacitor.Plugins;
      LocalNotifications.checkPermissions().then(st => {
        const el = $('perm-state');
        if (el) el.textContent = st.display === 'granted' ? '已授权' : st.display === 'prompt' ? '未授权（可在系统弹窗中允许）' : '已拒绝，请到系统设置开启';
        const btn = $('perm-btn');
        if (btn) btn.textContent = st.display === 'granted' ? '系统设置' : '申请权限';
      }).catch(() => {
        const el = $('perm-state');
        if (el) el.textContent = '无法读取（请到系统设置检查）';
      });
      if (platform() === 'android') {
        LocalNotifications.checkExactNotificationSetting().then(st => {
          const el = $('exact-state');
          if (!el) return;
          const ok = st.exact_alarm === 'granted';
          el.textContent = ok ? '已授权' : '未授权（锁屏可能延迟）';
          el.classList.toggle('set-warn', !ok);
          const btn = $('exact-btn');
          if (btn) btn.textContent = ok ? '系统设置' : '去开启';
        }).catch(() => {
          const el = $('exact-state');
          if (el) el.textContent = '无法读取（Android 11 及以下无需设置）';
        });
      }
      LocalNotifications.getPending().then(p => {
        const el = $('pending-state');
        if (!el) return;
        const n = p && p.notifications ? p.notifications.length : 0;
        el.textContent = n ? `${n} 条` : (S.notify.enabled ? '0 条（点右侧重建）' : '0 条');
        el.classList.toggle('set-warn', S.notify.enabled && !n);
      }).catch(() => {
        const el = $('pending-state');
        if (el) el.textContent = '无法读取';
      });
    }
  }

  /* ---------------- 设置弹层 ----------------
     底栏不再放「设置」：顶栏 / 首页标题栏的齿轮打开弹层。
     复用 #pane-settings：打开时把它挂进弹层，关闭时放回外壳滚动区，
     这样所有 data-act / id 引用（权限状态、诊断复制等）都不用改。 */
  function openSettings() {
    const modal = $('settings-modal');
    const mount = $('settings-mount');
    const pane = $('pane-settings');
    if (!modal || !mount || !pane) return;
    renderSettings();
    pane.hidden = false;
    mount.appendChild(pane);
    modal.hidden = false;
    // 只复位弹层自己的滚动；不清底层首页 / 课程滚动位置，关闭设置后能回到原处
    mount.scrollTop = 0;
  }
  function closeSettings() {
    const modal = $('settings-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    const pane = $('pane-settings');
    const scroll = $('shell-scroll');
    if (pane && scroll) {
      scroll.appendChild(pane);
      pane.hidden = true;
    }
  }
  function settingsOpen() {
    const modal = $('settings-modal');
    return !!(modal && !modal.hidden);
  }

  /* 调试：把关键操作与网页报错写进 localStorage（xwb.debug），
     手机上可用「设置 → 关于 → 复制诊断信息」取出，不依赖 logcat */
  const DBG = [];
  function dbg(msg) {
    DBG.push(new Date().toTimeString().slice(0, 8) + ' ' + msg);
    if (DBG.length > 80) DBG.shift();
    try { localStorage.setItem('xwb.debug', DBG.join('\n')); } catch (e) { /* 忽略 */ }
  }
  window.addEventListener('error', e => dbg('ERR ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', e => dbg('REJ ' + String(e.reason).slice(0, 160)));

  /* ---------------- 覆盖层开关 ---------------- */
  const TITLES = {
    home: ['今日', '循经识穴 · 养生与学习'],
    course: ['学习课程', '每日一课 · 闯关小测'],
    settings: ['设置', '提醒与数据']
  };
  let currentTab = 'home';
  let homeStamp = '';
  function stampNow() {
    const d = new Date();
    return dayKey(d) + ':' + d.getHours();
  }
  function refreshHomeIfStale() {
    if ($('shell-view').hidden || currentTab !== 'home') return;
    const st = stampNow();
    if (st === homeStamp) return;
    homeStamp = st;
    renderHome();
  }
  function openShell(tab) {
    closeSettings();   // 设置弹层与外壳不叠：切 Tab 先收弹层
    // 图谱 Tab：先收起任何知识弹层；已经停留在图谱时保留「返回课程」入口
    if (tab === 'atlas') {
      closeKnowledgePanels();
      if ($('shell-view').hidden) return;
      clearAtlasReturn();
      return closeShell();
    }
    closeKnowledgePanels();
    clearAtlasReturn();
    currentTab = tab || 'home';
    // 从全屏 3D 进首页 / 课程 / 设置时先退出全屏，底部 Tab 才能正常铺满
    if (window.__acu && window.__acu.immersive) window.__acu.immersive(false);
    $('shell-view').hidden = false;
    document.body.classList.add('shell-open');
    markActiveTab(currentTab);
    const [h, s] = TITLES[currentTab] || TITLES.home;
    $('shell-h1').textContent = h;
    $('shell-sub').textContent = s;
    ['home', 'course', 'settings'].forEach(t => { $('pane-' + t).hidden = t !== currentTab; });
    if (currentTab === 'home') { homeStamp = stampNow(); renderHome(); }
    if (currentTab === 'course') { courseMode = 'list'; renderCourse(); }
    if (currentTab === 'settings') renderSettings();
    // 视图切换后 3D 画布尺寸会变，通知渲染器重新测量
    setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    $('shell-scroll').scrollTop = 0;
  }
  function closeShell() {
    closeSettings();
    // 外壳与知识弹层不能叠着：切回图谱时一并收起
    closeKnowledgePanels();
    $('shell-view').hidden = true;
    document.body.classList.remove('shell-open');
    window.scrollTo(0, 0);
    // 底部 Tab 常驻：图谱页时高亮「图谱」；回到 3D 时把镜头/详情复位（APP 内默认落在首页，否则会看到上次残留的状态）
    markActiveTab('atlas');
    if (!window.__shellShownOnce && window.__acu && window.__acu.resetView) window.__acu.resetView();
    window.__shellShownOnce = true;
    setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
  }

  /* 底部 Tab 高亮 */
  function markActiveTab(tab) {
    document.querySelectorAll('.shell-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.shellTab === tab));
  }

  /* 安卓返回键：优先关弹层 → 再退回图谱 → 最后才允许退出应用 */
  let lastBackAt = 0;
  function handleBack() {
    // 设置弹层在最上层：返回键先关它
    if (settingsOpen()) {
      closeSettings();
      return;
    }
    // 知识下拉菜单展开时，返回键先收起菜单
    if ([...document.querySelectorAll('.kn-menu')].some(m => !m.hidden)) {
      closeKnMenus();
      return;
    }
    // 应用内隐私政策：返回键先关闭
    const privacyModal = $('privacy-modal');
    if (privacyModal && !privacyModal.hidden) {
      privacyModal.hidden = true;
      document.body.classList.remove('consent-lock');
      return;
    }
    // 导引弹层：返回键先关
    const daoyinModal = $('daoyin-modal');
    if (daoyinModal && !daoyinModal.hidden) {
      closeDaoyin();
      return;
    }
    // 脉象波形叠在脉诊页之上：先退回脉诊，再关脉诊
    const wave = $('pulse-wave-modal');
    if (wave && !wave.hidden) {
      if (window.PULSE_UI) window.PULSE_UI.closeWave();
      return;
    }
    for (const id of ['wx-modal', 'pulse-modal', 'classics-modal', 'shiliao-modal', 'emotion-modal', 'reflex-modal']) {
      const m = $(id);
      if (m && !m.hidden) {
        if (id === 'classics-modal' && window.CLASSICS_UI) return window.CLASSICS_UI.close();
        if (id === 'pulse-modal' && window.PULSE_UI) return window.PULSE_UI.close();
        if (id === 'emotion-modal' && window.EMOTION_UI) return window.EMOTION_UI.close();
        if (id === 'reflex-modal' && window.REFLEX_UI) return window.REFLEX_UI.close();
        // 食疗：食谱详情先退回列表，再关面板
        if (id === 'shiliao-modal' && window.SHILIAO_UI) {
          if (window.SHILIAO_UI.back && window.SHILIAO_UI.back()) return;
          return window.SHILIAO_UI.close();
        }
        // 五行面板同时停止「运行演示」等状态，统一走关闭函数
        if (id === 'wx-modal') { $('wx-close').click(); return; }
      }
    }
    // 全屏经脉下拉：返回键先收面板，再退出全屏
    if (window.__acu && window.__acu.immMenuOpen && window.__acu.immMenuOpen()) {
      window.__acu.closeImmMenu();
      return;
    }
    if (document.querySelector('.app.immersive') && window.__acu && window.__acu.immersive) {
      window.__acu.immersive(false);
      return;
    }
    // 3D 上正在放「腹式呼吸 / 小周天」演示：返回键先停演示并回到五行 · 运行演示
    if (window.__acu && window.__acu.demoActive && window.__acu.demoActive()) {
      const b = $('demo-back');
      if (b) { b.click(); return; }
    }
    // 从课程 / 知识页跳过来的：返回键先回到原处，而不是直接退出
    if ($('shell-view').hidden && atlasReturn) {
      doAtlasReturn();
      return;
    }
    // 小测 → 课程详情 → 课程列表，逐层返回
    if (!$('shell-view').hidden && currentTab === 'course' && courseMode === 'quiz') {
      courseMode = 'lesson';
      renderLesson();
      $('shell-scroll').scrollTop = 0;
      return;
    }
    if (!$('shell-view').hidden && currentTab === 'course' && courseMode === 'lesson') {
      courseMode = 'list';
      renderCourse();
      $('shell-scroll').scrollTop = 0;
      return;
    }
    if (!$('shell-view').hidden && currentTab !== 'home') {
      return openShell('home');
    }
    if (!$('shell-view').hidden && currentTab === 'home') {
      // 首页 → 图谱（就停在首页的话再按一次才退出，避免误触直接杀进程）
      closeShell();
      return;
    }
    // 图谱页：先提示，2 秒内再按一次才退出（App 内才会生效，浏览器里无此插件）
    const { App } = (window.Capacitor && window.Capacitor.Plugins) || {};
    if (!App || !App.exitApp) return;
    if (Date.now() - lastBackAt < 2000) { App.exitApp(); return; }
    lastBackAt = Date.now();
    pageToast('再按一次返回键退出', '');
  }

  function openLesson(id) {
    currentLesson = C.byId[id] || C.lessonForDate(new Date());
    openShell('course');
    // openShell 会把课程页重置为列表；进入详情要在它之后再切模式
    courseMode = 'lesson';
    renderLesson();
  }

  /* ---------------- 事件委托 ---------------- */
  document.addEventListener('click', async e => {
    // 导航类点击最先处理：任何新增的拦截逻辑都不能把它们吞掉
    const nav = e.target.closest('.shell-nav-btn');
    if (nav) {
      dbg('nav ' + nav.dataset.shellTab);
      if (nav.dataset.shellTab === 'course' && atlasReturn && atlasReturn.kind === 'course') {
        return doAtlasReturn();
      }
      return openShell(nav.dataset.shellTab);
    }
    if (e.target.closest('#btn-home')) return openShell('home');
    if (e.target.closest('#shell-goto-atlas')) return closeShell();
    // 3D 页左上角的「返回课程 / 返回脉诊」
    if (e.target.closest('#atlas-return')) return doAtlasReturn();

    // 知识弹层内「切换 ▾」菜单：点空白处收起
    if (!e.target.closest('.kn-switch-wrap')) closeKnMenus();

    const knToggle = e.target.closest('[data-kn-menu]');
    if (knToggle) {
      const wrap = knToggle.closest('.kn-switch-wrap');
      const menu = wrap && wrap.querySelector('.kn-menu');
      const willOpen = !!(menu && menu.hidden);
      closeKnMenus();
      if (menu && willOpen) {
        menu.hidden = false;
        knToggle.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    const knItem = e.target.closest('[data-kn]');
    if (knItem) { openKnowledge(knItem.dataset.kn); return; }
    const knBack = e.target.closest('[data-kn-back]');
    if (knBack) { closeModalById(knBack.dataset.knBack); return; }
    const knReset = e.target.closest('[data-kn-reset]');
    if (knReset) { resetKnowledge(knReset.closest('.wx-modal')); return; }

    const el = e.target.closest('[data-act],[data-lesson],[data-hour]');
    if (!el) return;
    // 链接也能带 data-act（首次隐私弹窗里的《隐私政策》），走应用内弹层，不让页面跳走
    if (el.tagName === 'A') e.preventDefault();
    const act = el.dataset.act;
    if (act !== 'diag') dbg('act ' + (act || el.dataset.lesson || ('hour' + el.dataset.hour)));

    if (el.dataset.hour) {
      const h = +el.dataset.hour;
      S.hours[h] = !S.hours[h];
      save(); renderSettings();
      if (isNative()) Notify.rescheduleSoon();
      return;
    }
    if (el.dataset.lesson) return openLesson(el.dataset.lesson);

    switch (act) {
      case 'open-settings': return openSettings();
      case 'close-settings': return closeSettings();
      case 'diag': {
        const txt = DBG.join('\n') || '（无记录）';
        let copied = false;
        try {
          const ta = document.createElement('textarea');
          const prev = document.activeElement;
          // 必须放进 (可见的外壳内的) DOM：WebView 只允许在获得焦点的可编辑元素里复制
          const host = $('pane-settings');
          ta.value = txt;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          host.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, txt.length);
          copied = document.execCommand('copy');
          host.removeChild(ta);
          if (prev && prev.focus) prev.focus();
        } catch (e) { /* 忽略 */ }
        if (!copied && navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
        pageToast(copied ? '诊断信息已复制' : '诊断（复制失败，可截图）', txt.split('\n').slice(-3).join(' | '));
        dbg('diag copied=' + copied);
        return;
      }
      case 'privacy': {
        const modal = $('privacy-modal');
        const frame = $('privacy-frame');
        if (!modal || !frame) return;
        if (!frame.getAttribute('src') || frame.getAttribute('src') === 'about:blank') {
          frame.setAttribute('src', 'privacy.html?embed=1');
        }
        modal.hidden = false;
        document.body.classList.add('consent-lock');
        return;
      }
      case 'privacy-close': {
        const modal = $('privacy-modal');
        if (modal) modal.hidden = true;
        // 首次同意弹窗还开着时，关闭隐私政策不能解除页面锁
        const consent = $('privacy-consent');
        if (!consent || consent.hidden) document.body.classList.remove('consent-lock');
        return;
      }
      case 'revoke-consent': {
        if (!confirm('撤回同意后将退出应用，下次启动会重新询问。确定撤回？')) return;
        try { localStorage.removeItem(CONSENT_KEY); } catch (e) { /* 忽略 */ }
        showConsent();
        return;
      }
      case 'licenses': {
        const box = $('license-box');
        if (!box) return;
        box.hidden = !box.hidden;
        el.textContent = box.hidden ? '查看' : '收起';
        if (!box.hidden && box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      case 'meridian': return jumpMeridian(el.dataset.id);
      case 'point': closeDaoyin(); return jumpPoint(el.dataset.code);
      case 'daoyin': return openDaoyin(el.dataset.tab);
      case 'daoyin-close': return closeDaoyin();
      case 'shiliao': return openKnowledge('shiliao');
      case 'emotion': return openKnowledge('emotion', el.dataset.tab || 'body');
      case 'recipe': return openKnowledge('shiliao', 'recipes', { recipe: el.dataset.recipe });
      case 'course': return openLesson(C.lessonForDate(new Date()).id);
      case 'course-back': courseMode = 'list'; return renderCourse();
      case 'quiz-start': return startQuiz();
      case 'quiz-prev':
        if (quizState && quizState.i > 0) { quizState.i--; renderQuiz(); }
        return;
      case 'quiz-next':
        if (quizState) { quizState.i++; renderQuiz(); }
        return;
      case 'mark-study':
        S.progress.done[todayKey()] = currentLesson.id;
        bumpStreak();
        save(); pageToast('已记录', '今日一课已完成'); return;
      case 'theme': {
        S.theme = el.dataset.mode || 'auto';
        save();
        applyTheme(S.theme);
        renderSettings();
        return;
      }
      case 'toggle-notify': case 'toggle-shichen': case 'toggle-term': case 'toggle-study': case 'toggle-silent': {
        const map = { 'toggle-notify': 'enabled', 'toggle-shichen': 'shichen', 'toggle-term': 'term', 'toggle-study': 'study', 'toggle-silent': 'silent' };
        const key = map[act];
        const turningOn = !S.notify[key];
        // 只在用户主动开启提醒时申请通知权限；首启不申请；静音开关不需要权限
        const willSchedule = key === 'enabled' ? turningOn : (key !== 'silent' && S.notify.enabled && turningOn);
        if (willSchedule && isNative()) {
          const ok = await Notify.ensurePermission();
          if (!ok) {
            pageToast('未获得通知权限', '请在系统设置中允许通知后再开启提醒');
            renderSettings();
            return;
          }
        }
        S.notify[key] = turningOn;
        save(); renderSettings();
        if (isNative()) {
          const r = await Notify.reschedule();
          const exact = isIOS() ? 'granted' : await Notify.exactStatus();
          pageToast('提醒已更新', r.count
            ? `已排程 ${r.count} 条` + (exact === 'granted' ? '' : '（精确提醒未开启，锁屏可能延迟）')
            : '已全部关闭');
          // 排程是异步的：等取消/重建完成后再刷一次「已排程」条数
          renderSettings();
        }
        return;
      }
      case 'perm': {
        if (isNative()) {
          const { LocalNotifications } = window.Capacitor.Plugins;
          const st = await LocalNotifications.checkPermissions();
          if (st.display === 'granted') {
            const opened = await Notify.openSystemSettings('notifications');
            pageToast(opened ? '已打开系统设置' : '请手动打开系统设置',
              opened ? '在「通知」里关闭「允许通知」即可；应用内总开关只停止排程' : '设置 → 应用 → 循经识穴 → 通知');
            return;
          }
        }
        const ok = await Notify.ensurePermission();
        if (ok && isNative()) {
          const r = await Notify.reschedule();
          pageToast('已获得通知权限', `已排程 ${r.count} 条提醒`);
        } else {
          pageToast(ok ? '已获得通知权限' : '未获得通知权限', ok ? '到点会收到提醒' : '请在系统设置中允许通知');
        }
        refreshNotifyBanner();
        renderSettings();
        return;
      }
      case 'exact': {
        if (!isNative()) return pageToast('网页版', '浏览器不需要精确提醒设置');
        if (isIOS()) return pageToast('iOS 无需设置', '系统会在设定时刻直接发送本地通知');
        try {
          const opened = await Notify.openExactSetting();
          pageToast(opened ? '已打开系统设置' : '无法打开设置', opened ? '「闹钟和提醒」里关闭后再回到应用即可' : '请到系统设置 → 应用 → 特殊权限 → 闹钟和提醒');
          // 系统页面返回后 Activity 可能重建；没重建的话稍后刷新状态
          setTimeout(() => renderSettings(), 800);
        } catch (e) {
          pageToast('无法打开设置', '请到系统设置 → 应用 → 特殊权限 → 闹钟和提醒');
        }
        return;
      }
      case 'autostart': {
        if (!isNative() || isIOS()) return pageToast('无需设置', '当前平台不需要自启动设置');
        const p = window.Capacitor.Plugins.AppSettings;
        if (!p || !p.open) return pageToast('请手动设置', '系统设置 → 应用 → 循经识穴 → 省电策略');
        try {
          await p.open({ page: 'autostart' });
          pageToast('已打开设置', '允许「自启动」，并把省电策略改为「无限制」');
        } catch (e) {
          pageToast('请手动设置', '系统设置 → 应用 → 循经识穴 → 省电策略');
        }
        return;
      }
      case 'test': {
        const ok = await Notify.ensurePermission();
        if (!ok) return pageToast('没有通知权限', '请先允许通知');
        await Notify.now('循经识穴 · 测试提醒', `${A.shichenAt(new Date().getHours(), W).name}：这是一条测试提醒`, 'shichen');
        if (isNative()) pageToast('已发送', '1–2 秒后应出现在通知栏');
        return;
      }
      case 'resched': {
        if (!isNative()) return pageToast('网页版', '网页版无需排程，页面打开时会按时提醒');
        const r = await Notify.reschedule();
        const exact = isIOS() ? 'granted' : await Notify.exactStatus();
        pageToast('已重建定时', `共 ${r.count} 条` + (exact === 'granted' ? '' : '；精确提醒未开启，锁屏可能延迟'));
        renderSettings();
        return;
      }
      case 'clear-data':
        S.progress = JSON.parse(JSON.stringify(DEFAULTS.progress));
        save(); renderSettings(); pageToast('已清除', '学习进度与错题已重置');
        return;
    }
  });

  /* 小测答题 */
  document.addEventListener('click', e => {
    const btn = e.target.closest('.quiz-opt');
    if (!btn || btn.disabled || !quizState) return;
    quizState.answers[quizState.i] = +btn.dataset.pick;
    renderQuiz();
  });

  /* ---------------- 启动 ---------------- */
  let appStarted = false;

  /* WebView 整页 reload / 从隐私页返回后，原生注入的 --app-* 会丢；用上次实测值兜底 */
  function applyStoredInsets() {
    if (!isNative()) return;
    try {
      const raw = localStorage.getItem('xwb.app.insets');
      if (!raw) return;
      const i = JSON.parse(raw);
      const s = document.documentElement.style;
      ['top', 'bottom', 'left', 'right'].forEach(k => {
        if (typeof i[k] === 'number') s.setProperty('--app-' + k, i[k] + 'px');
      });
      document.documentElement.setAttribute('data-native', '1');
    } catch (e) { /* 忽略损坏的缓存 */ }
  }

  /* iOS 没有 MainActivity 注入 --app-*，用 env(safe-area-inset-*) 实测一次写进同一套变量，
     否则 data-native 下 .shell-head 会忽略刘海/灵动岛高度。安卓仍以原生注入值为准。 */
  function measureSafeAreaInsets() {
    if (!isNative()) return;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;'
      + 'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    const i = {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0
    };
    probe.remove();
    const s = document.documentElement.style;
    ['top', 'bottom', 'left', 'right'].forEach(k => s.setProperty('--app-' + k, i[k] + 'px'));
    try { localStorage.setItem('xwb.app.insets', JSON.stringify(i)); } catch (e) { /* 忽略 */ }
  }

  function boot() {
    document.documentElement.setAttribute('data-native', isNative() ? '1' : '0');
    applyStoredInsets();
    if (isIOS()) measureSafeAreaInsets();
    let consented = false;
    try { consented = localStorage.getItem(CONSENT_KEY) === '1'; } catch (e) { /* 隐私模式 */ }
    if (!consented) { showConsent(); return; }
    startApp();
  }

  /* 首启隐私同意：同意前不进首页、不初始化 3D、不申请权限 */
  function showConsent() {
    const mask = $('privacy-consent');
    if (!mask) return;
    mask.hidden = false;
    document.body.classList.add('consent-lock');
    if (mask.dataset.bound === '1') return;
    mask.dataset.bound = '1';
    mask.addEventListener('click', e => {
      const btn = e.target.closest('[data-consent]');
      if (!btn) return;
      if (btn.dataset.consent === 'agree') {
        try { localStorage.setItem(CONSENT_KEY, '1'); } catch (err) { /* 忽略 */ }
        mask.hidden = true;
        document.body.classList.remove('consent-lock');
        // 不整页 reload：否则会丢掉 MainActivity 注入的 --app-top 等安全区变量
        if (window.__acuStart) window.__acuStart();
        startApp();
        return;
      }
      // 不同意：APP 内直接退出；网页显示退出提示
      mask.hidden = true;
      document.body.classList.remove('consent-lock');
      const Cap = window.Capacitor && window.Capacitor.Plugins;
      const App = Cap && Cap.App;
      if (App && App.exitApp) { App.exitApp(); return; }
      mask.innerHTML = '<div class="consent-card"><div class="consent-seal">经</div><h2>已退出</h2><p>你可以关闭此页面。</p></div>';
      mask.hidden = false;
      document.body.classList.add('consent-lock');
    });
  }

  function startApp() {
    if (appStarted) return;
    appStarted = true;
    // 手机端默认落到首页，桌面端仍直接看 3D
    const params = new URLSearchParams(location.search);
    const view = params.get('view');
    if (view && TITLES[view]) openShell(view);
    else if (window.innerWidth <= 900) openShell('home');

    setInterval(webTick, 20000);
    setInterval(refreshHomeIfStale, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshHomeIfStale(); });
    // 手机端底部 Tab 高度实测后写进 --tab-h（3D 页面留白、外壳滚动区留白、全屏布局都用它）
    const nav = $('shell-nav');
    const measureNav = () => {
      const h = (nav && window.innerWidth <= 900) ? Math.round(nav.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty('--tab-h', h + 'px');
    };
    measureNav();
    // 记录一次布局实测值，真机上用「设置 → 诊断 → 复制」可取（排查状态栏留白）
    setTimeout(() => {
      const head = document.querySelector('.shell-head');
      dbg('layout top=' + document.documentElement.style.getPropertyValue('--app-top').trim()
        + ' pad=' + (head ? getComputedStyle(head).paddingTop : '-')
        + ' vw=' + innerWidth + ' dpr=' + devicePixelRatio);
    }, 1500);
    window.addEventListener('resize', measureNav);
    window.addEventListener('orientationchange', () => setTimeout(() => {
      if (isIOS()) measureSafeAreaInsets();
      measureNav();
    }, 250));
    if (window.ResizeObserver && nav) new ResizeObserver(measureNav).observe(nav);

    if (!isNative()) return;
    (async () => {
      try {
        const { LocalNotifications } = window.Capacitor.Plugins;
        await setupChannels();
        // 只读取权限状态，不主动申请；权限只在用户打开提醒开关时申请
        const st = await LocalNotifications.checkPermissions();
        if (st.display === 'granted') {
          const r = await Notify.reschedule();
          console.log('[notify] scheduled', r.count);
        } else {
          console.log('[notify] permission not granted (will ask on user action)');
        }
      } catch (err) { console.warn('[notify]', err); }
    })();

    const { LocalNotifications, App } = window.Capacitor.Plugins;
    // 安卓返回键 → 逐层退出（弹层 → 全屏 → 图谱 → 首页 → 再按退出）
    if (App && App.addListener) {
      App.addListener('backButton', () => handleBack());
    }
    // 点通知进入 App：学习 → 课程，节气 / 时辰 → 首页
    if (LocalNotifications) {
      LocalNotifications.addListener('localNotificationActionPerformed', ev => {
        const n = (ev && ev.notification) || {};
        // iOS 的通知对象没有 channelId，用排程 id 段兜底（900–999 为每日一课）
        const nid = +n.id;
        const study = String(n.channelId || '').indexOf('study') === 0 || (nid >= 900 && nid < 1000);
        if (study) openLesson(C.lessonForDate(new Date()).id);
        else openShell('home');
        // 一次性通知点掉一条少一条，顺手补满后续排程（iOS 64 条上限下尤其必要）
        Notify.reschedule().then(r => console.log('[notify] topped up', r.count)).catch(() => {});
      });
    }
    // 回到前台续排：距上次重建超过 12 小时，或系统把闹钟清空了（待发 0 条）就重建。
    // iOS 靠它把学习/节气通知补回 64 条额度内，安卓靠它把 14 天窗口往后滚；
    // 「待发 0 条」还能兜住强制停止 / 系统清理后闹钟全丢的情况，这是到点不提醒的常见来源。
    if (App && App.addListener) {
      App.addListener('appStateChange', st => {
        if (!st || !st.isActive || !S.notify.enabled) return;
        const anyOn = (S.notify.shichen && A.REMIND_HOURS.some(h => S.hours[h]))
          || S.notify.term || S.notify.study;
        if (!anyOn) return;
        let built = 0;
        try { built = +(localStorage.getItem('xwb.notify.builtAt') || 0); } catch (e) { /* 忽略 */ }
        const stale = Date.now() - built > 12 * 3600 * 1000;
        Notify.pendingCount().then(n => {
          // n = -1 表示读不到，此时只按时间判断
          if (!stale && n !== 0) return;
          Notify.reschedule().then(r => console.log('[notify] refreshed', r.count)).catch(() => {});
        });
      });
    }
    if (App && App.addListener) {
      App.addListener('appUrlOpen', data => {
        try {
          const u = new URL(data.url);
          const v = u.searchParams.get('view');
          if (v && TITLES[v]) openShell(v);
        } catch (e) { /* 忽略非法 URL */ }
      });
    }
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (settingsOpen()) { closeSettings(); return; }
    const rm = $('reflex-modal');
    if (rm && !rm.hidden) {
      if (window.REFLEX_UI) window.REFLEX_UI.close();
      return;
    }
    const dm = $('daoyin-modal');
    if (dm && !dm.hidden) { closeDaoyin(); return; }
    closeKnMenus();
  });

  /* 设置弹层：点遮罩关闭 */
  const settingsModal = $('settings-modal');
  if (settingsModal) {
    settingsModal.addEventListener('click', e => {
      if (e.target === settingsModal) closeSettings();
    });
  }

  bindDaoyin();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.SHELL = {
    open: openShell,
    close: closeShell,
    notify: Notify,
    settings: S,
    openKnowledge,
    setReturn: setAtlasReturn,
    clearReturn: clearReturnUnlessDemo,
    backTo,
    handleBack
  };
  window.__dbg = dbg;
})();
