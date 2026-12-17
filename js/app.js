/**
 * 3Dワールドメーカー (3DWM) v1.2 - アプリコントローラ・セリフUI・2D画面連携・効果音
 */
(function (global) {
  'use strict';

  const WM = global.WM3D;
  const SAVE_KEY = 'wm3d_saved_world_v1';
  const THEME_KEY = 'wm3d_ui_theme_v1';

  const SKY_PRESETS = {
    night:  { topColor: '#0b132b', midColor: '#1b2a4a', bottomColor: '#0f172a', showStars: true },
    day:    { topColor: '#1d4ed8', midColor: '#38bdf8', bottomColor: '#bae6fd', showStars: false },
    sunset: { topColor: '#4c1d95', midColor: '#db2777', bottomColor: '#fb923c', showStars: true },
    cyber:  { topColor: '#09001a', midColor: '#2e1065', bottomColor: '#06b6d4', showStars: true },
    lava:   { topColor: '#1c0505', midColor: '#7f1d1d', bottomColor: '#ea580c', showStars: false },
    white:  { topColor: '#e2e8f0', midColor: '#f8fafc', bottomColor: '#cbd5e1', showStars: false }
  };

  class SoundFX {
    constructor() { this.ctx = null; }
    _ensure() {
      if (typeof window === 'undefined') return null;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (e) { return null; }
    }
    tone(freq, dur, type, vol, toFreq) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (toFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), now + dur);
      g.gain.setValueAtTime(vol || 0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }
    play(kind) {
      if (kind === 'place') this.tone(420, 0.06, 'triangle', 0.05, 580);
      else if (kind === 'hit') this.tone(180, 0.07, 'square', 0.05, 110);
      else if (kind === 'boom') this.tone(150, 0.14, 'sawtooth', 0.06, 55);
      else if (kind === 'coin') this.tone(660, 0.1, 'sine', 0.06, 990);
      else if (kind === 'powerup') { this.tone(440, 0.09, 'triangle', 0.06); setTimeout(() => this.tone(660, 0.12, 'triangle', 0.07), 70); }
      else if (kind === 'goal') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.08), i * 85));
      else this.tone(520, 0.05, 'sine', 0.04);
    }
  }

  function init3DWM() {
    const sfx = new SoundFX();
    const world = new WM.WorldData();
    world.loadPresetAthletic();

    const canvas = document.getElementById('worldCanvas');
    const createSidebar = document.getElementById('createSidebar');
    const playHud = document.getElementById('playHud');
    const hudStatsGroup = document.getElementById('hudStatsGroup');
    const hudHp = document.getElementById('hudHp');
    const hudPower = document.getElementById('hudPower');
    const hudStatuses = document.getElementById('hudStatuses');
    const hudVars = document.getElementById('hudVars');
    const invHotbar = document.getElementById('invHotbar');
    const imageOverlayLayer = document.getElementById('imageOverlayLayer');
    const inpSkyBgImage = document.getElementById('inpSkyBgImage');
    const btnClearSkyBgImage = document.getElementById('btnClearSkyBgImage');
    const selDefaultShape = document.getElementById('selDefaultShape');
    const selDefaultSize = document.getElementById('selDefaultSize');
    const selWorldType = document.getElementById('selWorldType');
    const selPlayerType = document.getElementById('selPlayerType');
    const msgBanner = document.getElementById('msgBanner');
    const btnModeCreate = document.getElementById('btnModeCreate');
    const btnModePlay = document.getElementById('btnModePlay');
    const presetSelect = document.getElementById('presetSelect');
    const btnSaveWorld = document.getElementById('btnSaveWorld');
    const btnLoadWorld = document.getElementById('btnLoadWorld');
    const btnExportJson = document.getElementById('btnExportJson');
    const inpImportJson = document.getElementById('inpImportJson');
    const btnAppearance = document.getElementById('btnAppearance');
    const appearanceModal = document.getElementById('appearanceModal');
    const btnCloseAppearance = document.getElementById('btnCloseAppearance');
    const inpThemeAccent = document.getElementById('inpThemeAccent');
    const inpSkyTop = document.getElementById('inpSkyTop');
    const inpSkyMid = document.getElementById('inpSkyMid');
    const inpSkyBot = document.getElementById('inpSkyBot');
    const chkSkyStars = document.getElementById('chkSkyStars');
    const btnOpenWp = document.getElementById('btnOpenWp');
    const btnUndo = document.getElementById('btnUndo');
    const toolBtns = document.querySelectorAll('.tool-btn');

    const copyBanner = document.getElementById('copyBanner');
    const copyInfo = document.getElementById('copyInfo');
    const btnClearCopy = document.getElementById('btnClearCopy');

    // セリフオーバーレイDOM
    const dialogOverlay = document.getElementById('dialogOverlay');
    const dialogBox = document.getElementById('dialogBox');
    const dialogPortrait = document.getElementById('dialogPortrait');
    const dialogSpeaker = document.getElementById('dialogSpeaker');
    const dialogText = document.getElementById('dialogText');

    let msgTimer = null;
    let engine = null;
    let dialogOnDone = null;

    function showMessage(text) {
      if (!msgBanner || !text) return;
      msgBanner.textContent = text;
      msgBanner.classList.remove('hidden');
      if (msgTimer) clearTimeout(msgTimer);
      msgTimer = setTimeout(() => msgBanner.classList.add('hidden'), 2600);
    }

    function showDialog(cfg, onDone) {
      if (!dialogOverlay || !dialogBox) {
        if (typeof onDone === 'function') onDone();
        return;
      }
      if (engine) engine.isModalOpen = true;
      dialogBox.style.borderColor = cfg.borderColor || '#facc15';
      dialogBox.style.backgroundColor = cfg.bgColor || '#0f172a';
      if (dialogPortrait) {
        if (cfg.portraitData) { dialogPortrait.src = cfg.portraitData; dialogPortrait.classList.remove('hidden'); }
        else { dialogPortrait.classList.add('hidden'); }
      }
      dialogSpeaker.style.color = cfg.borderColor || '#facc15';
      dialogSpeaker.textContent = cfg.speaker || '';
      dialogSpeaker.style.display = cfg.speaker ? 'block' : 'none';
      dialogText.style.color = cfg.textColor || '#ffffff';
      dialogText.style.fontSize = `${cfg.fontSize || 18}px`;
      dialogText.style.fontFamily = cfg.fontFamily || 'sans-serif';
      dialogText.textContent = cfg.text || '';
      dialogOnDone = onDone;
      dialogOverlay.classList.remove('hidden');
      sfx.play('click');
    }

    function closeDialog() {
      if (!dialogOverlay || dialogOverlay.classList.contains('hidden')) return;
      dialogOverlay.classList.add('hidden');
      if (engine) engine.isModalOpen = false;
      const cb = dialogOnDone;
      dialogOnDone = null;
      if (typeof cb === 'function') cb();
    }

    if (dialogOverlay) {
      dialogOverlay.addEventListener('click', closeDialog);
    }
    window.addEventListener('keydown', (e) => {
      if (dialogOverlay && !dialogOverlay.classList.contains('hidden')) {
        if (e.key === 'Enter' || e.code === 'Space' || e.key === 'Escape') {
          e.preventDefault();
          closeDialog();
        }
      }
    });

    // Scratch風 2Dプログラムエディタ＆プレイ時ランタイム
    const screen2dEditor = new WM.Screen2DEditor({
      modal: document.getElementById('screen2dEditorModal'),
      titleInput: document.getElementById('s2dTitleInput'),
      bgInput: document.getElementById('s2dBgInput'),
      spriteList: document.getElementById('s2dSpriteList'),
      spriteProps: document.getElementById('s2dSpriteProps'),
      scriptArea: document.getElementById('s2dScriptArea'),
      canvas: document.getElementById('s2dEditCanvas'),
      btnAddSprite: document.getElementById('btnS2dAddSp'),
      btnDelSprite: document.getElementById('btnS2dDelSp'),
      btnTplShop: document.getElementById('btnS2dTplShop'),
      btnTplGame: document.getElementById('btnS2dTplGame'),
      btnTest: document.getElementById('btnS2dTest'),
      btnSave: document.getElementById('btnS2dSave'),
      btnCancel: document.getElementById('btnS2dCancel'),
      onTestPlay: (testData) => {
        // 2Dエディタ内からその場ですぐテスト実行できる仮ランタイム
        let testPower = 1;
        let testHp = 10;
        const testVars = { coin: 10 };
        const testInv = [];
        const testRt = {
          getPower: () => testPower,
          setPower: (v) => { testPower = Math.max(1, v); },
          getVar: (k) => testVars[k] ?? 0,
          getAllVars: () => ({ ...testVars }),
          setVar: (k, v) => { testVars[k] = v; },
          healPlayer: (a) => { testHp = Math.min(10, testHp + a); },
          giveItem: (n, ic, c) => { testInv.push({ name: n, icon: ic, count: c }); showMessage(`(テスト) 🎒 ${ic || '🎒'}${n}×${c} 入手！`); },
          hasItem: (n, c) => testInv.some((i) => i.name === n && i.count >= (c || 1)),
          showMessage: (m) => showMessage(`(テスト) ${m}`),
          playSound: (k) => sfx.play(k)
        };
        screen2dPlayer.open(testData, testRt);
      }
    });

    const screen2dPlayer = new WM.Screen2DPlayer({
      modal: document.getElementById('screen2dPlayModal'),
      title: document.getElementById('s2dPlayTitle'),
      hud: document.getElementById('s2dPlayHud'),
      canvas: document.getElementById('s2dPlayCanvas'),
      btnClose: document.getElementById('btnS2dPlayClose')
    });

    const progEditor = new WM.ProgramEditor({
      modal: document.getElementById('programModal'),
      title: document.getElementById('progTitle'),
      basicBar: document.getElementById('basicSettingsBar'),
      wpVarBar: document.getElementById('wpVarBar'),
      wpVarList: document.getElementById('wpVarList'),
      inpWpVarName: document.getElementById('inpWpVarName'),
      selWpVarType: document.getElementById('selWpVarType'),
      inpWpVarInit: document.getElementById('inpWpVarInit'),
      chkWpVarVis: document.getElementById('chkWpVarVis'),
      btnWpAddVar: document.getElementById('btnWpAddVar'),
      hpInput: document.getElementById('inpBlockHp'),
      unbreakableChk: document.getElementById('chkUnbreakable'),
      colorInput: document.getElementById('inpBlockColor'),
      sizeInput: document.getElementById('inpBlockSize'),
      shapeSelect: document.getElementById('selBlockShape'),
      lightInput: document.getElementById('inpBlockLight'),
      catTabs: document.getElementById('progCatTabs'),
      palette: document.getElementById('progPalette'),
      canvas: document.getElementById('progCanvas'),
      nodeModal: document.getElementById('nodeSettingsModal'),
      nodeModalTitle: document.getElementById('nodeModalTitle'),
      nodeModalDesc: document.getElementById('nodeModalDesc'),
      nodeInspector: document.getElementById('progNodeInspector'),
      btnCloseNodeModal: document.getElementById('btnCloseNodeModal'),
      btnDeleteNodeModal: document.getElementById('btnDeleteNodeModal'),
      btnSaveClose: document.getElementById('btnProgSave'),
      btnCancel: document.getElementById('btnProgCancel'),
      btnClearProg: document.getElementById('btnClearProg'),
      btnTplPower: document.getElementById('btnTplPower'),
      btnTplJump: document.getElementById('btnTplJump'),
      // 見た目ペインターDOM
      btnToggleTex: document.getElementById('btnToggleTex'),
      texPanel: document.getElementById('texPanel'),
      btnCloseTex: document.getElementById('btnCloseTex'),
      texFaceSelect: document.getElementById('texFaceSelect'),
      texBrushColor: document.getElementById('texBrushColor'),
      texBrushSize: document.getElementById('texBrushSize'),
      btnTexFill: document.getElementById('btnTexFill'),
      btnTexClear: document.getElementById('btnTexClear'),
      texFileInput: document.getElementById('texFileInput'),
      texCanvas: document.getElementById('texCanvas')
    }, {
      onSave: (_blk, isWp) => showMessage(isWp ? '🌍 ワールドプログラム(WP)と変数を保存しました！' : '✅ ブロックの設定・見た目・プログラムを保存しました！'),
      onMessage: showMessage,
      onOpenStateChange: (isOpen) => { if (engine) engine.isModalOpen = isOpen; },
      onOpen2DEditor: (data, saveCb, wRef) => screen2dEditor.open(data, saveCb, wRef || world)
    });

    function syncToolButtons(activeTool) {
      toolBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tool') === activeTool));
    }

    function resetHudPositionsAndImages() {
      [hudStatsGroup, hudStatuses, hudVars, invHotbar].forEach((el) => {
        if (!el) return;
        el.style.position = '';
        el.style.left = '';
        el.style.top = '';
        el.style.bottom = '';
        el.style.transform = '';
        el.style.display = '';
      });
      if (imageOverlayLayer) imageOverlayLayer.innerHTML = '';
    }

    function applyUiLayout(target, x, y, visible) {
      const map = { stats: hudStatsGroup, statuses: hudStatuses, vars: hudVars, inventory: invHotbar };
      const el = map[target];
      if (!el) return;
      if (!visible) {
        el.style.display = 'none';
        return;
      }
      el.style.display = '';
      el.style.position = 'fixed';
      el.style.left = `${Math.max(0, x)}px`;
      el.style.top = `${Math.max(0, y)}px`;
      el.style.bottom = 'auto';
      el.style.transform = 'none';
      el.style.zIndex = '48';
    }

    function showOverlayImage(imgCfg) {
      if (!imageOverlayLayer || !imgCfg || !imgCfg.imageData) return;
      const img = document.createElement('img');
      img.className = 'hud-overlay-img';
      img.src = imgCfg.imageData;
      img.style.left = `${imgCfg.x}px`;
      img.style.top = `${imgCfg.y}px`;
      img.style.width = `${imgCfg.width}px`;
      img.style.height = `${imgCfg.height}px`;
      img.style.opacity = String(imgCfg.opacity ?? 1);
      imageOverlayLayer.appendChild(img);
      if (imgCfg.duration > 0) {
        setTimeout(() => img.remove(), imgCfg.duration * 1000);
      }
    }

    engine = new WM.Engine3D(canvas, world, {
      onMessage: showMessage,
      onSound: (k) => sfx.play(k),
      onToolChange: (t) => syncToolButtons(t),
      onOpenProgram: (blk) => progEditor.open(blk, world),
      onOpenWorldProgram: () => progEditor.openWorldProgram(world),
      onShowDialog: (cfg, onDone) => showDialog(cfg, onDone),
      onUiLayout: applyUiLayout,
      onShowOverlayImage: showOverlayImage,
      onClearOverlayImages: () => { if (imageOverlayLayer) imageOverlayLayer.innerHTML = ''; },
      onOpen2DScreen: (screenData, runtime, onDone) => {
        engine.isModalOpen = true;
        screen2dPlayer.open(screenData, runtime, () => {
          engine.isModalOpen = false;
          if (typeof onDone === 'function') onDone();
        });
      },
      onCopyChange: (tpl) => {
        if (!copyBanner) return;
        if (!tpl) {
          copyBanner.classList.add('hidden');
          return;
        }
        const nCnt = (tpl.program && tpl.program.nodes) ? tpl.program.nodes.length : 0;
        copyBanner.classList.remove('hidden');
        copyInfo.innerHTML =
          `<span class="copy-swatch" style="background:${tpl.color}"></span>` +
          `<span>${tpl.unbreakable ? '不壊' : `硬さ:${tpl.maxHp}`} / ${nCnt}ノード</span>`;
      },
      onHudUpdate: () => {
        if (hudHp) hudHp.textContent = `${engine.playerHp} / ${engine.playerMaxHp}`;
        if (hudPower) hudPower.textContent = String(engine.power);
        if (hudStatuses) {
          hudStatuses.innerHTML = (engine.statuses || [])
            .map((st) => {
              const ic = st.imageData ? `<img src="${st.imageData}" class="hud-mini-img">` : (st.icon || '🔥');
              const tm = st.remaining > 0 ? ` ${Math.ceil(st.remaining)}s` : '';
              return `<div class="hud-chip" style="border-color:${st.color || '#f97316'}">${ic} ${st.name}${tm}</div>`;
            }).join('');
        }
        if (hudVars) {
          hudVars.innerHTML = Object.entries(engine.vars)
            .filter(([k]) => engine.varVisible[k] !== false)
            .map(([k, v]) => `<div class="hud-chip">${k}: <strong>${v}</strong></div>`)
            .join('');
        }
        if (invHotbar) {
          if (engine.inventory.length === 0) {
            invHotbar.innerHTML = '<div class="inv-empty">🎒 インベントリ（アイテムなし）</div>';
          } else {
            invHotbar.innerHTML = engine.inventory
              .map((it) => {
                const ic = it.imageData ? `<img src="${it.imageData}" class="inv-img">` : `<span class="inv-icon">${it.icon || '🎒'}</span>`;
                return `<div class="inv-slot" title="${it.name}">${ic}<span class="inv-name">${it.name}</span><span class="inv-cnt">×${it.count}</span></div>`;
              })
              .join('');
          }
        }
      }
    });

    btnClearCopy.addEventListener('click', () => {
      engine.clearCopiedTemplate();
      showMessage('🧱 通常ブロック配置に戻しました');
    });

    toolBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        engine.setTool(btn.getAttribute('data-tool'));
      });
    });

    if (btnOpenWp) {
      btnOpenWp.addEventListener('click', () => {
        engine.exitLock();
        progEditor.openWorldProgram(world);
      });
    }
    if (btnUndo) {
      btnUndo.addEventListener('click', () => engine.undo());
    }
    if (selDefaultShape) {
      selDefaultShape.addEventListener('change', () => { engine.defaultBlockShape = selDefaultShape.value; });
    }
    if (selDefaultSize) {
      selDefaultSize.addEventListener('change', () => { engine.defaultBlockSize = Number(selDefaultSize.value) || 1.0; });
    }

    function switchMode(m) {
      closeDialog();
      screen2dPlayer.close();
      resetHudPositionsAndImages();
      engine.setMode(m);
      const isPlay = m === 'play';
      btnModeCreate.classList.toggle('active', !isPlay);
      btnModePlay.classList.toggle('active', isPlay);
      createSidebar.classList.toggle('hidden', isPlay);
      playHud.classList.toggle('hidden', !isPlay);
      if (invHotbar) invHotbar.classList.toggle('hidden', !isPlay);
      if (imageOverlayLayer) imageOverlayLayer.classList.toggle('hidden', !isPlay);
      showMessage(isPlay
        ? '▶️ プレイモード開始！画面クリックでマウス固定して遊ぼう（青い商人ブロックで2Dショップが開くよ！）'
        : '🛠️ 作成モード（E配置 / Q削除 / Zスタート / Pプログラム / F複製）');
    }

    btnModeCreate.addEventListener('click', () => switchMode('create'));
    btnModePlay.addEventListener('click', () => switchMode('play'));

    presetSelect.addEventListener('change', () => {
      const val = presetSelect.value;
      if (!val) return;
      if (val === 'athletic') world.loadPresetAthletic();
      else if (val === 'smash') world.loadPresetSmashRoom();
      else if (val === 'flat') world.loadPresetFlat();
      presetSelect.value = '';
      if (engine.mode === 'play') switchMode('create');
      showMessage('📦 プリセットワールドを読み込みました！');
    });

    btnSaveWorld.addEventListener('click', () => {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(world.serialize()));
        showMessage('💾 ワールドをローカルに保存しました！');
      } catch (e) {
        showMessage('⚠️ 保存に失敗しました');
      }
    });

    btnLoadWorld.addEventListener('click', () => {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) { showMessage('保存されたワールドがありません'); return; }
        world.deserialize(JSON.parse(raw));
        syncSkyInputs();
        if (engine.mode === 'play') switchMode('create');
        showMessage('📂 ワールドを読み込みました！');
      } catch (e) {
        showMessage('⚠️ 読込に失敗しました');
      }
    });

    // ==================== v1.4 .json ファイル保存 / 読み込み ====================
    if (btnExportJson) {
      btnExportJson.addEventListener('click', () => {
        try {
          const jsonStr = JSON.stringify(world.serialize(), null, 2);
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `3dwm-world-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          sfx.play('coin');
          showMessage('📤 ワールドを .json ファイルで保存しました！');
        } catch (e) {
          showMessage('⚠️ JSON保存に失敗しました');
        }
      });
    }

    if (inpImportJson) {
      inpImportJson.addEventListener('change', () => {
        const f = inpImportJson.files && inpImportJson.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            const ok = world.deserialize(parsed);
            if (!ok) throw new Error('invalid');
            syncSkyInputs();
            if (engine.mode === 'play') switchMode('create');
            sfx.play('powerup');
            showMessage(`📥 「${f.name}」を読み込みました！（${world.blocks.size}ブロック）`);
          } catch (err) {
            showMessage('⚠️ 無効な .json ワールドファイルです');
          }
        };
        reader.readAsText(f);
        inpImportJson.value = '';
      });
    }

    // ==================== v1.4 UIテーマカラー＆ワールド背景カスタム ====================
    function applyTheme(themeName, accent) {
      document.body.setAttribute('data-theme', themeName || 'dark');
      if (accent) document.documentElement.style.setProperty('--accent', accent);
      try {
        localStorage.setItem(THEME_KEY, JSON.stringify({ theme: themeName || 'dark', accent: accent || '#38bdf8' }));
      } catch (e) {}
    }

    function syncSkyInputs() {
      const s = world.sky || WM.DEFAULT_SKY;
      if (inpSkyTop) inpSkyTop.value = s.topColor || '#0b132b';
      if (inpSkyMid) inpSkyMid.value = s.midColor || '#1b2a4a';
      if (inpSkyBot) inpSkyBot.value = s.bottomColor || '#0f172a';
      if (chkSkyStars) chkSkyStars.checked = !!s.showStars;
      if (selWorldType) selWorldType.value = world.worldType || 'normal';
      if (selPlayerType) selPlayerType.value = world.playerType || 'normal';
    }
    if (selWorldType) {
      selWorldType.addEventListener('change', () => {
        world.worldType = selWorldType.value;
        if (engine.mode === 'play') engine.activeWorld.worldType = world.worldType;
      });
    }
    if (selPlayerType) {
      selPlayerType.addEventListener('change', () => {
        world.playerType = selPlayerType.value;
        if (engine.mode === 'play') engine.player.playerType = world.playerType;
      });
    }

    // 保存済みUIテーマ復元
    try {
      const savedTheme = JSON.parse(localStorage.getItem(THEME_KEY) || 'null');
      if (savedTheme) {
        applyTheme(savedTheme.theme, savedTheme.accent);
        if (inpThemeAccent && savedTheme.accent) inpThemeAccent.value = savedTheme.accent;
      }
    } catch (e) {}
    syncSkyInputs();

    if (btnAppearance && appearanceModal) {
      btnAppearance.addEventListener('click', () => {
        engine.exitLock();
        engine.isModalOpen = true;
        syncSkyInputs();
        appearanceModal.classList.remove('hidden');
      });
      btnCloseAppearance.addEventListener('click', () => {
        appearanceModal.classList.add('hidden');
        engine.isModalOpen = false;
      });
    }

    document.querySelectorAll('.theme-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-theme');
        applyTheme(t, inpThemeAccent ? inpThemeAccent.value : '#38bdf8');
      });
    });
    if (inpThemeAccent) {
      inpThemeAccent.addEventListener('input', () => {
        applyTheme(document.body.getAttribute('data-theme') || 'dark', inpThemeAccent.value);
      });
    }

    document.querySelectorAll('.sky-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-sky');
        if (SKY_PRESETS[key]) {
          world.sky = { ...SKY_PRESETS[key] };
          if (engine.mode === 'play') engine.activeWorld.sky = { ...world.sky };
          syncSkyInputs();
        }
      });
    });

    const onSkyInputChange = () => {
      world.sky = {
        ...(world.sky || {}),
        topColor: inpSkyTop.value,
        midColor: inpSkyMid.value,
        bottomColor: inpSkyBot.value,
        showStars: !!chkSkyStars.checked
      };
      if (engine.mode === 'play') engine.activeWorld.sky = { ...world.sky };
    };
    if (inpSkyBgImage) {
      inpSkyBgImage.addEventListener('change', () => {
        const f = inpSkyBgImage.files && inpSkyBgImage.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const maxW = 960;
            const scale = Math.min(1, maxW / Math.max(img.width || maxW, img.height || maxW));
            const off = document.createElement('canvas');
            off.width = Math.max(64, Math.round(img.width * scale));
            off.height = Math.max(64, Math.round(img.height * scale));
            off.getContext('2d').drawImage(img, 0, 0, off.width, off.height);
            world.sky = { ...(world.sky || WM.DEFAULT_SKY), bgImage: off.toDataURL('image/jpeg', 0.82) };
            if (engine.mode === 'play') engine.activeWorld.sky = { ...world.sky };
            showMessage('🖼️ ワールド背景画像を設定しました！');
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(f);
        inpSkyBgImage.value = '';
      });
    }
    if (btnClearSkyBgImage) {
      btnClearSkyBgImage.addEventListener('click', () => {
        world.sky = { ...(world.sky || WM.DEFAULT_SKY), bgImage: null };
        if (engine.mode === 'play') engine.activeWorld.sky = { ...world.sky };
        showMessage('🌌 ワールド背景画像を解除しました');
      });
    }
    if (inpSkyTop) inpSkyTop.addEventListener('input', onSkyInputChange);
    if (inpSkyMid) inpSkyMid.addEventListener('input', onSkyInputChange);
    if (inpSkyBot) inpSkyBot.addEventListener('input', onSkyInputChange);
    if (chkSkyStars) chkSkyStars.addEventListener('change', onSkyInputChange);

    let lastTime = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      engine.update(dt);
      engine.render();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', init3DWM);
  }
})(window);
