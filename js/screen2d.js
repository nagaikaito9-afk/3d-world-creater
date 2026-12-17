/**
 * 3Dワールドメーカー (3DWM) v1.2 - Scratch風 2Dプログラム画面＆プレイ時2Dランタイム
 * ・2D画面ブロックをクリックすると開く専用エディタ
 * ・スプライト配置（ドラッグ移動・形/色/テキスト/画像）＋ Scratch風イベント＆アクションブロック
 * ・3Dワールドの標準変数「力」やカスタム変数と完全共有（商人ショップ・ミニゲームが自由自在！）
 */
(function (global) {
  'use strict';

  global.WM3D = global.WM3D || {};

  const S2D_EVENTS = [
    { id: 'click',     label: '🖱️ このスプライトをクリックした時' },
    { id: 'open',      label: '🚩 2D画面が開いた時' },
    { id: 'tick',      label: '🔄 ずっと（毎フレーム）' },
    { id: 'key_up',    label: '⬆️ 上キー / W を押している間' },
    { id: 'key_down',  label: '⬇️ 下キー / S を押している間' },
    { id: 'key_left',  label: '⬅️ 左キー / A を押している間' },
    { id: 'key_right', label: '➡️ 右キー / D を押している間' },
    { id: 'key_space', label: '␣ Spaceキーを押している間' },
    { id: 'touch',     label: '💥 別のスプライトに触れた時' }
  ];

  const S2D_ACTIONS = [
    { type: 'if_var_gte',    color: '#f59e0b', label: '🔀 もし 3D変数 ≥ 値 (未満なら中止)', defaultCfg: { varName: 'coin', value: 5 } },
    { type: 'if_var_eq',     color: '#f59e0b', label: '🔀 もし 3D変数 = 値 (違えば中止)',   defaultCfg: { varName: 'coin', value: 0 } },
    { type: 'var_add',       color: '#ec4899', label: '📦 3D変数を増減する',                 defaultCfg: { varName: 'coin', amount: 1 } },
    { type: 'var_set',       color: '#ec4899', label: '📦 3D変数に代入する',                 defaultCfg: { varName: 'coin', value: '0' } },
    { type: 'if_has_item',   color: '#a855f7', label: '🎒 もし アイテム所持 (無ければ中止)', defaultCfg: { itemName: 'カギ', count: 1 } },
    { type: 'inv_give',      color: '#9333ea', label: '🎒 アイテム付与 (3D連携)',            defaultCfg: { itemName: 'カギ', count: 1 } },
    { type: 'inv_remove',    color: '#7e22ce', label: '🎒 アイテム削除 (3D連携)',            defaultCfg: { itemName: 'カギ', count: 1 } },
    { type: 'status_give',   color: '#f97316', label: '🔥 状態付与 (3D連携)',                defaultCfg: { statusName: 'パワーUP', duration: 10 } },
    { type: 'status_remove', color: '#c2410c', label: '🔥 状態削除 (3D連携)',                defaultCfg: { statusName: 'パワーUP' } },
    { type: 'power_add',     color: '#db2777', label: '💪 3Dの「力」を増減',                 defaultCfg: { amount: 1 } },
    { type: 'hp_heal',       color: '#16a34a', label: '💖 プレイヤーHP増減',                 defaultCfg: { amount: 5 } },
    { type: 'player_speed',  color: '#06b6d4', label: '⚡ プレイヤースピード変更',           defaultCfg: { speed: 9 } },
    { type: 'player_jump',   color: '#0891b2', label: '🦘 プレイヤージャンプ力変更',         defaultCfg: { jumpPower: 12 } },
    { type: 'move_xy',       color: '#38bdf8', label: '🏃 スプライトX・Y移動',               defaultCfg: { dx: 4, dy: 0 } },
    { type: 'set_xy',        color: '#38bdf8', label: '📍 スプライト座標指定',               defaultCfg: { x: 320, y: 200 } },
    { type: 'set_vis',       color: '#8b5cf6', label: '👁️ 表示 / 隠す切替',                  defaultCfg: { visible: true } },
    { type: 'set_color',     color: '#8b5cf6', label: '🎨 スプライト色変更',                 defaultCfg: { color: '#facc15' } },
    { type: 'set_text',      color: '#8b5cf6', label: '💬 スプライト文字変更',               defaultCfg: { text: 'ありがとう！' } },
    { type: 'msg',           color: '#10b981', label: '📢 メッセージを表示',                 defaultCfg: { text: '購入しました！' } },
    { type: 'sound',         color: '#10b981', label: '🔊 効果音を鳴らす',                   defaultCfg: { sound: 'coin' } },
    { type: 'close',         color: '#64748b', label: '🚪 2D画面を閉じて3Dへ戻る',           defaultCfg: {} }
  ];

  function createShopTemplate2D() {
    return {
      title: '🏪 商人のアイテムショップ',
      bgColor: '#0f172a',
      sprites: [
        {
          id: 'sp1', name: '看板', x: 320, y: 55, w: 420, h: 50,
          shape: 'rect', color: '#1e293b', textColor: '#facc15',
          text: '🏪 ようこそ！コインで「力」を強化しよう！',
          visible: true, imageData: null, scripts: []
        },
        {
          id: 'sp2', name: '力+1を買う', x: 200, y: 190, w: 220, h: 72,
          shape: 'rect', color: '#10b981', textColor: '#ffffff',
          text: '💪 力 +1 (5コイン)',
          visible: true, imageData: null,
          scripts: [
            {
              event: 'click',
              actions: [
                { type: 'if_var_gte', varName: 'coin', value: 5 },
                { type: 'var_add', varName: 'coin', amount: -5 },
                { type: 'power_add', amount: 1 },
                { type: 'sound', sound: 'powerup' },
                { type: 'msg', text: '💪 力 +1 を購入しました！' }
              ]
            }
          ]
        },
        {
          id: 'sp3', name: 'カギを買う', x: 450, y: 190, w: 210, h: 72,
          shape: 'rect', color: '#9333ea', textColor: '#ffffff',
          text: '🗝️ カギを買う (5コイン)',
          visible: true, imageData: null,
          scripts: [
            {
              event: 'click',
              actions: [
                { type: 'if_var_gte', varName: 'coin', value: 5 },
                { type: 'var_add', varName: 'coin', amount: -5 },
                { type: 'inv_give', itemName: 'カギ', icon: '🗝️', count: 1 },
                { type: 'sound', sound: 'coin' },
                { type: 'msg', text: '🗝️ カギを手に入れた！' }
              ]
            }
          ]
        },
        {
          id: 'sp5', name: 'お試しコイン', x: 180, y: 315, w: 190, h: 48,
          shape: 'rect', color: '#f59e0b', textColor: '#0f172a',
          text: '🪙 お小遣い (+5コイン)',
          visible: true, imageData: null,
          scripts: [
            {
              event: 'click',
              actions: [
                { type: 'var_add', varName: 'coin', amount: 5 },
                { type: 'sound', sound: 'coin' },
                { type: 'msg', text: '🪙 5コインもらった！' }
              ]
            }
          ]
        },
        {
          id: 'sp4', name: '閉じるボタン', x: 440, y: 315, w: 180, h: 48,
          shape: 'rect', color: '#475569', textColor: '#ffffff',
          text: '🚪 お店を出る',
          visible: true, imageData: null,
          scripts: [
            { event: 'click', actions: [{ type: 'close' }] }
          ]
        }
      ]
    };
  }

  function createMiniGameTemplate2D() {
    return {
      title: '🎮 2Dコイン集めミニゲーム',
      bgColor: '#0c162d',
      sprites: [
        {
          id: 'sp1', name: 'プレイヤー', x: 140, y: 200, w: 48, h: 48,
          shape: 'circle', color: '#38bdf8', textColor: '#0f172a',
          text: '😀', visible: true, imageData: null,
          scripts: [
            { event: 'key_up',    actions: [{ type: 'move_xy', dx: 0, dy: -5 }] },
            { event: 'key_down',  actions: [{ type: 'move_xy', dx: 0, dy: 5 }] },
            { event: 'key_left',  actions: [{ type: 'move_xy', dx: -5, dy: 0 }] },
            { event: 'key_right', actions: [{ type: 'move_xy', dx: 5, dy: 0 }] }
          ]
        },
        {
          id: 'sp2', name: 'コイン', x: 460, y: 200, w: 44, h: 44,
          shape: 'star', color: '#facc15', textColor: '#0f172a',
          text: '🪙', visible: true, imageData: null,
          scripts: [
            {
              event: 'touch', touchTarget: 'プレイヤー',
              actions: [
                { type: 'var_add', varName: 'coin', amount: 10 },
                { type: 'sound', sound: 'coin' },
                { type: 'msg', text: '🪙 コイン +10 ゲット！' },
                { type: 'set_vis', visible: false }
              ]
            }
          ]
        },
        {
          id: 'sp3', name: '戻るボタン', x: 545, y: 360, w: 140, h: 40,
          shape: 'rect', color: '#475569', textColor: '#ffffff',
          text: '🚪 3Dへ戻る', visible: true, imageData: null,
          scripts: [{ event: 'click', actions: [{ type: 'close' }] }]
        }
      ]
    };
  }

  function drawSpriteOnCanvas(ctx, sp, imgCache, isSelected) {
    if (!sp.visible && !isSelected) return;
    ctx.save();
    if (!sp.visible) ctx.globalAlpha = 0.35;

    const x = sp.x - sp.w / 2;
    const y = sp.y - sp.h / 2;

    if (sp.shape === 'image' && sp.imageData) {
      let img = imgCache[sp.imageData];
      if (!img && typeof Image !== 'undefined') {
        img = new Image();
        img.src = sp.imageData;
        imgCache[sp.imageData] = img;
      }
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, x, y, sp.w, sp.h);
      } else {
        ctx.fillStyle = sp.color || '#38bdf8';
        ctx.fillRect(x, y, sp.w, sp.h);
      }
    } else if (sp.shape === 'circle') {
      ctx.fillStyle = sp.color || '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, sp.w / 2, sp.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sp.shape === 'star') {
      ctx.fillStyle = sp.color || '#facc15';
      ctx.beginPath();
      const spikes = 5;
      const outerR = Math.min(sp.w, sp.h) / 2;
      const innerR = outerR * 0.45;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / spikes - Math.PI / 2;
        const px = sp.x + Math.cos(a) * r;
        const py = sp.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = sp.color || '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(x, y, sp.w, sp.h, 10);
      ctx.fill();
    }

    if (sp.text) {
      ctx.fillStyle = sp.textColor || '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.text, sp.x, sp.y);
    }

    if (isSelected) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(x - 3, y - 3, sp.w + 6, sp.h + 6);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /**
   * プレイモード用 2D画面ランタイム（Scratch風実行エンジン）
   */
  class Screen2DPlayer {
    constructor(dom, callbacks) {
      this.dom = dom;
      this.cb = callbacks || {};
      this.canvas = dom.canvas;
      this.ctx = this.canvas.getContext('2d');
      this.active = false;
      this.data = null;
      this.runtime = null;
      this.onClose = null;
      this.keys = new Set();
      this.imgCache = {};
      this.rafId = null;

      this._bind();
    }

    open(screenData, runtime, onClose) {
      const base = screenData && Array.isArray(screenData.sprites)
        ? screenData
        : createShopTemplate2D();
      this.data = JSON.parse(JSON.stringify(base));
      this.runtime = runtime;
      this.onClose = onClose;
      this.active = true;
      this.keys.clear();

      this.dom.title.textContent = this.data.title || '🎮 2D画面';
      this.dom.modal.classList.remove('hidden');
      this._updateHud();

      // 画面が開いた時イベントを実行
      this.data.sprites.forEach((sp) => this._runSpriteEvent(sp, 'open'));

      const loop = () => {
        if (!this.active) return;
        this._step();
        this._draw();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    close() {
      if (!this.active) return;
      this.active = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      this.keys.clear();
      this.dom.modal.classList.add('hidden');
      const cb = this.onClose;
      this.onClose = null;
      if (typeof cb === 'function') cb();
    }

    _updateHud() {
      if (!this.runtime || !this.dom.hud) return;
      const parts = [`<span>💪 力: <strong>${this.runtime.getPower()}</strong></span>`];
      const allVars = this.runtime.getAllVars ? this.runtime.getAllVars() : {};
      Object.entries(allVars).forEach(([k, v]) => {
        parts.push(`<span>📦 ${k}: <strong>${v}</strong></span>`);
      });
      this.dom.hud.innerHTML = parts.join('');
    }

    _runActions(sp, actions) {
      if (!Array.isArray(actions)) return;
      for (let i = 0; i < actions.length; i++) {
        if (!this.active) return;
        const act = actions[i];
        if (act.type === 'if_var_gte') {
          const cur = Number(this.runtime.getVar(act.varName || 'coin')) || 0;
          if (cur < (Number(act.value) || 0)) {
            if (this.runtime.showMessage) this.runtime.showMessage(`⚠️ ${act.varName || 'coin'} が足りません！`);
            return;
          }
        } else if (act.type === 'if_var_eq') {
          const cur = this.runtime.getVar(act.varName || 'coin');
          if (String(cur) !== String(act.value ?? 0)) return;
        } else if (act.type === 'if_has_item') {
          const has = this.runtime.hasItem ? this.runtime.hasItem(act.itemName || 'カギ', Number(act.count ?? 1)) : false;
          if (!has) {
            if (this.runtime.showMessage) this.runtime.showMessage(`⚠️ ${act.itemName || 'カギ'} を持っていません！`);
            return;
          }
        } else if (act.type === 'inv_give') {
          if (this.runtime.giveItem) this.runtime.giveItem(act.itemName || 'カギ', Number(act.count ?? 1));
          this._updateHud();
        } else if (act.type === 'inv_remove') {
          if (this.runtime.removeItem) this.runtime.removeItem(act.itemName || 'カギ', Number(act.count ?? 1));
          this._updateHud();
        } else if (act.type === 'status_give') {
          if (this.runtime.giveStatus) this.runtime.giveStatus(act.statusName || 'パワーUP', Number(act.duration ?? 10));
          this._updateHud();
        } else if (act.type === 'status_remove') {
          if (this.runtime.removeStatus) this.runtime.removeStatus(act.statusName || 'パワーUP');
          this._updateHud();
        } else if (act.type === 'hp_heal') {
          const a = Number(act.amount ?? 5);
          if (a >= 0 && this.runtime.healPlayer) this.runtime.healPlayer(a);
          else if (a < 0 && this.runtime.damagePlayer) this.runtime.damagePlayer(-a);
          this._updateHud();
        } else if (act.type === 'player_speed') {
          if (this.runtime.setPlayerSpeed) this.runtime.setPlayerSpeed(Number(act.speed) || 9);
        } else if (act.type === 'player_jump') {
          if (this.runtime.setPlayerJump) this.runtime.setPlayerJump(Number(act.jumpPower) || 12);
        } else if (act.type === 'var_add') {
          const cur = Number(this.runtime.getVar(act.varName || 'coin')) || 0;
          this.runtime.setVar(act.varName || 'coin', cur + (Number(act.amount) || 0));
          this._updateHud();
        } else if (act.type === 'var_set') {
          this.runtime.setVar(act.varName || 'coin', act.value ?? 0);
          this._updateHud();
        } else if (act.type === 'power_add') {
          this.runtime.setPower(this.runtime.getPower() + (Number(act.amount) || 1));
          this._updateHud();
        } else if (act.type === 'move_xy') {
          sp.x = Math.max(20, Math.min(620, sp.x + (Number(act.dx) || 0)));
          sp.y = Math.max(20, Math.min(380, sp.y + (Number(act.dy) || 0)));
        } else if (act.type === 'set_xy') {
          sp.x = Number(act.x) || 320;
          sp.y = Number(act.y) || 200;
        } else if (act.type === 'set_vis') {
          sp.visible = !!act.visible;
        } else if (act.type === 'set_color') {
          sp.color = act.color || '#facc15';
        } else if (act.type === 'set_text') {
          sp.text = String(act.text ?? '');
        } else if (act.type === 'msg') {
          if (this.runtime.showMessage) this.runtime.showMessage(String(act.text || ''));
        } else if (act.type === 'sound') {
          if (this.runtime.playSound) this.runtime.playSound(act.sound || 'coin');
        } else if (act.type === 'close') {
          this.close();
          return;
        }
      }
    }

    _runSpriteEvent(sp, evName) {
      if (!sp.scripts) return;
      sp.scripts.forEach((sc) => {
        if (sc.event === evName) this._runActions(sp, sc.actions);
      });
    }

    _spritesOverlap(a, b) {
      if (!a.visible || !b.visible) return false;
      return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
    }

    _step() {
      if (!this.data) return;
      this.data.sprites.forEach((sp) => {
        if (!sp.visible) return;
        this._runSpriteEvent(sp, 'tick');
        if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) this._runSpriteEvent(sp, 'key_up');
        if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) this._runSpriteEvent(sp, 'key_down');
        if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) this._runSpriteEvent(sp, 'key_left');
        if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) this._runSpriteEvent(sp, 'key_right');
        if (this.keys.has('Space')) this._runSpriteEvent(sp, 'key_space');

        (sp.scripts || []).forEach((sc) => {
          if (sc.event === 'touch' && sc.touchTarget) {
            const target = this.data.sprites.find((o) => o !== sp && o.name === sc.touchTarget);
            if (target && this._spritesOverlap(sp, target)) {
              this._runActions(sp, sc.actions);
            }
          }
        });
      });
    }

    _draw() {
      const ctx = this.ctx;
      ctx.fillStyle = this.data.bgColor || '#0f172a';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.data.sprites.forEach((sp) => drawSpriteOnCanvas(ctx, sp, this.imgCache, false));
    }

    _bind() {
      this.dom.btnClose.addEventListener('click', () => this.close());
      this.canvas.addEventListener('mousedown', (e) => {
        if (!this.active || !this.data) return;
        const rect = this.canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
        const my = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
        for (let i = this.data.sprites.length - 1; i >= 0; i--) {
          const sp = this.data.sprites[i];
          if (!sp.visible) continue;
          if (Math.abs(mx - sp.x) <= sp.w / 2 && Math.abs(my - sp.y) <= sp.h / 2) {
            this._runSpriteEvent(sp, 'click');
            break;
          }
        }
      });
      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.key === 'Escape') { this.close(); return; }
        this.keys.add(e.code);
      });
      window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    }
  }

  /**
   * 作成モード用 Scratch風 2Dプログラムエディタ
   */
  class Screen2DEditor {
    constructor(dom, onSave) {
      this.dom = dom;
      this.onSave = onSave;
      this.canvas = dom.canvas;
      this.ctx = this.canvas.getContext('2d');
      this.data = null;
      this.selectedSpriteId = null;
      this.draggingSprite = null;
      this.dragOffX = 0;
      this.dragOffY = 0;
      this.imgCache = {};
      this.nextSpId = 10;

      this._bind();
    }

    open(screenData, saveCb, worldRef) {
      this.onSave = saveCb || this.onSave;
      this.worldRef = worldRef || this.worldRef;
      this.data = screenData && Array.isArray(screenData.sprites)
        ? JSON.parse(JSON.stringify(screenData))
        : createShopTemplate2D();
      this.selectedSpriteId = this.data.sprites[0] ? this.data.sprites[0].id : null;
      this.dom.titleInput.value = this.data.title || '2D画面';
      this.dom.bgInput.value = this.data.bgColor || '#0f172a';
      this.dom.modal.classList.remove('hidden');
      this._renderAll();
    }

    close(apply) {
      if (apply && this.data && typeof this.onSave === 'function') {
        this.data.title = this.dom.titleInput.value || '2D画面';
        this.data.bgColor = this.dom.bgInput.value || '#0f172a';
        this.onSave(JSON.parse(JSON.stringify(this.data)));
      }
      this.dom.modal.classList.add('hidden');
    }

    _getSelected() {
      if (!this.data) return null;
      return this.data.sprites.find((s) => s.id === this.selectedSpriteId) || null;
    }

    _renderAll() {
      this._renderSpriteList();
      this._renderSpriteProps();
      this._renderScripts();
      this._drawStage();
    }

    _drawStage() {
      if (!this.data) return;
      const ctx = this.ctx;
      ctx.fillStyle = this.dom.bgInput.value || this.data.bgColor || '#0f172a';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      // 薄いグリッド
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < 640; x += 32) { ctx.moveTo(x, 0); ctx.lineTo(x, 400); }
      for (let y = 0; y < 400; y += 32) { ctx.moveTo(0, y); ctx.lineTo(640, y); }
      ctx.stroke();

      this.data.sprites.forEach((sp) => {
        drawSpriteOnCanvas(ctx, sp, this.imgCache, sp.id === this.selectedSpriteId);
      });
    }

    _renderSpriteList() {
      const box = this.dom.spriteList;
      box.innerHTML = '';
      this.data.sprites.forEach((sp) => {
        const el = document.createElement('div');
        el.className = 's2d-sp-item' + (sp.id === this.selectedSpriteId ? ' active' : '');
        el.innerHTML = `<span class="s2d-swatch" style="background:${sp.color}"></span><span>${sp.name}</span>`;
        el.addEventListener('click', () => {
          this.selectedSpriteId = sp.id;
          this._renderAll();
        });
        box.appendChild(el);
      });
    }

    _renderSpriteProps() {
      const box = this.dom.spriteProps;
      const sp = this._getSelected();
      box.innerHTML = '';
      if (!sp) {
        box.innerHTML = '<div class="insp-hint">スプライトを選択してください</div>';
        return;
      }
      const addField = (label, type, val, onChg) => {
        const row = document.createElement('label');
        row.className = 's2d-prop-row';
        row.innerHTML = `<span>${label}</span>`;
        const inp = document.createElement('input');
        inp.type = type;
        if (type === 'checkbox') inp.checked = !!val; else inp.value = val;
        inp.addEventListener('input', () => {
          onChg(type === 'checkbox' ? inp.checked : (type === 'number' ? Number(inp.value) : inp.value));
          this._drawStage();
          if (label === '名前' || label === '色') this._renderSpriteList();
        });
        row.appendChild(inp);
        box.appendChild(row);
      };

      addField('名前', 'text', sp.name, (v) => { sp.name = v; });
      addField('文字', 'text', sp.text || '', (v) => { sp.text = v; });
      addField('色', 'color', sp.color || '#38bdf8', (v) => { sp.color = v; });
      addField('文字色', 'color', sp.textColor || '#ffffff', (v) => { sp.textColor = v; });
      addField('幅', 'number', sp.w, (v) => { sp.w = Math.max(16, v || 60); });
      addField('高さ', 'number', sp.h, (v) => { sp.h = Math.max(16, v || 40); });
      addField('初期表示', 'checkbox', sp.visible, (v) => { sp.visible = v; });

      // 形セレクト
      const shapeRow = document.createElement('label');
      shapeRow.className = 's2d-prop-row';
      shapeRow.innerHTML = '<span>形</span>';
      const sel = document.createElement('select');
      [['rect', '四角・ボタン'], ['circle', '丸'], ['star', '星'], ['image', '画像']].forEach(([v, l]) => {
        const o = document.createElement('option');
        o.value = v; o.textContent = l;
        if (sp.shape === v) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', () => { sp.shape = sel.value; this._drawStage(); });
      shapeRow.appendChild(sel);
      box.appendChild(shapeRow);

      // 画像読込
      const imgRow = document.createElement('label');
      imgRow.className = 's2d-prop-row';
      imgRow.innerHTML = '<span>画像読込</span>';
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/*';
      file.addEventListener('change', () => {
        const f = file.files && file.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          sp.imageData = reader.result;
          sp.shape = 'image';
          this._renderAll();
        };
        reader.readAsDataURL(f);
      });
      imgRow.appendChild(file);
      box.appendChild(imgRow);
    }

    _renderScripts() {
      const box = this.dom.scriptArea;
      const sp = this._getSelected();
      box.innerHTML = '';
      if (!sp) return;

      // イベント追加バー
      const addBar = document.createElement('div');
      addBar.className = 's2d-add-bar';
      const evSel = document.createElement('select');
      S2D_EVENTS.forEach((ev) => {
        const o = document.createElement('option');
        o.value = ev.id; o.textContent = ev.label;
        evSel.appendChild(o);
      });
      const addEvBtn = document.createElement('button');
      addEvBtn.className = 'btn btn-mini';
      addEvBtn.textContent = '＋ イベント追加';
      addEvBtn.addEventListener('click', () => {
        sp.scripts = sp.scripts || [];
        sp.scripts.push({ event: evSel.value, touchTarget: '', actions: [] });
        this._renderScripts();
      });
      addBar.appendChild(evSel);
      addBar.appendChild(addEvBtn);
      box.appendChild(addBar);

      (sp.scripts || []).forEach((sc, sIdx) => {
        const card = document.createElement('div');
        card.className = 's2d-script-card';
        const evInfo = S2D_EVENTS.find((e) => e.id === sc.event) || { label: sc.event };

        const head = document.createElement('div');
        head.className = 's2d-script-head';
        head.innerHTML = `<span>${evInfo.label}</span>`;
        const delSc = document.createElement('button');
        delSc.className = 'btn btn-danger-mini';
        delSc.textContent = '×';
        delSc.addEventListener('click', () => {
          sp.scripts.splice(sIdx, 1);
          this._renderScripts();
        });
        head.appendChild(delSc);
        card.appendChild(head);

        if (sc.event === 'touch') {
          const tRow = document.createElement('label');
          tRow.className = 's2d-act-inline';
          tRow.innerHTML = '<span>対象スプライト名:</span>';
          const tinp = document.createElement('input');
          tinp.value = sc.touchTarget || '';
          tinp.addEventListener('input', () => { sc.touchTarget = tinp.value; });
          tRow.appendChild(tinp);
          card.appendChild(tRow);
        }

        // アクションブロック一覧（色分け＆▲▼順番入替つき）
        (sc.actions || []).forEach((act, aIdx) => {
          const aDef = S2D_ACTIONS.find((a) => a.type === act.type) || { label: act.type, color: '#38bdf8' };
          const row = document.createElement('div');
          row.className = 's2d-act-block';
          row.style.borderLeftColor = aDef.color || '#38bdf8';
          const top = document.createElement('div');
          top.className = 's2d-act-top';
          top.innerHTML = `<span>${aDef.label}</span>`;
          const btnGrp = document.createElement('div');
          btnGrp.className = 's2d-act-btns';
          if (aIdx > 0) {
            const upB = document.createElement('button');
            upB.className = 's2d-mv-btn'; upB.textContent = '▲';
            upB.addEventListener('click', () => {
              const tmp = sc.actions[aIdx - 1]; sc.actions[aIdx - 1] = sc.actions[aIdx]; sc.actions[aIdx] = tmp;
              this._renderScripts();
            });
            btnGrp.appendChild(upB);
          }
          if (aIdx < sc.actions.length - 1) {
            const dnB = document.createElement('button');
            dnB.className = 's2d-mv-btn'; dnB.textContent = '▼';
            dnB.addEventListener('click', () => {
              const tmp = sc.actions[aIdx + 1]; sc.actions[aIdx + 1] = sc.actions[aIdx]; sc.actions[aIdx] = tmp;
              this._renderScripts();
            });
            btnGrp.appendChild(dnB);
          }
          const delA = document.createElement('button');
          delA.className = 's2d-x-btn';
          delA.textContent = '×';
          delA.addEventListener('click', () => { sc.actions.splice(aIdx, 1); this._renderScripts(); });
          btnGrp.appendChild(delA);
          top.appendChild(btnGrp);
          row.appendChild(top);

          const fields = document.createElement('div');
          fields.className = 's2d-act-fields';
          const addF = (lbl, key, type) => {
            const l = document.createElement('label');
            l.innerHTML = `<span>${lbl}</span>`;
            const i = document.createElement('input');
            i.type = type;
            if (type === 'checkbox') i.checked = !!act[key]; else i.value = act[key] ?? '';
            i.addEventListener('input', () => {
              act[key] = type === 'checkbox' ? i.checked : (type === 'number' ? Number(i.value) : i.value);
            });
            l.appendChild(i);
            fields.appendChild(l);
          };

          const addRefSel = (lbl, key, list) => {
            const l = document.createElement('label');
            l.innerHTML = `<span>${lbl}</span>`;
            if (list && list.length > 0) {
              const s = document.createElement('select');
              if (!list.includes(act[key])) act[key] = list[0];
              list.forEach((nm) => {
                const o = document.createElement('option');
                o.value = nm; o.textContent = nm;
                if (act[key] === nm) o.selected = true;
                s.appendChild(o);
              });
              s.addEventListener('change', () => { act[key] = s.value; });
              l.appendChild(s);
            } else {
              const i = document.createElement('input');
              i.type = 'text'; i.value = act[key] ?? '';
              i.addEventListener('input', () => { act[key] = i.value; });
              l.appendChild(i);
            }
            fields.appendChild(l);
          };

          const vList = this.worldRef ? this.worldRef.getVarNames() : [];
          const iList = this.worldRef ? this.worldRef.getItemNames() : [];
          const stList = this.worldRef ? this.worldRef.getStatusNames() : [];

          if (act.type === 'if_var_gte' || act.type === 'if_var_eq' || act.type === 'var_set') {
            addRefSel('3D変数', 'varName', vList);
            addF('値', 'value', 'text');
          } else if (act.type === 'if_has_item' || act.type === 'inv_give' || act.type === 'inv_remove') {
            addRefSel('アイテム', 'itemName', iList);
            addF('個数', 'count', 'number');
          } else if (act.type === 'status_give') {
            addRefSel('状態', 'statusName', stList);
            addF('秒数', 'duration', 'number');
          } else if (act.type === 'status_remove') {
            addRefSel('状態', 'statusName', stList);
          } else if (act.type === 'var_add') {
            addRefSel('3D変数', 'varName', vList);
            addF('増減', 'amount', 'number');
          } else if (act.type === 'power_add') {
            addF('増減', 'amount', 'number');
          } else if (act.type === 'hp_heal') {
            addF('HP増減', 'amount', 'number');
          } else if (act.type === 'player_speed') {
            addF('速度', 'speed', 'number');
          } else if (act.type === 'player_jump') {
            addF('ジャンプ', 'jumpPower', 'number');
          } else if (act.type === 'move_xy') {
            addF('dX', 'dx', 'number');
            addF('dY', 'dy', 'number');
          } else if (act.type === 'set_xy') {
            addF('X', 'x', 'number');
            addF('Y', 'y', 'number');
          } else if (act.type === 'set_vis') {
            addF('表示する', 'visible', 'checkbox');
          } else if (act.type === 'set_color') {
            addF('色', 'color', 'color');
          } else if (act.type === 'set_text' || act.type === 'msg') {
            addF('文字', 'text', 'text');
          }
          if (fields.childElementCount > 0) row.appendChild(fields);
          card.appendChild(row);
        });

        // アクション追加バー
        const actAdd = document.createElement('div');
        actAdd.className = 's2d-add-bar';
        const actSel = document.createElement('select');
        S2D_ACTIONS.forEach((a) => {
          const o = document.createElement('option');
          o.value = a.type; o.textContent = a.label;
          actSel.appendChild(o);
        });
        const actBtn = document.createElement('button');
        actBtn.className = 'btn btn-mini';
        actBtn.textContent = '＋ ブロック追加';
        actBtn.addEventListener('click', () => {
          const def = S2D_ACTIONS.find((a) => a.type === actSel.value);
          sc.actions.push({ type: def.type, ...(def.defaultCfg ? JSON.parse(JSON.stringify(def.defaultCfg)) : {}) });
          this._renderScripts();
        });
        actAdd.appendChild(actSel);
        actAdd.appendChild(actBtn);
        card.appendChild(actAdd);

        box.appendChild(card);
      });
    }

    _bind() {
      this.dom.btnSave.addEventListener('click', () => this.close(true));
      this.dom.btnCancel.addEventListener('click', () => this.close(false));
      if (this.dom.btnTest) {
        this.dom.btnTest.addEventListener('click', () => {
          if (this.data && typeof this.dom.onTestPlay === 'function') {
            this.data.title = this.dom.titleInput.value || '2D画面テスト';
            this.data.bgColor = this.dom.bgInput.value || '#0f172a';
            this.dom.onTestPlay(JSON.parse(JSON.stringify(this.data)));
          }
        });
      }
      this.dom.bgInput.addEventListener('input', () => {
        if (this.data) this.data.bgColor = this.dom.bgInput.value;
        this._drawStage();
      });

      this.dom.btnAddSprite.addEventListener('click', () => {
        if (!this.data) return;
        const sp = {
          id: 'sp' + (this.nextSpId++),
          name: 'スプライト' + (this.data.sprites.length + 1),
          x: 320, y: 200, w: 120, h: 52,
          shape: 'rect', color: '#38bdf8', textColor: '#ffffff',
          text: 'ボタン', visible: true, imageData: null, scripts: []
        };
        this.data.sprites.push(sp);
        this.selectedSpriteId = sp.id;
        this._renderAll();
      });

      this.dom.btnDelSprite.addEventListener('click', () => {
        if (!this.data || !this.selectedSpriteId) return;
        this.data.sprites = this.data.sprites.filter((s) => s.id !== this.selectedSpriteId);
        this.selectedSpriteId = this.data.sprites[0] ? this.data.sprites[0].id : null;
        this._renderAll();
      });

      this.dom.btnTplShop.addEventListener('click', () => {
        this.data = createShopTemplate2D();
        this.dom.titleInput.value = this.data.title;
        this.dom.bgInput.value = this.data.bgColor;
        this.selectedSpriteId = this.data.sprites[0].id;
        this._renderAll();
      });

      this.dom.btnTplGame.addEventListener('click', () => {
        this.data = createMiniGameTemplate2D();
        this.dom.titleInput.value = this.data.title;
        this.dom.bgInput.value = this.data.bgColor;
        this.selectedSpriteId = this.data.sprites[0].id;
        this._renderAll();
      });

      // ステージ上でスプライトをドラッグ配置
      this.canvas.addEventListener('mousedown', (e) => {
        if (!this.data) return;
        const rect = this.canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
        const my = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
        for (let i = this.data.sprites.length - 1; i >= 0; i--) {
          const sp = this.data.sprites[i];
          if (Math.abs(mx - sp.x) <= sp.w / 2 && Math.abs(my - sp.y) <= sp.h / 2) {
            this.selectedSpriteId = sp.id;
            this.draggingSprite = sp;
            this.dragOffX = mx - sp.x;
            this.dragOffY = my - sp.y;
            this._renderAll();
            return;
          }
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.draggingSprite) return;
        const rect = this.canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
        const my = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
        this.draggingSprite.x = Math.max(10, Math.min(630, Math.round(mx - this.dragOffX)));
        this.draggingSprite.y = Math.max(10, Math.min(390, Math.round(my - this.dragOffY)));
        this._drawStage();
      });

      window.addEventListener('mouseup', () => { this.draggingSprite = null; });
    }
  }

  global.WM3D.createShopTemplate2D = createShopTemplate2D;
  global.WM3D.createMiniGameTemplate2D = createMiniGameTemplate2D;
  global.WM3D.Screen2DPlayer = Screen2DPlayer;
  global.WM3D.Screen2DEditor = Screen2DEditor;
})(window);
