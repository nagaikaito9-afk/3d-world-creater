/**
 * 3Dワールドメーカー (3DWM) v2.0 - 3Dボクセル＆多形状・明暗ライティング・浮遊対応エンジン
 * ・ワールドタイプ：通常 / 明暗（💡明るさブロックによる距離減衰ライティング＆影）
 * ・プレイヤータイプ：通常（歩行） / 浮遊（自由飛行）＋ ジャンプ力・スピード・大きさ変更
 * ・ブロック形状（立方体 / 丸［球］ / 三角柱 / 四角錐）＆ 大きさ（0.4〜2.0）描画
 * ・背景連動のブロック選択枠色＆配置ツール時の右クリック長押し連続設置
 */
(function (global) {
  'use strict';

  const WM = global.WM3D;

  const CUBE_FACES = [
    { name: 'top',    n: [0, 1, 0],  shade: 1.12, v: [[0,1,0],[1,1,0],[1,1,1],[0,1,1]] },
    { name: 'bottom', n: [0, -1, 0], shade: 0.62, v: [[0,0,1],[1,0,1],[1,0,0],[0,0,0]] },
    { name: 'front',  n: [0, 0, 1],  shade: 0.94, v: [[0,0,1],[0,1,1],[1,1,1],[1,0,1]] },
    { name: 'back',   n: [0, 0, -1], shade: 0.80, v: [[1,0,0],[1,1,0],[0,1,0],[0,0,0]] },
    { name: 'right',  n: [1, 0, 0],  shade: 0.88, v: [[1,0,1],[1,1,1],[1,1,0],[1,0,0]] },
    { name: 'left',   n: [-1, 0, 0], shade: 0.74, v: [[0,0,0],[0,1,0],[0,1,1],[0,0,1]] }
  ];

  // 三角柱 (prism) の面定義 (0..1空間)
  const PRISM_FACES = [
    { shade: 0.65, v: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { shade: 1.05, v: [[0,0,1],[0.5,1,1],[1,0,1]] },
    { shade: 0.80, v: [[1,0,0],[0.5,1,0],[0,0,0]] },
    { shade: 0.95, v: [[0,0,0],[0.5,1,0],[0.5,1,1],[0,0,1]] },
    { shade: 0.88, v: [[1,0,1],[0.5,1,1],[0.5,1,0],[1,0,0]] }
  ];

  // 四角錐 (pyramid) の面定義 (0..1空間)
  const PYRAMID_FACES = [
    { shade: 0.65, v: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { shade: 1.05, v: [[0,0,1],[0.5,1,0.5],[1,0,1]] },
    { shade: 0.82, v: [[1,0,0],[0.5,1,0.5],[0,0,0]] },
    { shade: 0.94, v: [[1,0,1],[0.5,1,0.5],[1,0,0]] },
    { shade: 0.76, v: [[0,0,0],[0.5,1,0.5],[0,0,1]] }
  ];

  function parseHex(hex) {
    const clean = (hex || '#60a5fa').replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0
    ];
  }

  function shadeHex(hex, factor, lightRgb) {
    const [r0, g0, b0] = parseHex(hex);
    let r = r0 * factor;
    let g = g0 * factor;
    let b = b0 * factor;
    if (lightRgb) {
      r += lightRgb[0];
      g += lightRgb[1];
      b += lightRgb[2];
    }
    return `rgb(${Math.min(255, Math.max(0, Math.round(r)))},${Math.min(255, Math.max(0, Math.round(g)))},${Math.min(255, Math.max(0, Math.round(b)))})`;
  }

  // 背景色に応じて見やすく光るブロック選択枠の色を自動決定
  function getHoverOutlineColor(skyCfg) {
    const [r, g, b] = parseHex((skyCfg && skyCfg.midColor) || '#1b2a4a');
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 165) return '#0f172a';          // 白空間・明るい空 → くっきり濃紺
    if (r > 160 && b < 110) return '#fde047'; // 夕焼け・溶岩 → 鮮やかな黄色
    if (b > 120 && r > 60) return '#00f5d4';  // サイバー・紫 → ネオンシアン
    return '#ffffff';                         // 標準の夜空 → 白発光
  }

  function drawTexturedTriangle(ctx, img, x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
    const denom = (u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1));
    if (Math.abs(denom) < 1e-6) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath();
    ctx.clip();
    const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
    const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
    const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
    const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
    const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
    const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;
    ctx.transform(a, b, c, d, e, f);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function drawTexturedQuad(ctx, img, pts) {
    const iw = img.naturalWidth || img.width || 32;
    const ih = img.naturalHeight || img.height || 32;
    drawTexturedTriangle(ctx, img, pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y, 0, 0, iw, 0, iw, ih);
    drawTexturedTriangle(ctx, img, pts[0].x, pts[0].y, pts[2].x, pts[2].y, pts[3].x, pts[3].y, 0, 0, iw, ih, 0, ih);
  }

  class Engine3D {
    constructor(canvas, worldData, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.editWorld = worldData;
      this.activeWorld = worldData;
      this.cb = callbacks || {};

      this.mode = 'create';
      this.tool = 'place';
      this.defaultBlockSize = 1.0;
      this.defaultBlockShape = 'cube';
      this.copiedTemplate = null;

      this.cam = { x: 0.5, y: 4.5, z: -6.5, yaw: 0, pitch: -0.35 };
      this.player = {
        x: 0.5, y: 1.5, z: 0.5,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: -0.1,
        speed: 5.6, jumpPower: 8.6, scale: 1.0,
        playerType: 'normal',
        onGround: false, lastStepKey: ''
      };

      this.power = 1;
      this.playerHp = 10;
      this.playerMaxHp = 10;
      this.inventory = []; // [{ name, icon, imageData, count }]
      this.statuses = [];  // [{ name, icon, color, imageData, remaining }]
      this.vars = {};
      this.varVisible = {};
      this.undoStack = [];
      this.goalCleared = false;
      this.playStartTime = 0;
      this.tickAccum = 0;
      this.scheduledTimers = [];

      // 右クリック長押し連続設置用
      this.rHoldPlacing = false;
      this.rHoldAccum = 0;

      this.keys = new Set();
      this.isPointerLocked = false;
      this.mouseX = 400; this.mouseY = 300;
      this.hoverHit = null;
      this.particles = [];
      this.isModalOpen = false;
      this.texCache = {};

      this._bindEvents();
    }

    setTool(nextTool) {
      this.tool = nextTool;
      if (this.cb.onToolChange) this.cb.onToolChange(nextTool);
    }

    pushUndo() {
      this.undoStack.push(JSON.stringify(this.editWorld.serialize()));
      if (this.undoStack.length > 15) this.undoStack.shift();
    }

    undo() {
      if (this.mode !== 'create' || this.undoStack.length === 0) return false;
      try {
        this.editWorld.deserialize(JSON.parse(this.undoStack.pop()));
        if (this.cb.onSound) this.cb.onSound('click');
        if (this.cb.onMessage) this.cb.onMessage('↩️ 1つ前の状態に戻しました！');
        return true;
      } catch (e) { return false; }
    }

    setCopiedTemplate(blk) {
      this.copiedTemplate = WM.cloneBlockTemplate(blk);
      this.tool = 'place';
      if (this.cb.onCopyChange) this.cb.onCopyChange(this.copiedTemplate);
    }

    clearCopiedTemplate() {
      this.copiedTemplate = null;
      if (this.cb.onCopyChange) this.cb.onCopyChange(null);
    }

    requestLock() {
      if (this.isModalOpen) return;
      if (this.canvas && typeof this.canvas.requestPointerLock === 'function') {
        try {
          const r = this.canvas.requestPointerLock();
          if (r && typeof r.catch === 'function') r.catch(() => {});
        } catch (e) {}
      }
    }

    exitLock() {
      if (document.pointerLockElement === this.canvas && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch (e) {}
      }
    }

    setMode(nextMode) {
      this._clearTimers();
      this.particles = [];
      this.keys.clear();
      this.rHoldPlacing = false;
      this.mode = nextMode === 'play' ? 'play' : 'create';
      if (this.mode === 'play') {
        this.activeWorld = this.editWorld.cloneForPlay();
        this.power = 1;
        this.playerHp = 10;
        this.playerMaxHp = 10;
        this.inventory = [];
        this.statuses = [];
        this.vars = {};
        this.varVisible = {};

        (this.activeWorld.varDefs || []).forEach((vd) => {
          this.vars[vd.name] = vd.initialValue ?? 0;
          this.varVisible[vd.name] = vd.visible !== false;
        });
        if (this.activeWorld.worldProgram && Array.isArray(this.activeWorld.worldProgram.nodes)) {
          this.activeWorld.worldProgram.nodes.forEach((n) => {
            if (n.type === 'var_create' && n.cfg && n.cfg.varName && this.vars[n.cfg.varName] === undefined) {
              this.vars[n.cfg.varName] = n.cfg.initialValue ?? 0;
              this.varVisible[n.cfg.varName] = n.cfg.visible !== false;
            }
          });
        }

        this.goalCleared = false;
        this.playStartTime = performance.now();
        this.tickAccum = 0;
        this._respawnPlayer();
        this.player.speed = 5.6;
        this.player.jumpPower = 8.6;
        this.player.scale = 1.0;
        this.player.playerType = this.activeWorld.playerType || 'normal';

        const rt = this._createRuntime();
        if (this.activeWorld.worldProgram) {
          WM.runBlockProgram({ __isWorld: true, program: this.activeWorld.worldProgram }, 'ev_start', rt);
        }
        this.activeWorld.blocks.forEach((b) => WM.runBlockProgram(b, 'ev_start', rt));
      } else {
        this.activeWorld = this.editWorld;
      }
      if (this.cb.onHudUpdate) this.cb.onHudUpdate();
    }

    _clearTimers() {
      this.scheduledTimers.forEach((id) => clearTimeout(id));
      this.scheduledTimers = [];
    }

    _respawnPlayer() {
      const sp = this.activeWorld.startPos;
      this.player.x = sp.x + 0.5;
      this.player.y = sp.y + 0.2;
      this.player.z = sp.z + 0.5;
      this.player.vx = 0; this.player.vy = 0; this.player.vz = 0;
      this.player.yaw = 0; this.player.pitch = -0.1;
      this.player.onGround = false; this.player.lastStepKey = '';
    }

    _createRuntime() {
      return {
        getPower: () => this.power,
        setPower: (v) => { this.power = Math.max(1, Math.round(Number(v) || 1)); if (this.cb.onHudUpdate) this.cb.onHudUpdate(); },
        getPlayerHp: () => this.playerHp,
        setPlayerHp: (hp, maxHp) => {
          const m = Math.max(1, Math.round(Number(maxHp) || Number(hp) || 10));
          this.playerMaxHp = m;
          this.playerHp = Math.max(1, Math.min(m, Math.round(Number(hp) || m)));
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        damagePlayer: (amt) => {
          const d = Math.max(0, Math.round(Number(amt) || 0));
          this.playerHp = Math.max(0, this.playerHp - d);
          if (this.cb.onSound) this.cb.onSound('hit');
          if (this.playerHp <= 0) {
            this.playerHp = this.playerMaxHp;
            this._respawnPlayer();
            if (this.cb.onMessage) this.cb.onMessage('💀 HPが0になった！スタート地点へ復活！');
          } else if (this.cb.onMessage) {
            this.cb.onMessage(`💔 ${d} ダメージ！（HP: ${this.playerHp}/${this.playerMaxHp}）`);
          }
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        healPlayer: (amt) => {
          const h = Math.max(0, Math.round(Number(amt) || 0));
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + h);
          if (this.cb.onSound) this.cb.onSound('powerup');
          if (this.cb.onMessage) this.cb.onMessage(`💖 HPが ${h} 回復！（HP: ${this.playerHp}/${this.playerMaxHp}）`);
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        setPlayerJump: (jp) => {
          this.player.jumpPower = Math.max(2, Math.min(28, Number(jp) || 8.6));
          if (this.cb.onMessage) this.cb.onMessage(`🦘 ジャンプ力が ${this.player.jumpPower} になった！`);
        },
        setPlayerSpeed: (spd) => {
          this.player.speed = Math.max(1, Math.min(20, Number(spd) || 5.6));
          if (this.cb.onMessage) this.cb.onMessage(`⚡ スピードが ${this.player.speed} になった！`);
        },
        setPlayerSize: (sc) => {
          this.player.scale = Math.max(0.4, Math.min(2.5, Number(sc) || 1.0));
          if (this.cb.onMessage) this.cb.onMessage(`📏 プレイヤーの大きさが ${this.player.scale}倍 になった！`);
        },
        setPlayerType: (pt) => {
          this.player.playerType = pt === 'fly' ? 'fly' : 'normal';
          this.player.vy = 0;
          if (this.cb.onMessage) this.cb.onMessage(this.player.playerType === 'fly' ? '🕊️ 浮遊モードになった！(Space上昇 / Shift下降)' : '🚶 通常モードに戻った！');
        },
        giveItem: (name, count) => {
          const n = Math.max(1, Math.round(Number(count) || 1));
          const def = this.activeWorld.getItemDef(name);
          const ex = this.inventory.find((it) => it.name === def.name);
          if (ex) ex.count += n;
          else this.inventory.push({ name: def.name, icon: def.icon, imageData: def.imageData, count: n });
          if (this.cb.onSound) this.cb.onSound('coin');
          if (this.cb.onMessage) this.cb.onMessage(`🎒 ${def.icon} ${def.name} ×${n} を入手！`);
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        removeItem: (name, count) => {
          const n = Math.max(1, Math.round(Number(count) || 1));
          const idx = this.inventory.findIndex((it) => it.name === name);
          if (idx >= 0) {
            this.inventory[idx].count -= n;
            if (this.inventory[idx].count <= 0) this.inventory.splice(idx, 1);
            if (this.cb.onHudUpdate) this.cb.onHudUpdate();
          }
        },
        hasItem: (name, count) => {
          const n = Math.max(1, Math.round(Number(count) || 1));
          const ex = this.inventory.find((it) => it.name === name);
          return !!(ex && ex.count >= n);
        },
        giveStatus: (name, duration) => {
          const def = this.activeWorld.getStatusDef(name);
          const dur = Math.max(0, Number(duration) || 0);
          const ex = this.statuses.find((s) => s.name === def.name);
          if (ex) ex.remaining = dur;
          else this.statuses.push({ name: def.name, icon: def.icon, color: def.color, imageData: def.imageData, remaining: dur });
          if (this.cb.onSound) this.cb.onSound('powerup');
          if (this.cb.onMessage) this.cb.onMessage(`🔥 状態「${def.icon} ${def.name}」になった！`);
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        removeStatus: (name) => {
          this.statuses = this.statuses.filter((s) => s.name !== name);
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        hasStatus: (name) => this.statuses.some((s) => s.name === name),
        getVar: (name) => this.vars[name] ?? 0,
        getAllVars: () => ({ ...this.vars }),
        setVar: (name, val) => {
          this.vars[name] = val;
          if (this.varVisible[name] === undefined) this.varVisible[name] = true;
          if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        },
        setVarVisible: (name, vis) => { this.varVisible[name] = !!vis; if (this.cb.onHudUpdate) this.cb.onHudUpdate(); },
        showMessage: (msg) => { if (this.cb.onMessage) this.cb.onMessage(msg); },
        showDialog: (dcfg, onDone) => { this.exitLock(); if (this.cb.onShowDialog) this.cb.onShowDialog(dcfg, onDone); else if (onDone) onDone(); },
        open2DScreen: (sdata, onDone) => { this.exitLock(); if (this.cb.onOpen2DScreen) this.cb.onOpen2DScreen(sdata, this._createRuntime(), onDone); else if (onDone) onDone(); },
        setUiLayout: (target, x, y, visible) => { if (this.cb.onUiLayout) this.cb.onUiLayout(target, x, y, visible); },
        showOverlayImage: (imgCfg) => { if (this.cb.onShowOverlayImage) this.cb.onShowOverlayImage(imgCfg); },
        clearOverlayImages: () => { if (this.cb.onClearOverlayImages) this.cb.onClearOverlayImages(); },
        teleportPlayer: (x, y, z) => { this.player.x = x + 0.5; this.player.y = y + 0.2; this.player.z = z + 0.5; this.player.vy = 0; },
        jumpPlayer: (pw) => { this.player.vy = Math.max(6, Math.min(28, Number(pw) || 14)); this.player.onGround = false; if (this.cb.onSound) this.cb.onSound('powerup'); },
        respawnPlayer: () => { this._respawnPlayer(); if (this.cb.onMessage) this.cb.onMessage('↩️ スタート地点へ戻されました！'); },
        destroyBlock: (blk) => { if (!blk || blk.__isWorld) return; this._spawnBreakParticles(blk); this.activeWorld.removeBlock(blk.x, blk.y, blk.z); if (this.cb.onSound) this.cb.onSound('boom'); },
        moveBlock: (blk, dx, dy, dz) => {
          if (!blk || blk.__isWorld) return;
          const ox = blk.x, oy = blk.y, oz = blk.z;
          const nx = Math.round(ox + dx), ny = Math.round(oy + dy), nz = Math.round(oz + dz);
          if ((nx === ox && ny === oy && nz === oz) || this.activeWorld.getBlock(nx, ny, nz)) return;
          const onThis = Math.floor(this.player.x) === ox && Math.floor(this.player.z) === oz && Math.abs(this.player.y - (oy + 1)) < 0.35;
          this.activeWorld.removeBlock(ox, oy, oz);
          blk.x = nx; blk.y = ny; blk.z = nz;
          this.activeWorld.blocks.set(`${nx},${ny},${nz}`, blk);
          if (onThis) { this.player.x += (nx - ox); this.player.y += (ny - oy); this.player.z += (nz - oz); }
        },
        spawnBlockAt: (x, y, z, opts) => { this.activeWorld.setBlock(Math.round(x), Math.round(y), Math.round(z), opts || {}); if (this.cb.onSound) this.cb.onSound('place'); },
        removeBlockAt: (x, y, z) => {
          const b = this.activeWorld.getBlock(Math.round(x), Math.round(y), Math.round(z));
          if (b) { this._spawnBreakParticles(b); this.activeWorld.removeBlock(b.x, b.y, b.z); if (this.cb.onSound) this.cb.onSound('boom'); }
        },
        playSound: (n) => { if (this.cb.onSound) this.cb.onSound(n); },
        triggerGoal: () => {
          if (this.goalCleared) return;
          this.goalCleared = true;
          const sec = ((performance.now() - this.playStartTime) / 1000).toFixed(2);
          if (this.cb.onSound) this.cb.onSound('goal');
          if (this.cb.onMessage) this.cb.onMessage(`🏆 ゴール達成！！ クリアタイム: ${sec}秒！`);
        },
        schedule: (fn, ms) => {
          const id = setTimeout(() => { if (this.mode === 'play') fn(); }, ms);
          this.scheduledTimers.push(id);
        }
      };
    }

    _spawnBreakParticles(blk) {
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: blk.x + 0.5 + (Math.random() - 0.5) * 0.6,
          y: blk.y + 0.5 + (Math.random() - 0.5) * 0.6,
          z: blk.z + 0.5 + (Math.random() - 0.5) * 0.6,
          vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, vz: (Math.random() - 0.5) * 5,
          color: blk.color, life: 0.6
        });
      }
    }

    getActiveCam() {
      if (this.mode === 'play') {
        return {
          x: this.player.x,
          y: this.player.y + 1.45 * (this.player.scale || 1.0),
          z: this.player.z,
          yaw: this.player.yaw,
          pitch: this.player.pitch
        };
      }
      return this.cam;
    }

    worldToCam(wx, wy, wz, cam) {
      const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      const rx = dx * cy - dz * sy;
      const rz = dx * sy + dz * cy;
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      return [rx, dy * cp - rz * sp, dy * sp + rz * cp];
    }

    screenToRayDir(sx, sy, cam) {
      const w = this.canvas.width, h = this.canvas.height;
      const fov = Math.min(w, h) * 0.85;
      const vx = (sx - w / 2) / fov, vy = -(sy - h / 2) / fov, vz = 1.0;
      const len = Math.hypot(vx, vy, vz);
      const rx = vx / len, ry = vy / len, rz = vz / len;
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const y1 = ry * cp + rz * sp, z1 = -ry * sp + rz * cp;
      const cy = Math.cos(cam.yaw), sy2 = Math.sin(cam.yaw);
      return [rx * cy + z1 * sy2, y1, -rx * sy2 + z1 * cy];
    }

    raycast(sx, sy, maxDist) {
      const cam = this.getActiveCam();
      const dir = this.screenToRayDir(sx, sy, cam);
      const step = 0.06;
      let prevBX = Math.floor(cam.x), prevBY = Math.floor(cam.y), prevBZ = Math.floor(cam.z);
      for (let t = 0.15; t <= (maxDist || 14); t += step) {
        const bx = Math.floor(cam.x + dir[0] * t);
        const by = Math.floor(cam.y + dir[1] * t);
        const bz = Math.floor(cam.z + dir[2] * t);
        if (bx !== prevBX || by !== prevBY || bz !== prevBZ) {
          const blk = this.activeWorld.getBlock(bx, by, bz);
          if (blk) return { block: blk, nx: prevBX - bx, ny: prevBY - by, nz: prevBZ - bz, dist: t };
          prevBX = bx; prevBY = by; prevBZ = bz;
        }
      }
      return null;
    }

    _getAimPoint() {
      if (this.isPointerLocked || this.mode === 'play') return { x: this.canvas.width / 2, y: this.canvas.height / 2 };
      return { x: this.mouseX, y: this.mouseY };
    }

    _placeBlockAtAim(skipUndo) {
      const aim = this._getAimPoint();
      const hit = this.raycast(aim.x, aim.y, 18.0);
      if (!hit) return false;
      const tx = hit.block.x + hit.nx, ty = hit.block.y + hit.ny, tz = hit.block.z + hit.nz;
      if (this.editWorld.getBlock(tx, ty, tz)) return false;
      if (!skipUndo) this.pushUndo();
      if (this.copiedTemplate) {
        this.editWorld.setBlock(tx, ty, tz, this.copiedTemplate);
      } else {
        this.editWorld.setBlock(tx, ty, tz, {
          size: this.defaultBlockSize,
          shape: this.defaultBlockShape
        });
      }
      if (this.cb.onSound) this.cb.onSound('place');
      if (this.cb.onWorldChange) this.cb.onWorldChange();
      return true;
    }

    _handlePrimaryClick() {
      const aim = this._getAimPoint();
      const hit = this.raycast(aim.x, aim.y, this.mode === 'play' ? 6.0 : 18.0);

      if (this.mode === 'play') {
        if (!hit) return;
        const blk = hit.block;
        const rt = this._createRuntime();
        WM.runBlockProgram(blk, 'ev_click', rt);
        if (!blk.unbreakable) {
          blk.hp -= this.power;
          if (blk.hp <= 0) {
            this._spawnBreakParticles(blk);
            this.activeWorld.removeBlock(blk.x, blk.y, blk.z);
            if (this.cb.onSound) this.cb.onSound('boom');
            WM.runBlockProgram(blk, 'ev_break', rt);
          } else if (this.cb.onSound) this.cb.onSound('hit');
        } else if (this.cb.onSound) this.cb.onSound('click');
        if (this.cb.onHudUpdate) this.cb.onHudUpdate();
        return;
      }

      if (this.tool === 'program') {
        if (hit && this.cb.onOpenProgram) { this.exitLock(); this.cb.onOpenProgram(hit.block); }
        return;
      }
      if (this.tool === 'copy') {
        if (hit) {
          this.setCopiedTemplate(hit.block);
          this.setTool('place');
          if (this.cb.onSound) this.cb.onSound('coin');
          if (this.cb.onMessage) this.cb.onMessage('📋 ブロックを複製しました！左クリックや右長押しで配置できます');
        }
        return;
      }
      if (this.tool === 'erase') {
        if (hit) {
          if (this.editWorld.blocks.size <= 1) {
            if (this.cb.onMessage) this.cb.onMessage('⚠️ 最後の1ブロックは削除できません！');
            return;
          }
          this.pushUndo();
          this.editWorld.removeBlock(hit.block.x, hit.block.y, hit.block.z);
          if (this.cb.onSound) this.cb.onSound('boom');
        }
        return;
      }
      if (this.tool === 'start') {
        if (hit) {
          this.editWorld.startPos = { x: hit.block.x + hit.nx, y: hit.block.y + hit.ny, z: hit.block.z + hit.nz };
          if (this.cb.onSound) this.cb.onSound('coin');
          if (this.cb.onMessage) this.cb.onMessage('🚩 スタート地点を設定しました！');
        }
        return;
      }
      this._placeBlockAtAim(false);
    }

    _bindEvents() {
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('pointerlockchange', () => {
        this.isPointerLocked = (document.pointerLockElement === this.canvas);
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.isModalOpen) return;
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left; this.mouseY = e.clientY - rect.top;

        // v2.0: 配置ツール選択時に右クリック長押しでまとめて連続設置！
        if (e.button === 2 && this.mode === 'create' && this.tool === 'place') {
          this.pushUndo();
          this.rHoldPlacing = true;
          this.rHoldAccum = 0;
          this._placeBlockAtAim(true);
          return;
        }
        if (e.button === 0) {
          if (!this.isPointerLocked) { this.requestLock(); return; }
          this._handlePrimaryClick();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 2) this.rHoldPlacing = false;
      });

      window.addEventListener('mousemove', (e) => {
        if (this.isModalOpen) return;
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left; this.mouseY = e.clientY - rect.top;
        if (this.isPointerLocked) {
          const sens = 0.0024;
          const target = this.mode === 'play' ? this.player : this.cam;
          target.yaw += (e.movementX || 0) * sens;
          target.pitch = Math.max(-1.45, Math.min(1.45, target.pitch - (e.movementY || 0) * sens));
        }
      });

      window.addEventListener('keydown', (e) => {
        if (this.isModalOpen) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
        if (this.mode === 'create' && (e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
          e.preventDefault(); this.undo(); return;
        }
        if (this.mode === 'create' && !e.repeat && !e.ctrlKey && !e.metaKey) {
          if (e.code === 'KeyX') { this.exitLock(); if (this.cb.onOpenWorldProgram) this.cb.onOpenWorldProgram(); return; }
          if (e.code === 'KeyE') this.setTool('place');
          else if (e.code === 'KeyQ') this.setTool('erase');
          else if (e.code === 'KeyZ') this.setTool('start');
          else if (e.code === 'KeyP') this.setTool('program');
          else if (e.code === 'KeyF') this.setTool('copy');
        }
        this.keys.add(e.code);
        if (this.mode === 'play' && !e.repeat) {
          const rt = this._createRuntime();
          if (this.activeWorld.worldProgram) WM.runBlockProgram({ __isWorld: true, program: this.activeWorld.worldProgram }, 'ev_key', rt, { keyCode: e.code });
          this.activeWorld.blocks.forEach((b) => {
            if (b.program && b.program.nodes && b.program.nodes.some((n) => n.type === 'ev_key')) WM.runBlockProgram(b, 'ev_key', rt, { keyCode: e.code });
          });
        }
      });
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));
      window.addEventListener('blur', () => { this.keys.clear(); this.rHoldPlacing = false; });
    }

    _collidesPlayer(px, py, pz) {
      const sc = this.player.scale || 1.0;
      const r = 0.28 * sc;
      const h = 1.68 * sc;
      const minX = Math.floor(px - r), maxX = Math.floor(px + r);
      const minY = Math.floor(py), maxY = Math.floor(py + h);
      const minZ = Math.floor(pz - r), maxZ = Math.floor(pz + r);
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          for (let z = minZ; z <= maxZ; z++) {
            if (this.activeWorld.getBlock(x, y, z)) return true;
          }
        }
      }
      return false;
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      if (this.isModalOpen) return;

      let f = 0, s = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
      const len = Math.hypot(f, s);
      if (len > 1) { f /= len; s /= len; }

      if (this.mode === 'create') {
        const spd = 8.0 * dt;
        const sy = Math.sin(this.cam.yaw), cy = Math.cos(this.cam.yaw);
        this.cam.x += (f * sy + s * cy) * spd;
        this.cam.z += (f * cy - s * sy) * spd;
        if (this.keys.has('Space')) this.cam.y += spd;
        if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) this.cam.y -= spd;

        // 右クリック長押し連続設置
        if (this.rHoldPlacing && this.tool === 'place') {
          this.rHoldAccum += dt;
          if (this.rHoldAccum >= 0.11) {
            this.rHoldAccum = 0;
            this._placeBlockAtAim(true);
          }
        }
        const aim = this._getAimPoint();
        this.hoverHit = this.raycast(aim.x, aim.y, 18.0);
        return;
      }

      // プレイモード物理（通常歩行 vs 浮遊飛行）
      const p = this.player;
      const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      const dx = (f * sy + s * cy) * p.speed * dt;
      const dz = (f * cy - s * sy) * p.speed * dt;
      if (!this._collidesPlayer(p.x + dx, p.y, p.z)) p.x += dx;
      if (!this._collidesPlayer(p.x, p.y, p.z + dz)) p.z += dz;

      if (p.playerType === 'fly') {
        let dy = 0;
        if (this.keys.has('Space')) dy += p.speed * dt;
        if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) dy -= p.speed * dt;
        if (!this._collidesPlayer(p.x, p.y + dy, p.z)) p.y += dy;
        p.vy = 0;
        p.onGround = false;
      } else {
        if (this.keys.has('Space') && p.onGround) { p.vy = p.jumpPower; p.onGround = false; }
        p.vy -= 22.0 * dt;
        const nextY = p.y + p.vy * dt;
        if (!this._collidesPlayer(p.x, nextY, p.z)) { p.y = nextY; p.onGround = false; }
        else { if (p.vy < 0) p.onGround = true; p.vy = 0; }
      }
      if (p.y < -12) this._respawnPlayer();

      // 状態タイマー更新
      let statusChanged = false;
      for (let i = this.statuses.length - 1; i >= 0; i--) {
        if (this.statuses[i].remaining > 0) {
          this.statuses[i].remaining -= dt;
          if (this.statuses[i].remaining <= 0) { this.statuses.splice(i, 1); statusChanged = true; }
        }
      }
      if (statusChanged && this.cb.onHudUpdate) this.cb.onHudUpdate();

      if (p.onGround) {
        const bx = Math.floor(p.x), by = Math.floor(p.y - 0.15), bz = Math.floor(p.z);
        const sk = `${bx},${by},${bz}`;
        if (sk !== p.lastStepKey) {
          p.lastStepKey = sk;
          const under = this.activeWorld.getBlock(bx, by, bz);
          if (under) WM.runBlockProgram(under, 'ev_step', this._createRuntime());
        }
      } else p.lastStepKey = '';

      this.tickAccum += dt;
      if (this.tickAccum >= 1.0) {
        this.tickAccum -= 1.0;
        const rt = this._createRuntime();
        if (this.activeWorld.worldProgram) WM.runBlockProgram({ __isWorld: true, program: this.activeWorld.worldProgram }, 'ev_tick', rt);
        this.activeWorld.blocks.forEach((b) => WM.runBlockProgram(b, 'ev_tick', rt));
      }

      this.hoverHit = this.raycast(this.canvas.width / 2, this.canvas.height / 2, 6.0);
    }

    render() {
      const parent = this.canvas.parentElement;
      if (parent) {
        const pw = parent.clientWidth || window.innerWidth;
        const ph = parent.clientHeight || window.innerHeight;
        if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
      }

      const ctx = this.ctx;
      const w = this.canvas.width, h = this.canvas.height;
      const fov = Math.min(w, h) * 0.85;
      const cam = this.getActiveCam();
      const isLighting = this.activeWorld.worldType === 'lighting';

      const skyCfg = (this.activeWorld && this.activeWorld.sky) || WM.DEFAULT_SKY;
      const hoverColor = getHoverOutlineColor(skyCfg);

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, isLighting ? '#03060f' : (skyCfg.topColor || '#0b132b'));
      sky.addColorStop(0.6, isLighting ? '#0b1120' : (skyCfg.midColor || '#1b2a4a'));
      sky.addColorStop(1, isLighting ? '#02040a' : (skyCfg.bottomColor || '#0f172a'));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // v2.0.5: ワールド背景画像が設定されていれば描画
      if (skyCfg.bgImage && typeof Image !== 'undefined') {
        let bgImg = this.texCache[skyCfg.bgImage];
        if (!bgImg) { bgImg = new Image(); bgImg.src = skyCfg.bgImage; this.texCache[skyCfg.bgImage] = bgImg; }
        if (bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, 0, 0, w, h);
          if (isLighting) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
            ctx.fillRect(0, 0, w, h);
          }
        }
      }

      if (skyCfg.showStars || isLighting) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        for (let i = 0; i < 42; i++) {
          const sx = ((i * 197.3 - cam.yaw * 180) % w + w) % w;
          const sy = ((i * 89.7 + cam.pitch * 120) % (h * 0.58) + (h * 0.58)) % (h * 0.58);
          ctx.fillRect(sx, sy, (i % 3 === 0) ? 2.2 : 1.3, (i % 3 === 0) ? 2.2 : 1.3);
        }
      }

      // 明暗ワールド用：光源リスト収集
      const lights = [];
      if (isLighting) {
        this.activeWorld.blocks.forEach((b) => {
          if (b.lightLevel > 0) lights.push({ x: b.x + 0.5, y: b.y + 0.5, z: b.z + 0.5, lv: b.lightLevel, rgb: parseHex(b.lightColor || '#fde047') });
        });
      }

      const computeLight = (b, baseShade) => {
        if (!isLighting) return { shade: baseShade, addRgb: null };
        let lum = 0.24; // 暗めの環境光
        if (this.activeWorld.getBlock(b.x, b.y + 1, b.z)) lum *= 0.72; // 上にブロックがあると影になる！
        let ar = 0, ag = 0, ab = 0;
        if (b.lightLevel > 0) {
          lum = 1.0 + b.lightLevel * 0.08;
          const [lr, lg, lb] = parseHex(b.lightColor || '#fde047');
          ar += lr * 0.22; ag += lg * 0.22; ab += lb * 0.22;
        }
        for (let i = 0; i < lights.length; i++) {
          const L = lights[i];
          const d2 = Math.pow(b.x + 0.5 - L.x, 2) + Math.pow(b.y + 0.5 - L.y, 2) + Math.pow(b.z + 0.5 - L.z, 2);
          const atten = (L.lv / 10) / (1 + d2 * 0.14);
          lum += atten * 0.95;
          ar += L.rgb[0] * atten * 0.25;
          ag += L.rgb[1] * atten * 0.25;
          ab += L.rgb[2] * atten * 0.25;
        }
        return { shade: Math.min(1.5, baseShade * lum), addRgb: [ar, ag, ab] };
      };

      const projPt = (wx, wy, wz) => {
        const c = this.worldToCam(wx, wy, wz, cam);
        if (c[2] <= 0.15) return null;
        return { x: w / 2 + (c[0] / c[2]) * fov, y: h / 2 - (c[1] / c[2]) * fov, z: c[2] };
      };

      const drawList = [];
      this.activeWorld.blocks.forEach((b) => {
        const distSq = Math.pow(b.x + 0.5 - cam.x, 2) + Math.pow(b.y + 0.5 - cam.y, 2) + Math.pow(b.z + 0.5 - cam.z, 2);
        if (distSq > 900) return;

        const sz = b.size || 1.0;
        const off = (1.0 - sz) * 0.5;
        const isHover = this.hoverHit && this.hoverHit.block === b;

        // 形状1：丸（球体）
        if (b.shape === 'sphere') {
          const pc = projPt(b.x + 0.5, b.y + 0.5, b.z + 0.5);
          if (!pc) return;
          const lt = computeLight(b, 1.0);
          drawList.push({
            kind: 'sphere', cx: pc.x, cy: pc.y, r: Math.max(3, (fov * 0.52 * sz) / pc.z),
            z: pc.z, color: shadeHex(b.color, lt.shade, lt.addRgb), hiColor: shadeHex(b.color, lt.shade * 1.35, lt.addRgb),
            block: b, isHover
          });
          return;
        }

        // 形状2：三角柱 / 四角錐
        if (b.shape === 'prism' || b.shape === 'pyramid') {
          const faces = b.shape === 'prism' ? PRISM_FACES : PYRAMID_FACES;
          for (let f = 0; f < faces.length; f++) {
            const face = faces[f];
            const pts = []; let avgZ = 0; let valid = true;
            for (let k = 0; k < face.v.length; k++) {
              const p = projPt(b.x + off + face.v[k][0] * sz, b.y + off + face.v[k][1] * sz, b.z + off + face.v[k][2] * sz);
              if (!p) { valid = false; break; }
              pts.push(p); avgZ += p.z;
            }
            if (!valid) continue;
            const lt = computeLight(b, face.shade);
            drawList.push({
              kind: 'poly', pts, z: avgZ / face.v.length,
              color: shadeHex(b.color, lt.shade, lt.addRgb),
              texUrl: null, block: b, isTop: f === 1, isHover
            });
          }
          return;
        }

        // 形状3：標準立方体（サイズ対応）
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f];
          if (sz >= 0.99) {
            const nb = this.activeWorld.getBlock(b.x + face.n[0], b.y + face.n[1], b.z + face.n[2]);
            if (nb && nb.shape === 'cube' && (nb.size || 1.0) >= 0.99) continue;
          }
          const fcx = b.x + 0.5 + face.n[0] * 0.5 * sz;
          const fcy = b.y + 0.5 + face.n[1] * 0.5 * sz;
          const fcz = b.z + 0.5 + face.n[2] * 0.5 * sz;
          if ((fcx - cam.x) * face.n[0] + (fcy - cam.y) * face.n[1] + (fcz - cam.z) * face.n[2] >= 0) continue;

          const pts = []; let avgZ = 0; let valid = true;
          for (let k = 0; k < 4; k++) {
            const p = projPt(b.x + off + face.v[k][0] * sz, b.y + off + face.v[k][1] * sz, b.z + off + face.v[k][2] * sz);
            if (!p) { valid = false; break; }
            pts.push(p); avgZ += p.z;
          }
          if (!valid) continue;
          const texUrl = b.textures ? (b.textures[face.name] || b.textures.all || null) : null;
          const lt = computeLight(b, face.shade);
          drawList.push({
            kind: 'poly', pts, z: avgZ * 0.25,
            color: shadeHex(b.color, lt.shade, lt.addRgb),
            texUrl, block: b, isTop: face.name === 'top', isHover
          });
        }
      });

      drawList.sort((a, b) => b.z - a.z);

      for (let i = 0; i < drawList.length; i++) {
        const item = drawList[i];
        if (item.kind === 'sphere') {
          const g = ctx.createRadialGradient(item.cx - item.r * 0.3, item.cy - item.r * 0.3, item.r * 0.1, item.cx, item.cy, item.r);
          g.addColorStop(0, item.hiColor);
          g.addColorStop(1, item.color);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(item.cx, item.cy, item.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = item.isHover ? hoverColor : 'rgba(15,23,42,0.4)';
          ctx.lineWidth = item.isHover ? 2.6 : 1;
          ctx.stroke();
          continue;
        }
        const pts = item.pts;
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
        ctx.closePath(); ctx.fill();

        if (item.texUrl && pts.length === 4 && typeof Image !== 'undefined') {
          let img = this.texCache[item.texUrl];
          if (!img) { img = new Image(); img.src = item.texUrl; this.texCache[item.texUrl] = img; }
          if (img.complete && img.naturalWidth > 0) drawTexturedQuad(ctx, img, pts);
        }

        ctx.strokeStyle = item.isHover ? hoverColor : 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = item.isHover ? 2.6 : 0.9;
        ctx.stroke();

        if (this.mode === 'create' && item.isTop && item.block.program && item.block.program.nodes && item.block.program.nodes.length > 0) {
          const cx = (pts[0].x + pts[Math.min(2, pts.length - 1)].x) / 2;
          const cy = (pts[0].y + pts[Math.min(2, pts.length - 1)].y) / 2;
          ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('⚙️', cx, cy + 4);
        }
      }

      if (this.mode === 'create') {
        const sp = this.editWorld.startPos;
        const pBot = projPt(sp.x + 0.5, sp.y, sp.z + 0.5);
        const pTop = projPt(sp.x + 0.5, sp.y + 1.5, sp.z + 0.5);
        if (pBot && pTop) {
          ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(pBot.x, pBot.y); ctx.lineTo(pTop.x, pTop.y); ctx.stroke();
          ctx.fillStyle = '#4ade80'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('🚩 START', pTop.x, pTop.y - 6);
        }
      }

      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i]; const pr = projPt(pt.x, pt.y, pt.z);
        if (!pr) continue;
        const sz = Math.max(2, 18 / pr.z);
        ctx.fillStyle = pt.color; ctx.fillRect(pr.x - sz / 2, pr.y - sz / 2, sz, sz);
      }

      // 左上座標＆モード表示
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath(); ctx.roundRect(12, this.mode === 'play' ? 54 : 12, 265, 28, 7); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
      ctx.fillText(`📍 X:${Math.floor(cam.x)} Y:${Math.floor(cam.y)} Z:${Math.floor(cam.z)} | 🧱 ${this.activeWorld.blocks.size}${isLighting ? ' | 💡明暗' : ''}`, 20, (this.mode === 'play' ? 54 : 12) + 18);

      if (this.isPointerLocked || this.mode === 'play') {
        ctx.strokeStyle = hoverColor; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 9, h / 2); ctx.lineTo(w / 2 + 9, h / 2);
        ctx.moveTo(w / 2, h / 2 - 9); ctx.lineTo(w / 2, h / 2 + 9);
        ctx.stroke();
      }
      if (!this.isPointerLocked && !this.isModalOpen) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
        ctx.beginPath(); ctx.roundRect(w / 2 - 205, h - 54, 410, 34, 8); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🖱️ 画面クリックでマウス固定｜配置中は右クリック長押しで連続設置！', w / 2, h - 33);
      }
      if (this.mode === 'play' && this.hoverHit) {
        const hb = this.hoverHit.block;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath(); ctx.roundRect(w / 2 - 95, h / 2 + 18, 190, 26, 6); ctx.fill();
        ctx.fillStyle = hb.unbreakable ? '#7dd3fc' : '#fde047';
        ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(hb.unbreakable ? '🛡️ 壊れないブロック' : `❤️ 硬さ(HP): ${hb.hp} / ${hb.maxHp}`, w / 2, h / 2 + 35);
      }
    }
  }

  global.WM3D.Engine3D = Engine3D;
})(window);
