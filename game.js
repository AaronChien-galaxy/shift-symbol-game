(() => {
  const $ = id => document.getElementById(id);

  // 鍵盤（美式配置）：[code, 鍵面, 上排字, 版型]
  const ROWS = [
    [['Digit1','1','!'],['Digit2','2','@'],['Digit3','3','#'],['Digit4','4','$'],['Digit5','5','%'],
     ['Digit6','6','^'],['Digit7','7','&'],['Digit8','8','*'],['Digit9','9','('],['Digit0','0',')'],
     ['Minus','-','_'],['Equal','=','+']],
    'QWERTYUIOP'.split('').map(c => ['Key'+c, c]),
    [['CapsLock','Caps Lock',null,'w']].concat('ASDFGHJKL'.split('').map(c => ['Key'+c, c]),
      [['Semicolon',';',':'],['Enter','Enter',null,'w']]),
    [['ShiftLeft','Shift',null,'w']].concat('ZXCVBNM'.split('').map(c => ['Key'+c, c]),
      [['Comma',',','<'],['Period','.','>'],['Slash','/','?'],['ShiftRight','Shift',null,'w']]),
    [['Space','',null,'sp']],
  ];
  const NAME = {'@':'小老鼠','!':'驚嘆號','#':'井字號','$':'錢字號','%':'百分比','&':'and 符號','*':'星號','(':'左括號',
    ')':'右括號','^':'小帽子','-':'減號（橫線）','_':'底線','?':'問號','/':'斜線',',':'逗號','.':'句點',':':'冒號',
    ';':'分號','+':'加號','=':'等號'};

  // 字元 → 要按哪顆鍵、要不要 Shift。⇪ 是 Caps Lock、↵ 是 Enter（free：不看 Shift）
  const MAP = {}, keyEl = {};
  const LABEL = {'⇪':'Caps Lock', '↵':'↵'};
  const kb = $('kb');
  ROWS.forEach(r => {
    const row = document.createElement('div'); row.className = 'row';
    r.forEach(([code, base, top, cls]) => {
      const k = document.createElement('div'); k.className = 'k' + (cls ? ' ' + cls : '');
      if (top) { const s = document.createElement('small'); s.textContent = top; k.appendChild(s); }
      const sp = document.createElement('span'); sp.textContent = base; k.appendChild(sp);
      keyEl[code] = k; row.appendChild(k);
      if (code.startsWith('Key')) { MAP[base.toLowerCase()] = {code, shift:false, base}; MAP[base] = {code, shift:true, base}; }
      else if (base && !/^(Shift|CapsLock|Enter)/.test(code)) {
        MAP[base] = {code, shift:false, base};
        if (top) MAP[top] = {code, shift:true, base};
      }
    });
    kb.appendChild(row);
  });
  MAP['⇪'] = {code:'CapsLock', free:true, base:'Caps Lock'};
  MAP['↵'] = {code:'Enter', free:true, base:'Enter'};

  // 進度：以學號為單位。雲端（試算表）為準，這台電腦只當快取；
  // 電腦教室有還原卡、或換一台電腦，登入後會再從雲端抓回來。訪客只存在記憶體。
  const KEY = 'shiftgame.v2.';
  const load = id => { try { return JSON.parse(localStorage.getItem(KEY + id)) || {}; } catch (e) { return {}; } };
  const save = () => { if (!uid) return; try { localStorage.setItem(KEY + uid, JSON.stringify(best)); } catch (e) {} };
  let best = {}, quizBest = null, progressReady = true;
  const setKey = (lv, s) => lv.id + '#' + s;
  const hasServer = () => typeof RECORD_URL !== 'undefined' && !!RECORD_URL;

  // 向接收端要這位同學的最佳星數：GET ?action=progress&id=30205 → {ok, best:{'warm#0':3,…}, quiz:{…}}
  function fetchProgress(id) {
    if (!hasServer()) return Promise.resolve(null);
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), 12000);
    return fetch(RECORD_URL + '?action=progress&id=' + encodeURIComponent(id), ctl ? {signal:ctl.signal} : {})
      .then(r => r.json())
      .then(j => (j && j.ok ? j : null))
      .catch(() => null)
      .finally(() => clearTimeout(timer));
  }

  // 「我的帳號」兩關：登入後向接收端要這位同學自己的 Google／教育雲帳號，拆成幾段練習。
  // 帳號只留在記憶體，不存 localStorage、不送回試算表（report 會略過 personal 關卡）。
  function fetchAccounts(id) {
    if (!hasServer()) return Promise.resolve(null);
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), 12000);
    return fetch(RECORD_URL + '?action=accounts&id=' + encodeURIComponent(id), ctl ? {signal:ctl.signal} : {})
      .then(r => r.json())
      .then(j => (j && j.ok ? j : null))
      .catch(() => null)
      .finally(() => clearTimeout(timer));
  }
  // 小老鼠前、小老鼠、後半段，最後整串；字元不在鍵盤表裡的（例如空白）先濾掉
  function accountWords(acc) {
    const a = [...String(acc || '').trim()].filter(c => MAP[c]).join('');
    if (!a) return null;
    const at = a.indexOf('@');
    const parts = at > 0 && at < a.length - 1 ? [a.slice(0, at), '@', a.slice(at + 1)] : [];
    if (parts.length) return parts.concat([a]);
    // 沒有小老鼠的（教育雲帳號）：英文、數字、整串，再練密碼會用到的 #（不放密碼本身）
    const m = /^([A-Za-z]+)(\d+)$/.exec(a);
    return (m ? [m[1], m[2]] : []).concat([a, '#', a + '#']);
  }
  function setPersonal(acc) {
    for (let k = LEVELS.length - 1; k >= 0; k--) if (LEVELS[k].personal) LEVELS.splice(k, 1);
    if (!acc) return;
    [['google', '我的 Google 帳號', '照著紙條，把自己的 Google 帳號分段練熟。'],
     ['openid', '我的教育雲帳號', '照著紙條，把自己的教育雲帳號分段練熟。']].forEach(([key, title, desc]) => {
      const w = accountWords(acc[key]);
      if (w) LEVELS.push({id:'acct-' + key, title, desc, personal:true,
        tip:'先看黃色的鍵，慢慢打；打完對一下紙條。', make:() => w.slice()});
    });
  }

  function setFoot(t) { $('foot').textContent = t; }

  function buildMenu() {
    const g = $('grid'); g.innerHTML = '';
    if (typeof TEST !== 'undefined') {
      const card = document.createElement('div'); card.className = 'lv quiz';
      const mkSpan = (cls, t) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; card.appendChild(s); };
      mkSpan('n', '測驗');
      mkSpan('t', TEST.title);
      mkSpan('d', TEST.desc);
      if (quizBest) mkSpan('d', '你的最好紀錄：答對 ' + quizBest.items + ' 題');
      const row = document.createElement('div'); row.className = 'sets';
      const b = document.createElement('button');
      b.textContent = progressReady ? '開始挑戰（' + TEST.minutes + ' 分鐘）' : '正在讀取你的程度…';
      b.disabled = !progressReady;
      b.onclick = () => start(-1);
      row.appendChild(b); card.appendChild(row); g.appendChild(card);
    }
    const rec = recommend();
    LEVELS.forEach((lv, i) => {
      const card = document.createElement('div'); card.className = 'lv' + (i === rec.li ? ' rec' : '');
      const mkSpan = (cls, t) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; card.appendChild(s); };
      if (i === rec.li) mkSpan('badge', '👉 建議先練這關');
      mkSpan('n', lv.personal ? '我的帳號' : '第 ' + (i + 1) + ' 關');
      mkSpan('t', lv.title);
      mkSpan('d', lv.desc);
      const row = document.createElement('div'); row.className = 'sets';
      const count = lv.sets ? lv.sets.length : 1;
      for (let s = 0; s < count; s++) {
        const n = best[setKey(lv, s)] || 0;
        const b = document.createElement('button');
        if (i === rec.li && s === rec.si) b.className = 'recset';
        b.textContent = (lv.sets ? '第 ' + (s + 1) + ' 組' : '開始') + '　' + '★'.repeat(n) + '☆'.repeat(3 - n);
        b.onclick = () => start(i, s);
        row.appendChild(b);
      }
      card.appendChild(row);
      g.appendChild(card);
    });
  }

  // 建議先練哪一關：照關卡順序，第一個「還沒有任何一組拿到 2 星」的關卡；
  // 該關裡建議第一個還沒 2 星的組。全部都過了就建議「綜合挑戰」。
  function recommend() {
    for (let i = 0; i < LEVELS.length; i++) {
      const lv = LEVELS[i];
      if (!lv.sets) break;
      const stars = lv.sets.map((_, s) => best[setKey(lv, s)] || 0);
      if (!stars.some(n => n >= 2)) return {li:i, si:Math.max(0, stars.findIndex(n => n < 2))};
    }
    const mix = LEVELS.findIndex(lv => lv.id === 'mix');
    return {li:mix < 0 ? LEVELS.length - 1 : mix, si:0};
  }
  function scrollToRec() {
    const el = document.querySelector('.lv.rec');
    if (el && el.getBoundingClientRect().top > window.innerHeight * .6) el.scrollIntoView({block:'center', behavior:'smooth'});
  }

  // 遊戲狀態：units[題][字]，'[Caps]' 這種題目只有一個單位 ⇪
  let li = 0, si = 0, words = [], units = [], qi = 0, ci = 0, mistakes = 0, totalChars = 0;
  let locked = false, shiftHeld = false, capsOn = false, playing = false;
  let uid = null, attempt = null;   // uid：登入的 5 碼號碼；null 代表訪客不記錄
  const msg = $('msg');
  const say = (t, c) => { msg.textContent = t; msg.className = 'msg ' + (c || ''); };
  const toUnits = w => w === '[Caps]' ? ['⇪'] : [...w];

  function beep(f, d) {
    if (!$('snd').checked) return;
    try {
      const a = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = f; g.gain.value = .07; o.connect(g); g.connect(a.destination);
      o.start(); o.stop(a.currentTime + d);
    } catch (e) {}
  }

  // 把這一組的結果送到試算表。no-cors＋text/plain 不會觸發預檢，頁面關閉時也能送（keepalive）
  function send(d) {
    if (!uid || typeof RECORD_URL === 'undefined' || !RECORD_URL) return;
    try { fetch(RECORD_URL, {method:'POST', mode:'no-cors', keepalive:true, headers:{'Content-Type':'text/plain'}, body:JSON.stringify(d)}); } catch (e) {}
  }
  // li = -1 代表正在考「五分鐘打字挑戰」
  const QUIZ = typeof TEST !== 'undefined' ? {id:TEST.id, title:TEST.title, quiz:true} : null;
  const cur = () => (li < 0 ? QUIZ : LEVELS[li]);
  const elapsed = () => Math.round((Date.now() - attempt.t0) / 1000);
  // 正確率：打對的字數 ÷（打對＋按錯）
  const accuracy = typed => (typed + mistakes ? Math.round(typed / (typed + mistakes) * 100) : 0);
  const typedSoFar = () => units.slice(0, qi).reduce((n, u) => n + u.length, 0) + ci;

  // ===== 適性測驗 =====
  // 程度＝關卡順序（有固定題組的關卡，第 1～12 關）。題庫直接用各關題目，去掉單獨按 Caps Lock 的題。
  const TIERS = LEVELS.map((lv, i) => ({i, lv, pool:lv.sets ? [].concat(...lv.sets).filter(w => w !== '[Caps]') : []}))
    .filter(t => t.pool.length);
  let ad = null;
  // 起點：練習紀錄裡拿過 2 星以上的最高關；沒紀錄就從第 1 關開始
  function startTier() {
    let s = 0;
    TIERS.forEach((t, k) => {
      const n = t.lv.sets.length;
      for (let x = 0; x < n; x++) if ((best[setKey(t.lv, x)] || 0) >= 2) s = k;
    });
    return s;
  }
  const rnd = n => Math.floor(Math.random() * n);
  // 出題：55% 目前程度、30% 前兩關、15% 更早的關卡（複習＋混合各項練習）
  function nextItem() {
    const t = ad.tier;
    let k = t;
    const r = Math.random();
    if (r >= .55 && t > 0) k = r < .85 || t < 3 ? Math.max(0, t - 1 - rnd(2)) : rnd(t - 2);
    const pool = TIERS[k].pool;
    let w;
    for (let tries = 0; tries < 8; tries++) { w = pool[rnd(pool.length)]; if (ad.recent.indexOf(w) < 0) break; }
    ad.recent.push(w); if (ad.recent.length > 6) ad.recent.shift();
    ad.itemTier.push(k);
    ad.itemStart = Date.now(); ad.itemMistakes = 0;
    return w;
  }
  function failTier(k) {
    const name = TIERS[k].lv.title;
    ad.fails[name] = (ad.fails[name] || 0) + 1;
    ad.tier = Math.max(0, ad.tier - 1); ad.streak = 0;
  }
  // 一題結束：乾淨答對目前程度的題 2 次 → 往上一關；按錯很多 → 往下一關
  function itemDone(len) {
    const k = ad.itemTier[qi];
    ad.solved++; ad.chars += len;
    ad.score += Math.round(len * (1 + k * .25));
    if (ad.itemMistakes >= Math.max(2, Math.ceil(len * .3))) failTier(k);
    else if (ad.itemMistakes === 0 && k === ad.tier) {
      if (++ad.streak >= 2) { ad.tier = Math.min(TIERS.length - 1, ad.tier + 1); ad.streak = 0; }
    }
    ad.maxTier = Math.max(ad.maxTier, ad.tier);
  }
  function pushNext() { units.push(toUnits(nextItem())); }
  function skipItem() {
    if (!playing || !ad || locked) return;
    ad.skipped++;
    failTier(ad.itemTier[qi]);
    units[qi] = units[qi].slice(0, ci);   // 沒打完的部分不算
    qi++; ci = 0; pushNext(); say(''); render();
  }
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function quizTick() {
    if (!playing || !ad) return;
    const left = TEST.minutes * 60 - elapsed();
    $('clock').textContent = '剩 ' + fmt(Math.max(0, left));
    $('clock').classList.toggle('low', left <= 60);
    $('skip').hidden = locked || (Date.now() - ad.itemStart) / 1000 < TEST.skipAfter;
    if (left <= 0) finishLevel();
  }

  function report(done, stars) {
    if (!attempt || attempt.sent) return;
    attempt.sent = true;
    const lv = cur();
    if (lv.personal) return;   // 個人帳號關：不記錄、不送出
    const d = {id:uid, level:lv.id, title:lv.title, set:si, done, mistakes, stars:stars || 0,
          seconds:elapsed(), progress:qi + '/' + units.length,
          mode:lv.quiz ? 'adaptive' : 'practice', accuracy:accuracy(lv.quiz ? ad.chars : done ? totalChars : typedSoFar())};
    if (lv.quiz) Object.assign(d, {items:ad.solved, chars:ad.chars, skipped:ad.skipped, score:ad.score,
      startLevel:TIERS[ad.startTier].lv.title, maxLevel:TIERS[ad.maxTier].lv.title, endLevel:TIERS[ad.tier].lv.title,
      weak:Object.keys(ad.fails).sort((a, b) => ad.fails[b] - ad.fails[a]).join('、')});
    send(d);
  }
  // 中途離開（回選單、Esc、關網頁）：打過至少一個鍵才算一筆「未完成」
  function abandon() {
    if (playing && attempt && !attempt.sent && (qi > 0 || ci > 0 || mistakes > 0)) report(false, 0);
  }

  function start(i, s = 0) {
    abandon();
    li = i; si = s; const lv = cur();
    attempt = {t0:Date.now(), sent:false};
    $('play').classList.toggle('testing', !!lv.quiz);
    clearInterval(start.tick);
    $('clock').textContent = ''; $('skip').hidden = true;
    qi = 0; ci = 0; mistakes = 0; locked = false; playing = true;
    if (lv.quiz) {
      const st = startTier();
      ad = {tier:st, startTier:st, maxTier:st, streak:0, solved:0, chars:0, skipped:0, score:0,
            fails:{}, recent:[], itemTier:[], itemStart:Date.now(), itemMistakes:0};
      units = []; pushNext(); totalChars = 0;
      start.tick = setInterval(quizTick, 250);
    } else {
      ad = null;
      words = lv.make ? lv.make() : lv.sets[s].slice();
      units = words.map(toUnits);
      totalChars = units.reduce((n, u) => n + u.length, 0);
    }
    $('menu').hidden = true; $('play').hidden = false; $('ov').classList.remove('show');
    $('ttl').textContent = lv.quiz || lv.personal ? lv.title : '第 ' + (i + 1) + ' 關　' + lv.title + (lv.sets ? '　第 ' + (s + 1) + ' 組' : '');
    $('tip').textContent = lv.tip || '';
    say('');
    render();
  }

  function describe(ch) {
    const t = MAP[ch]; if (!t) return '';
    if (ch === '⇪') return '按一下 Caps Lock（在 A 的左邊）→ 燈會亮或熄';
    if (ch === '↵') return 'Enter（右手小指）→ 確定、換行';
    if (/[A-Z]/.test(ch)) return '大寫 ' + ch + '　→　Shift + ' + ch + '，或 Caps Lock 亮著時直接按';
    if (/[a-z]/.test(ch)) return '小寫 ' + ch + '　→　直接按';
    if (/[0-9]/.test(ch)) return '數字 ' + ch + '　→　直接按';
    return (NAME[ch] || '') + ' ' + ch + '　→　' + (t.shift ? 'Shift + ' + t.base : '直接按');
  }

  function render() {
    const u = units[qi];
    const el = $('word'); el.innerHTML = '';
    el.style.fontSize = (u.length === 1 ? (u[0] === '⇪' ? 80 : 150) : u.length <= 6 ? 100 : u.length <= 12 ? 72 : 52) + 'px';
    u.forEach((c, k) => {
      const s = document.createElement('span');
      s.className = 'ch ' + (k < ci ? 'done' : k === ci ? 'cur' : 'todo'); s.textContent = LABEL[c] || c; el.appendChild(s);
    });
    $('count').textContent = ad ? '已經答對 ' + ad.solved + ' 題' : '第 ' + (qi + 1) + ' / ' + units.length + ' 題';
    $('desc').textContent = describe(u[ci]);
    paint();
  }

  function paint() {
    Object.values(keyEl).forEach(k => k.classList.remove('target', 'shiftneed'));
    const t = MAP[units[qi][ci]];
    if (t) {
      keyEl[t.code].classList.add('target');
      if (t.shift && !shiftHeld) { keyEl.ShiftLeft.classList.add('shiftneed'); keyEl.ShiftRight.classList.add('shiftneed'); }
    }
    keyEl.ShiftLeft.classList.toggle('shiftdown', shiftHeld);
    keyEl.ShiftRight.classList.toggle('shiftdown', shiftHeld);
    keyEl.CapsLock.classList.toggle('lockon', capsOn);
  }

  function syncCaps(e) {
    if (e.getModifierState) capsOn = e.getModifierState('CapsLock');
    // 挑戰中：這題有小寫字母時才提醒（整串大寫的題目本來就可以開 Caps Lock）
    const needLower = !ad || (units[qi] && /[a-z]/.test(units[qi].join('')));
    $('caps').hidden = !(playing && capsOn && !cur().caps && needLower);
    if (playing) keyEl.CapsLock.classList.toggle('lockon', capsOn);
  }

  function finishQuiz() {
    $('skip').hidden = true; $('clock').classList.remove('low');
    const acc = accuracy(ad.chars);
    const stars = acc >= 90 ? 3 : acc >= 70 ? 2 : 1;
    report(true, stars);
    if (!quizBest || ad.solved > quizBest.items) {
      quizBest = {items:ad.solved, score:ad.score};
      if (uid) try { localStorage.setItem(KEY + uid + '.quiz2', JSON.stringify(quizBest)); } catch (e) {}
    }
    const c = $('card'); c.innerHTML = '';
    const add = (tag, t, cls) => { const x = document.createElement(tag); x.textContent = t; if (cls) x.className = cls; c.appendChild(x); return x; };
    add('h2', '時間到！');
    add('p', '你答對了 ' + ad.solved + ' 題，打了 ' + ad.chars + ' 個字', 'big');
    add('p', '正確率 ' + acc + '%（按錯 ' + mistakes + ' 次' + (ad.skipped ? '，跳過 ' + ad.skipped + ' 題' : '') + '）');
    add('p', '最高挑戰到：' + TIERS[ad.maxTier].lv.title);
    add('p', uid ? '成績已經送給老師（' + uid + '）' : '訪客模式，成績沒有送出', 'small');
    const bt = document.createElement('div'); bt.className = 'btns';
    const b = document.createElement('button'); b.textContent = '回選單'; b.onclick = toMenu; bt.appendChild(b);
    c.appendChild(bt);
    $('ov').classList.add('show');
    b.focus();
  }

  function finishLevel() {
    playing = false;
    clearInterval(start.tick);
    if (cur().quiz) { finishQuiz(); return; }
    const lv = LEVELS[li];
    const stars = mistakes <= totalChars * .2 ? 3 : mistakes <= totalChars * .6 ? 2 : 1;
    const key = setKey(lv, si);
    if (stars > (best[key] || 0)) { best[key] = stars; save(); }
    report(true, stars);
    const hasNextSet = !!lv.sets && si < lv.sets.length - 1;
    const hasNextLevel = li < LEVELS.length - 1;
    const c = $('card'); c.innerHTML = '';
    const h = document.createElement('h2'); h.textContent = '這一關過了！';
    const s = document.createElement('div'); s.className = 'st'; s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const p = document.createElement('p'); p.textContent = '按錯 ' + mistakes + ' 次';
    const bt = document.createElement('div'); bt.className = 'btns';
    const mk = (t, cls, fn) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = fn; bt.appendChild(b); return b; };
    mk('回選單', 'alt', toMenu);
    mk(lv.sets ? '再玩這一組' : '再玩一次', 'alt', () => start(li, si));
    if (hasNextSet) mk('下一組', hasNextLevel ? 'alt' : '', () => start(li, si + 1));
    if (hasNextLevel) mk('下一關', '', () => start(li + 1));
    c.append(h, s, p, bt);
    $('ov').classList.add('show');
    bt.lastChild.focus();
  }

  function toMenu() { abandon(); ad = null; $('skip').hidden = true; playing = false; clearInterval(start.tick); $('play').classList.remove('testing'); $('caps').hidden = true; $('ov').classList.remove('show'); $('play').hidden = true; $('menu').hidden = false; buildMenu(); }

  // 右邊數字鍵盤：換算成主鍵盤上對應的鍵（* 和 + 在數字鍵盤上不用 Shift）
  const NUMPAD = {NumpadDecimal:['Period',0], NumpadSubtract:['Minus',0], NumpadDivide:['Slash',0],
    NumpadMultiply:['Digit8',1], NumpadAdd:['Equal',1], NumpadEnter:['Enter',0]};
  function norm(e) {
    const m = /^Numpad(\d)$/.exec(e.code);
    if (m) return {code:'Digit' + m[1], shift:!!e.shiftKey};
    const n = NUMPAD[e.code];
    if (n) return {code:n[0], shift:n[1] ? true : !!e.shiftKey};
    return {code:e.code, shift:!!e.shiftKey};
  }

  // 按對鍵之後，判斷大小寫／Shift 對不對；回傳 null 代表正確，否則是提示文字
  function judge(p, t, ch) {
    if (t.free) return null;
    if (/[A-Za-z]/.test(ch)) {
      const upper = p.shift !== capsOn;   // Shift 和 Caps Lock 各自反轉一次大小寫
      const want = /[A-Z]/.test(ch);
      if (upper === want) return null;
      if (want) {
        if (capsOn) return '大寫鎖定亮著，Shift 會變小寫。先按 Caps Lock 把它關掉';
        return cur().caps ? '先按 Caps Lock，燈亮了再打（按住 Shift 也可以）' : '要先按住 Shift 不放，再按這顆喔';
      }
      return capsOn ? '大寫鎖定亮著，先按 Caps Lock 把它關掉' : '這個字不用 Shift，直接按就好';
    }
    if (p.shift === t.shift) return null;
    return t.shift ? '要先按住 Shift 不放，再按這顆喔' : '這個字不用 Shift，直接按就好';
  }

  window.addEventListener('keydown', e => {
    syncCaps(e);
    if (e.ctrlKey || e.altKey || e.metaKey || /^F\d+$/.test(e.code)) return;
    if (!playing) {
      if ($('ov').classList.contains('show') && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) {
        e.preventDefault(); document.querySelector('#card .btns button:last-child').click();
      }
      return;
    }
    e.preventDefault();
    if (e.code === 'Escape') { if (!ad) toMenu(); return; }   // 挑戰中不讓 Esc 誤觸離開
    const p = norm(e);
    const el = keyEl[p.code]; if (el) el.classList.add('down');
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { shiftHeld = true; paint(); return; }
    if (e.repeat || locked) return;
    const ch = units[qi][ci], t = MAP[ch];
    if (p.code !== t.code) {
      // 不是目標鍵：Enter、Caps Lock、Backspace、Tab、空白按了不算錯
      if (/^(Enter|CapsLock|Backspace|Tab|Space)$/.test(p.code)) return;
      mistakes++; if (ad) ad.itemMistakes++;
      beep(220, .2); say(ad ? '按錯了，再試一次' : '再找找看，黃色的那一顆', 'hint'); return;
    }
    const bad = judge(p, t, ch);
    if (bad) { mistakes++; if (ad) ad.itemMistakes++; beep(220, .2); say(ad ? '按錯了，再試一次' : bad, 'hint'); return; }
    say(''); ci++; beep(660, .08);
    if (ci >= units[qi].length) {
      locked = true; say('答對了！', 'good'); beep(880, .15);
      $('word').querySelectorAll('.ch').forEach(s => { s.className = 'ch done'; });
      if (ad) {
        // 挑戰模式：算分、調整程度、接著出下一題（停頓短一點，多打幾題）
        itemDone(units[qi].length);
        setTimeout(() => { if (!playing) return; qi++; ci = 0; locked = false; pushNext(); say(''); render(); }, 350);
      } else {
        setTimeout(() => { qi++; ci = 0; locked = false; if (qi >= units.length) finishLevel(); else { say(''); render(); } }, 700);
      }
    } else render();
  });
  window.addEventListener('keyup', e => {
    syncCaps(e);
    const el = keyEl[norm(e).code]; if (el) el.classList.remove('down');
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { shiftHeld = e.shiftKey; if (playing) paint(); }
  });
  window.addEventListener('blur', () => {
    shiftHeld = false; Object.values(keyEl).forEach(k => k.classList.remove('down')); if (playing) paint();
  });

  // 登入：班級 3 碼＋座號 2 碼。不記住，避免共用電腦記到上一位同學
  function showLogin() {
    uid = null; $('menu').hidden = true; $('play').hidden = true; $('login').hidden = false;
    $('sid').value = ''; $('loginMsg').textContent = ''; $('sid').focus();
  }
  function enter(id) {
    uid = id; $('login').hidden = true; $('menu').hidden = false;
    $('whoTxt').textContent = id ? '目前登入：' + id : '訪客（不記錄成績）';
    best = id ? load(id) : {};
    quizBest = null;
    setPersonal(null);
    if (id) fetchAccounts(id).then(j => {
      if (uid !== id || !j) return;
      setPersonal(j);
      if (!playing) buildMenu();
    });
    if (id) try { quizBest = JSON.parse(localStorage.getItem(KEY + id + '.quiz2')); } catch (e) {}
    // 挑戰的起點要看雲端紀錄，讀完（或讀不到）才能開始
    progressReady = !id || !hasServer();
    buildMenu();
    if (!id) { setFoot('訪客模式：星星只到關掉網頁為止，也不會送給老師。'); return; }
    if (!hasServer()) { setFoot('進度存在這台電腦。'); return; }
    setFoot('正在讀取你之前的進度…');
    fetchProgress(id).then(j => {
      if (uid !== id) return;   // 讀到一半換人了
      progressReady = true;
      if (!j) {
        setFoot('讀不到之前的進度（可能網路不穩），先從這台電腦的紀錄開始；成績還是會送給老師。');
      } else {
        Object.entries(j.best || {}).forEach(([k, v]) => { if (v > (best[k] || 0)) best[k] = v; });
        save();
        const q = j.quiz;
        if (q && (!quizBest || q.items > quizBest.items)) quizBest = q;
        setFoot('進度跟著號碼走：換電腦、重開機，只要輸入一樣的號碼，星星都還在。');
      }
      if (!playing) { buildMenu(); scrollToRec(); }
    });
  }
  $('lf').onsubmit = e => {
    e.preventDefault();
    const v = $('sid').value.trim();
    if (!/^\d{5}$/.test(v)) { $('loginMsg').textContent = '要打 5 個數字喔，例如 5 號打 13105'; return; }
    enter(v);
  };
  $('sid').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
  $('guest').onclick = () => enter(null);
  $('logout').onclick = showLogin;
  window.addEventListener('pagehide', abandon);

  $('back').onclick = () => { if (ad && playing && !confirm('挑戰還沒結束，確定要離開嗎？')) return; toMenu(); };
  $('skip').onclick = () => { skipItem(); $('skip').blur(); };
  $('showhint').onchange = e => $('play').classList.toggle('nohint', !e.target.checked);
  showLogin();
})();
