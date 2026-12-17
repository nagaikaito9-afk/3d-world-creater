/**
 * 3Dワールドメーカー (3DWM) v2.0 - WP画面 / ブロックプログラム画面 統合エディタ
 * ・数値/文字ブロック不要！すべてノードクリック→大画面モーダル内で直接設定
 * ・WP画面専用：型付き変数(数値/文字/ON-OFF)・アイテム(画像対応)・状態の作成管理
 * ・通常ブロック基本設定：硬さ・壊れない・色・大きさ・形・明るさ・6面テクスチャペインター
 */
(function (global) {
  'use strict';

  const WM = global.WM3D;

  const FACE_OPTIONS = [
    { id: 'all',    label: '🧊 全面(6面一括)' },
    { id: 'top',    label: '⬆️ 上面 (top)' },
    { id: 'bottom', label: '⬇️ 底面 (bottom)' },
    { id: 'front',  label: '➡️ 前面 (front)' },
    { id: 'back',   label: '⬅️ 背面 (back)' },
    { id: 'right',  label: '↗️ 右面 (right)' },
    { id: 'left',   label: '↙️ 左面 (left)' }
  ];

  class ProgramEditor {
    constructor(dom, callbacks) {
      this.dom = dom;
      this.cb = callbacks || {};
      this.targetBlock = null;
      this.worldRef = null;
      this.isWorldMode = false;
      this.program = { nodes: [], wires: [] };
      this.textures = {};
      this.nextNodeId = 1;

      this.canvas = dom.canvas;
      this.ctx = this.canvas.getContext('2d');
      this.activeCat = 'all';
      this.selectedNodeId = null;

      this.panX = 0; this.panY = 0; this.zoom = 1.0;
      this.draggingNode = null;
      this.dragMoved = false;
      this.dragStartSX = 0; this.dragStartSY = 0;
      this.dragOffX = 0; this.dragOffY = 0;
      this.isPanning = false;
      this.panStartMX = 0; this.panStartMY = 0;
      this.panStartX = 0; this.panStartY = 0;
      this.wiringStart = null;
      this.hoverPin = null;

      this.paletteDragDef = null;
      this.paletteDragStartX = 0; this.paletteDragStartY = 0;
      this.paletteDragMoved = false;
      this.paletteGhost = null;

      this.texFace = 'all';
      this.texPainting = false;
      this.texCanvas = dom.texCanvas;
      this.texCtx = this.texCanvas ? this.texCanvas.getContext('2d') : null;

      this.mouseSX = 0; this.mouseSY = 0;
      this.mouseWX = 0; this.mouseWY = 0;
      this.rafId = null;

      this._createGhostEl();
      this._bindUI();
      this._bindCanvas();
      this._bindTexturePainter();
    }

    _createGhostEl() {
      const g = document.createElement('div');
      g.className = 'cc-drag-ghost hidden';
      document.body.appendChild(g);
      this.paletteGhost = g;
    }

    screenToWorld(sx, sy) {
      return { x: (sx - this.panX) / this.zoom, y: (sy - this.panY) / this.zoom };
    }

    _initCommon() {
      let maxId = 1;
      this.program.nodes.forEach((n) => {
        const m = /^n(\d+)$/.exec(n.id);
        if (m) maxId = Math.max(maxId, parseInt(m[1], 10) + 1);
      });
      this.nextNodeId = maxId;
      this.selectedNodeId = null;
      this.panX = 0; this.panY = 0; this.zoom = 1.0;
    }

    open(block, worldData) {
      this.isWorldMode = false;
      this.worldRef = worldData || this.worldRef;
      this.targetBlock = block;
      this.program = block.program ? JSON.parse(JSON.stringify(block.program)) : { nodes: [], wires: [] };
      this.textures = block.textures ? JSON.parse(JSON.stringify(block.textures)) : {};
      this._initCommon();

      this.dom.title.textContent = `⚙️ ブロック設定＆プログラム (${block.x}, ${block.y}, ${block.z})`;
      this.dom.hpInput.value = String(block.maxHp || 3);
      this.dom.unbreakableChk.checked = !!block.unbreakable;
      this.dom.colorInput.value = block.color || '#60a5fa';
      if (this.dom.sizeInput) this.dom.sizeInput.value = String(block.size || 1.0);
      if (this.dom.shapeSelect) this.dom.shapeSelect.value = block.shape || 'cube';
      if (this.dom.lightInput) this.dom.lightInput.value = String(block.lightLevel || 0);

      if (this.dom.basicBar) this.dom.basicBar.classList.remove('hidden');
      if (this.dom.wpVarBar) this.dom.wpVarBar.classList.add('hidden');
      if (this.dom.btnToggleTex) this.dom.btnToggleTex.classList.remove('hidden');
      if (this.dom.texPanel) this.dom.texPanel.classList.add('hidden');
      if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');

      this.dom.modal.classList.remove('hidden');
      if (typeof this.cb.onOpenStateChange === 'function') this.cb.onOpenStateChange(true);
      this._renderPalette();
      this._startLoop();
    }

    openWorldProgram(worldData) {
      this.isWorldMode = true;
      this.worldRef = worldData;
      this.targetBlock = { __isWorld: true };
      this.program = worldData.worldProgram ? JSON.parse(JSON.stringify(worldData.worldProgram)) : { nodes: [], wires: [] };
      this.textures = {};
      this._initCommon();

      this.dom.title.textContent = '🌍 ワールドプログラム画面 (WP画面) — 変数・アイテム・状態＆全体ルール';
      if (this.dom.basicBar) this.dom.basicBar.classList.add('hidden');
      if (this.dom.wpVarBar) this.dom.wpVarBar.classList.remove('hidden');
      if (this.dom.btnToggleTex) this.dom.btnToggleTex.classList.add('hidden');
      if (this.dom.texPanel) this.dom.texPanel.classList.add('hidden');
      if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');
      this._renderWpVarBar();

      this.dom.modal.classList.remove('hidden');
      if (typeof this.cb.onOpenStateChange === 'function') this.cb.onOpenStateChange(true);
      this._renderPalette();
      this._startLoop();
    }

    _renderWpVarBar() {
      if (!this.dom.wpVarList || !this.worldRef) return;
      const list = this.dom.wpVarList;
      list.innerHTML = '';

      // 変数チップ
      (this.worldRef.varDefs || []).forEach((vd) => {
        const typeLabel = vd.varType === 'string' ? '文字' : (vd.varType === 'boolean' ? 'ON/OFF' : '数値');
        const chip = document.createElement('div');
        chip.className = 'wp-var-chip';
        chip.innerHTML = `<span>📦 <strong>${vd.name}</strong> [${typeLabel}] = ${vd.initialValue}</span>`;
        const del = document.createElement('button');
        del.className = 's2d-x-btn'; del.textContent = '×';
        del.addEventListener('click', () => { this.worldRef.removeVarDef(vd.name); this._renderWpVarBar(); });
        chip.appendChild(del);
        list.appendChild(chip);
      });

      // アイテムチップ
      (this.worldRef.itemDefs || []).forEach((it) => {
        const chip = document.createElement('div');
        chip.className = 'wp-var-chip wp-item-chip';
        const iconHtml = it.imageData ? `<img src="${it.imageData}" class="wp-mini-img">` : (it.icon || '🗝️');
        chip.innerHTML = `<span>${iconHtml} <strong>${it.name}</strong> (アイテム)</span>`;
        const del = document.createElement('button');
        del.className = 's2d-x-btn'; del.textContent = '×';
        del.addEventListener('click', () => { this.worldRef.removeItemDef(it.name); this._renderWpVarBar(); });
        chip.appendChild(del);
        list.appendChild(chip);
      });

      // 状態チップ
      (this.worldRef.statusDefs || []).forEach((st) => {
        const chip = document.createElement('div');
        chip.className = 'wp-var-chip wp-status-chip';
        chip.style.borderColor = st.color || '#f97316';
        chip.innerHTML = `<span>${st.icon || '🔥'} <strong>${st.name}</strong> (状態)</span>`;
        const del = document.createElement('button');
        del.className = 's2d-x-btn'; del.textContent = '×';
        del.addEventListener('click', () => { this.worldRef.removeStatusDef(st.name); this._renderWpVarBar(); });
        chip.appendChild(del);
        list.appendChild(chip);
      });

      if (list.childElementCount === 0) {
        list.innerHTML = '<span class="wp-var-empty">左の「変数作成 / アイテム作成 / 状態作成」ブロックまたは上のバーから作成してください！</span>';
      }
    }

    close(applyChanges) {
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      this.paletteDragDef = null;
      if (this.paletteGhost) this.paletteGhost.classList.add('hidden');
      if (this.dom.texPanel) this.dom.texPanel.classList.add('hidden');
      if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');

      if (applyChanges && this.targetBlock) {
        if (this.isWorldMode && this.worldRef) {
          this.worldRef.worldProgram = JSON.parse(JSON.stringify(this.program));
          this.program.nodes.forEach((n) => {
            const c = n.cfg || {};
            if (n.type === 'var_create' && c.varName) this.worldRef.addVarDef(c.varName, c.varType || 'number', c.initialValue ?? 0, c.visible !== false);
            if (n.type === 'item_create' && c.itemName) this.worldRef.addItemDef(c.itemName, c.icon || '🗝️', c.imageData || null);
            if (n.type === 'status_create' && c.statusName) this.worldRef.addStatusDef(c.statusName, c.icon || '🔥', c.color || '#f97316', c.imageData || null);
          });
          if (typeof this.cb.onSave === 'function') this.cb.onSave(null, true);
        } else {
          const hp = Math.max(1, Math.min(999, parseInt(this.dom.hpInput.value, 10) || 1));
          this.targetBlock.maxHp = hp;
          this.targetBlock.hp = hp;
          this.targetBlock.unbreakable = !!this.dom.unbreakableChk.checked;
          this.targetBlock.color = this.dom.colorInput.value || this.targetBlock.color;
          if (this.dom.sizeInput) this.targetBlock.size = Math.max(0.4, Math.min(2.0, Number(this.dom.sizeInput.value) || 1.0));
          if (this.dom.shapeSelect) this.targetBlock.shape = this.dom.shapeSelect.value || 'cube';
          if (this.dom.lightInput) this.targetBlock.lightLevel = Math.max(0, Math.min(10, Number(this.dom.lightInput.value) || 0));
          this.targetBlock.textures = JSON.parse(JSON.stringify(this.textures));
          this.targetBlock.program = JSON.parse(JSON.stringify(this.program));
          if (typeof this.cb.onSave === 'function') this.cb.onSave(this.targetBlock, false);
        }
      }
      this.targetBlock = null;
      this.isWorldMode = false;
      this.dom.modal.classList.add('hidden');
      if (typeof this.cb.onOpenStateChange === 'function') this.cb.onOpenStateChange(false);
    }

    _spawnNode(def, wx, wy) {
      if (def.unique && this.program.nodes.some((n) => n.type === def.type)) {
        if (this.cb.onMessage) this.cb.onMessage(`⚠️ 「${def.name}」は1つのブロックに1つしか設置できません！`);
        return null;
      }
      const cfg = def.defaultCfg ? JSON.parse(JSON.stringify(def.defaultCfg)) : {};
      if (def.type === 'act_2d_screen' && !cfg.screen2d && WM.createShopTemplate2D) {
        cfg.screen2d = WM.createShopTemplate2D();
      }
      const node = {
        id: 'n' + this.nextNodeId++,
        type: def.type,
        x: Math.round(wx / 12) * 12,
        y: Math.round(wy / 12) * 12,
        cfg: cfg
      };
      this.program.nodes.push(node);
      this.selectedNodeId = node.id;
      return node;
    }

    _open2DForNode(node) {
      if (!node || node.type !== 'act_2d_screen') return;
      if (typeof this.cb.onOpen2DEditor === 'function') {
        this.cb.onOpen2DEditor(node.cfg.screen2d, (updatedData) => {
          node.cfg.screen2d = updatedData;
          if (this.cb.onMessage) this.cb.onMessage('✅ 2D画面プログラムを保存しました！');
        }, this.worldRef);
      }
    }

    _bindTexturePainter() {
      if (!this.dom.btnToggleTex || !this.dom.texPanel || !this.texCtx) return;
      this.dom.texFaceSelect.innerHTML = '';
      FACE_OPTIONS.forEach((f) => {
        const o = document.createElement('option');
        o.value = f.id; o.textContent = f.label;
        this.dom.texFaceSelect.appendChild(o);
      });

      const loadFace = () => {
        const ctx = this.texCtx;
        const dataUrl = this.textures[this.texFace] || (this.texFace !== 'all' ? this.textures.all : null);
        ctx.fillStyle = this.dom.colorInput.value || '#60a5fa';
        ctx.fillRect(0, 0, 160, 160);
        if (dataUrl) {
          const img = new Image();
          img.onload = () => { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, 160, 160); };
          img.src = dataUrl;
        }
      };

      const saveFace = () => {
        const off = document.createElement('canvas');
        off.width = 32; off.height = 32;
        const octx = off.getContext('2d');
        octx.imageSmoothingEnabled = false;
        octx.drawImage(this.texCanvas, 0, 0, 32, 32);
        this.textures[this.texFace] = off.toDataURL('image/png');
      };

      this.dom.btnToggleTex.addEventListener('click', () => {
        if (!this.dom.texPanel.classList.toggle('hidden')) loadFace();
      });
      this.dom.btnCloseTex.addEventListener('click', () => this.dom.texPanel.classList.add('hidden'));
      this.dom.texFaceSelect.addEventListener('change', () => { this.texFace = this.dom.texFaceSelect.value; loadFace(); });

      const paintAt = (e) => {
        const rect = this.texCanvas.getBoundingClientRect();
        const px = Math.floor(((e.clientX - rect.left) / rect.width) * 16);
        const py = Math.floor(((e.clientY - rect.top) / rect.height) * 16);
        if (px < 0 || px >= 16 || py < 0 || py >= 16) return;
        const sz = parseInt(this.dom.texBrushSize.value, 10) || 1;
        this.texCtx.fillStyle = this.dom.texBrushColor.value || '#ffffff';
        this.texCtx.fillRect(px * 10, py * 10, sz * 10, sz * 10);
        saveFace();
      };
      this.texCanvas.addEventListener('mousedown', (e) => { if (e.button === 0) { this.texPainting = true; paintAt(e); } });
      window.addEventListener('mousemove', (e) => { if (this.texPainting) paintAt(e); });
      window.addEventListener('mouseup', () => { this.texPainting = false; });
      this.dom.btnTexFill.addEventListener('click', () => {
        this.texCtx.fillStyle = this.dom.texBrushColor.value || '#ffffff';
        this.texCtx.fillRect(0, 0, 160, 160);
        saveFace();
      });
      this.dom.btnTexClear.addEventListener('click', () => { delete this.textures[this.texFace]; loadFace(); });
      this.dom.texFileInput.addEventListener('change', () => {
        const f = this.dom.texFileInput.files && this.dom.texFileInput.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            this.texCtx.drawImage(img, 0, 0, 160, 160);
            const off = document.createElement('canvas');
            off.width = 64; off.height = 64;
            off.getContext('2d').drawImage(img, 0, 0, 64, 64);
            this.textures[this.texFace] = off.toDataURL('image/png');
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(f);
        this.dom.texFileInput.value = '';
      });
    }

    _bindUI() {
      this.dom.btnSaveClose.addEventListener('click', () => this.close(true));
      this.dom.btnCancel.addEventListener('click', () => this.close(false));
      this.dom.btnClearProg.addEventListener('click', () => {
        this.program = { nodes: [], wires: [] };
        this.selectedNodeId = null;
        if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');
      });
      if (this.dom.btnCloseNodeModal) {
        this.dom.btnCloseNodeModal.addEventListener('click', () => {
          if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');
          if (this.isWorldMode) this._renderWpVarBar();
        });
      }
      if (this.dom.btnDeleteNodeModal) {
        this.dom.btnDeleteNodeModal.addEventListener('click', () => {
          this._deleteSelectedNode();
          if (this.dom.nodeModal) this.dom.nodeModal.classList.add('hidden');
        });
      }

      if (this.dom.btnWpAddVar) {
        this.dom.btnWpAddVar.addEventListener('click', () => {
          if (!this.worldRef) return;
          const name = (this.dom.inpWpVarName.value || '').trim();
          if (!name) return;
          const vType = this.dom.selWpVarType ? this.dom.selWpVarType.value : 'number';
          const initVal = this.dom.inpWpVarInit.value;
          const vis = !!this.dom.chkWpVarVis.checked;
          this.worldRef.addVarDef(name, vType, initVal, vis);
          this.dom.inpWpVarName.value = '';
          this._renderWpVarBar();
        });
      }

      if (this.dom.btnTplPower) {
        this.dom.btnTplPower.addEventListener('click', () => {
          this.program = {
            nodes: [
              { id: 'n1', type: 'ev_click', x: 36, y: 60, cfg: {} },
              { id: 'n2', type: 'power_add', x: 228, y: 60, cfg: { amount: 1 } },
              { id: 'n3', type: 'act_msg', x: 420, y: 60, cfg: { text: '💪 力が +1 アップ！' } }
            ],
            wires: [
              { fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' },
              { fromNodeId: 'n2', fromPin: 'exec', toNodeId: 'n3', toPin: 'exec' }
            ]
          };
          this.nextNodeId = 4;
        });
      }
      if (this.dom.btnTplJump) {
        this.dom.btnTplJump.addEventListener('click', () => {
          this.program = {
            nodes: [
              { id: 'n1', type: 'ev_step', x: 36, y: 84, cfg: {} },
              { id: 'n2', type: 'act_jump', x: 240, y: 84, cfg: { power: 14 } }
            ],
            wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
          };
          this.nextNodeId = 3;
        });
      }

      this.dom.catTabs.innerHTML = '';
      const tabs = [{ id: 'all', name: `すべて(${WM.NODE_DEFS.length})` }].concat(WM.NODE_CATEGORIES);
      tabs.forEach((t) => {
        const b = document.createElement('button');
        b.className = 'prog-cat-btn' + (t.id === 'all' ? ' active' : '');
        b.textContent = t.name;
        b.addEventListener('click', () => {
          this.activeCat = t.id;
          this.dom.catTabs.querySelectorAll('.prog-cat-btn').forEach((el) => el.classList.remove('active'));
          b.classList.add('active');
          this._renderPalette();
        });
        this.dom.catTabs.appendChild(b);
      });
    }

    _renderPalette() {
      this.dom.palette.innerHTML = '';
      const blockOnlyInWp = ['ev_click', 'ev_break', 'ev_step', 'block_destroy', 'block_color', 'block_heal', 'block_move', 'block_light'];
      WM.NODE_DEFS.forEach((def) => {
        if (def.wpOnly && !this.isWorldMode) return;
        if (this.isWorldMode && blockOnlyInWp.includes(def.type)) return;
        if (this.activeCat !== 'all' && def.cat !== this.activeCat) return;
        const btn = document.createElement('div');
        btn.className = 'prog-node-btn';
        btn.style.borderLeftColor = def.color;
        btn.innerHTML = `<strong>${def.name}</strong><span>${def.desc}</span>`;
        btn.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          this.paletteDragDef = def;
          this.paletteDragStartX = e.clientX;
          this.paletteDragStartY = e.clientY;
          this.paletteDragMoved = false;
          this.paletteGhost.textContent = def.name;
          this.paletteGhost.style.borderTopColor = def.color;
          this.paletteGhost.style.left = `${e.clientX - 60}px`;
          this.paletteGhost.style.top = `${e.clientY - 18}px`;
        });
        this.dom.palette.appendChild(btn);
      });
    }

    _openNodeSettingsModal(node) {
      if (!node || !this.dom.nodeModal || !this.dom.nodeInspector) return;
      const box = this.dom.nodeInspector;
      box.innerHTML = '';
      const def = WM.NODE_MAP[node.type];
      if (!def) return;

      this.dom.nodeModalTitle.textContent = `🔧 ブロック設定：${def.name}`;
      this.dom.nodeModalDesc.textContent = def.desc || '';

      const grid = document.createElement('div');
      grid.className = 'large-insp-grid';
      box.appendChild(grid);

      const cfg = node.cfg || (node.cfg = {});
      let fieldCount = 0;
      let previewUpdater = null;

      const addInput = (label, type, key, val, extra) => {
        fieldCount++;
        const row = document.createElement('label');
        row.className = 'large-insp-field' + (extra && extra.full ? ' full-width' : '');
        row.innerHTML = `<span>${label}</span>`;
        const inp = document.createElement('input');
        inp.type = type;
        if (type === 'checkbox') inp.checked = !!val; else inp.value = val;
        if (type === 'number') inp.step = 'any';
        inp.addEventListener('input', () => {
          cfg[key] = type === 'checkbox' ? inp.checked : (type === 'number' ? Number(inp.value) : inp.value);
          if (previewUpdater) previewUpdater();
        });
        row.appendChild(inp);
        grid.appendChild(row);
        return inp;
      };

      const addSelect = (label, key, options, extra) => {
        fieldCount++;
        const row = document.createElement('label');
        row.className = 'large-insp-field' + (extra && extra.full ? ' full-width' : '');
        row.innerHTML = `<span>${label}</span>`;
        const sel = document.createElement('select');
        options.forEach(([v, l]) => {
          const o = document.createElement('option');
          o.value = v; o.textContent = l;
          if (String(cfg[key]) === String(v)) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => {
          cfg[key] = sel.value;
          if (previewUpdater) previewUpdater();
        });
        row.appendChild(sel);
        grid.appendChild(row);
        return sel;
      };

      const addRefSelect = (label, key, list, emptyMsg) => {
        fieldCount++;
        const row = document.createElement('label');
        row.className = 'large-insp-field';
        row.innerHTML = `<span>${label}</span>`;
        if (!list || list.length === 0) {
          const warn = document.createElement('div');
          warn.className = 'wp-var-warn';
          warn.textContent = emptyMsg;
          row.appendChild(warn);
        } else {
          const sel = document.createElement('select');
          if (!list.includes(cfg[key])) cfg[key] = list[0];
          list.forEach((name) => {
            const o = document.createElement('option');
            o.value = name; o.textContent = name;
            if (cfg[key] === name) o.selected = true;
            sel.appendChild(o);
          });
          sel.addEventListener('change', () => { cfg[key] = sel.value; });
          row.appendChild(sel);
        }
        grid.appendChild(row);
      };

      const addImageUpload = (label, key, maxDim) => {
        fieldCount++;
        const row = document.createElement('label');
        row.className = 'large-insp-field full-width';
        row.innerHTML = `<span>${label}</span>`;
        const file = document.createElement('input');
        file.type = 'file'; file.accept = 'image/*';
        file.addEventListener('change', () => {
          const f = file.files && file.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              const lim = maxDim || 48;
              const scale = Math.min(1, lim / Math.max(img.width || lim, img.height || lim));
              const w = Math.max(16, Math.round((img.width || lim) * scale));
              const h = Math.max(16, Math.round((img.height || lim) * scale));
              const off = document.createElement('canvas');
              off.width = w; off.height = h;
              off.getContext('2d').drawImage(img, 0, 0, w, h);
              cfg[key] = off.toDataURL('image/png');
              if (previewUpdater) previewUpdater();
              if (this.cb.onMessage) this.cb.onMessage('🖼️ 画像を読み込みました！');
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(f);
        });
        row.appendChild(file);
        grid.appendChild(row);
      };

      const varNames = this.worldRef ? this.worldRef.getVarNames() : [];
      const itemNames = this.worldRef ? this.worldRef.getItemNames() : [];
      const statusNames = this.worldRef ? this.worldRef.getStatusNames() : [];

      if (node.type === 'var_create') {
        addInput('変数名', 'text', 'varName', cfg.varName || 'score');
        addSelect('変数タイプ', 'varType', [['number', '数値 (number)'], ['string', '文字 (string)'], ['boolean', 'ON/OFF (boolean)']]);
        addInput('初期値', 'text', 'initialValue', cfg.initialValue ?? '0');
        addInput('プレイ開始時に画面表示', 'checkbox', 'visible', cfg.visible !== false);
      } else if (node.type === 'var_set') {
        addRefSelect('変数 (WPで作成)', 'varName', varNames, '⚠️ WP画面 [X] で変数を作成してください！');
        addInput('代入する値', 'text', 'value', cfg.value ?? '0');
      } else if (node.type === 'var_add') {
        addRefSelect('変数 (WPで作成)', 'varName', varNames, '⚠️ WP画面 [X] で変数を作成してください！');
        addInput('増減する数値', 'number', 'amount', cfg.amount ?? 1);
      } else if (node.type === 'var_cond') {
        addRefSelect('変数 (WPで作成)', 'varName', varNames, '⚠️ WP画面 [X] で変数を作成してください！');
        addSelect('比較条件', 'op', [['>=', '以上 (≥)'], ['<', '未満 (<)'], ['==', '同じ (=)'], ['!=', '違う (≠)']]);
        addInput('比較する値', 'text', 'compareValue', cfg.compareValue ?? '10', { full: true });
      } else if (node.type === 'var_set_visible') {
        addRefSelect('変数 (WPで作成)', 'varName', varNames, '⚠️ WP画面 [X] で変数を作成してください！');
        addInput('画面に表示する (OFFで隠す)', 'checkbox', 'visible', cfg.visible !== false);
      } else if (node.type === 'power_add') {
        addInput('「力」の増減量', 'number', 'amount', cfg.amount ?? 1);
      } else if (node.type === 'power_set') {
        addInput('「力」の設定値', 'number', 'value', cfg.value ?? 1);
      } else if (node.type === 'item_create') {
        addInput('アイテム名', 'text', 'itemName', cfg.itemName || 'カギ');
        addInput('絵文字アイコン', 'text', 'icon', cfg.icon || '🗝️');
        addImageUpload('画像アイコン読込（絵文字より優先表示）', 'imageData');
      } else if (node.type === 'item_give' || node.type === 'item_remove' || node.type === 'item_check') {
        addRefSelect('アイテム (WPで作成)', 'itemName', itemNames, '⚠️ WP画面 [X] の「アイテム作成」で作ってください！');
        addInput('個数', 'number', 'count', cfg.count ?? 1);
      } else if (node.type === 'status_create') {
        addInput('状態名 (例: 毒・パワーUP)', 'text', 'statusName', cfg.statusName || 'パワーUP');
        addInput('絵文字アイコン', 'text', 'icon', cfg.icon || '🔥');
        addInput('バッジ色', 'color', 'color', cfg.color || '#f97316');
        addImageUpload('画像アイコン読込（任意）', 'imageData');
      } else if (node.type === 'status_give') {
        addRefSelect('状態 (WPで作成)', 'statusName', statusNames, '⚠️ WP画面 [X] の「状態作成」で作ってください！');
        addInput('持続時間 (秒 / 0で永続)', 'number', 'duration', cfg.duration ?? 10);
      } else if (node.type === 'status_remove' || node.type === 'status_check') {
        addRefSelect('状態 (WPで作成)', 'statusName', statusNames, '⚠️ WP画面 [X] の「状態作成」で作ってください！');
      } else if (node.type === 'player_set_jump') {
        addInput('ジャンプ力 (標準8.6)', 'number', 'jumpPower', cfg.jumpPower ?? 12);
      } else if (node.type === 'player_set_speed') {
        addInput('移動スピード (標準5.6)', 'number', 'speed', cfg.speed ?? 9.0);
      } else if (node.type === 'player_set_size') {
        addInput('プレイヤー大きさ (0.4〜2.5倍)', 'number', 'scale', cfg.scale ?? 1.0);
      } else if (node.type === 'player_set_type') {
        addSelect('プレイヤータイプ', 'playerType', [['normal', '🚶 通常（重力あり歩行）'], ['fly', '🕊️ 浮遊（自由飛行）']], { full: true });
      } else if (node.type === 'player_hp_set') {
        addInput('現在HP', 'number', 'hp', cfg.hp ?? 10);
        addInput('最大HP', 'number', 'maxHp', cfg.maxHp ?? 10);
      } else if (node.type === 'player_hp_add') {
        addInput('HP増減 (マイナス=ダメージ / プラス=回復)', 'number', 'amount', cfg.amount ?? -2, { full: true });
      } else if (node.type === 'player_teleport') {
        addInput('ワープ X', 'number', 'x', cfg.x ?? 0);
        addInput('ワープ Y', 'number', 'y', cfg.y ?? 2);
        addInput('ワープ Z', 'number', 'z', cfg.z ?? 0);
      } else if (node.type === 'block_light') {
        addInput('明るさレベル (0=消灯〜10=最大発光)', 'number', 'lightLevel', cfg.lightLevel ?? 8);
        addInput('光の色', 'color', 'lightColor', cfg.lightColor || '#fde047');
      } else if (node.type === 'block_move') {
        addInput('X 移動量', 'number', 'dx', cfg.dx ?? 0);
        addInput('Y 移動量 (上下)', 'number', 'dy', cfg.dy ?? 1);
        addInput('Z 移動量', 'number', 'dz', cfg.dz ?? 0);
      } else if (node.type === 'block_color') {
        addInput('変更後の色', 'color', 'color', cfg.color || '#38bdf8');
      } else if (node.type === 'block_spawn') {
        addInput('X', 'number', 'x', cfg.x ?? 0);
        addInput('Y', 'number', 'y', cfg.y ?? 1);
        addInput('Z', 'number', 'z', cfg.z ?? 3);
        addInput('色', 'color', 'color', cfg.color || '#38bdf8');
        addSelect('形', 'shape', [['cube', '立方体'], ['sphere', '丸（球）'], ['prism', '三角柱'], ['pyramid', '四角錐']]);
        addInput('大きさ', 'number', 'size', cfg.size ?? 1.0);
      } else if (node.type === 'block_remove_at') {
        addInput('X', 'number', 'x', cfg.x ?? 0);
        addInput('Y', 'number', 'y', cfg.y ?? 1);
        addInput('Z', 'number', 'z', cfg.z ?? 3);
      } else if (node.type === 'ev_key') {
        addSelect('反応するキー', 'keyCode', [
          ['KeyT', 'T キー'], ['KeyG', 'G キー'], ['KeyH', 'H キー'], ['KeyF', 'F キー'],
          ['Digit1', '1 キー'], ['Digit2', '2 キー'], ['Digit3', '3 キー'], ['Enter', 'Enter キー']
        ], { full: true });
      } else if (node.type === 'flow_wait') {
        addInput('待機時間 (秒)', 'number', 'seconds', cfg.seconds ?? 1.0);
      } else if (node.type === 'flow_repeat') {
        addInput('くり返し回数', 'number', 'count', cfg.count ?? 3);
      } else if (node.type === 'act_msg') {
        addInput('表示するメッセージ', 'text', 'text', cfg.text ?? 'やったね！', { full: true });
      } else if (node.type === 'act_jump') {
        addInput('ジャンプの強さ', 'number', 'power', cfg.power ?? 14);
      } else if (node.type === 'act_sound') {
        addSelect('効果音', 'sound', [['coin', '🪙 コイン'], ['powerup', '⚡ パワーアップ'], ['goal', '🏆 クリア'], ['boom', '💥 破壊']], { full: true });
      } else if (node.type === 'act_dialog') {
        addInput('話者名', 'text', 'speaker', cfg.speaker ?? '村人');
        addInput('文字サイズ (px)', 'number', 'fontSize', cfg.fontSize ?? 18);
        addInput('セリフ本文', 'text', 'text', cfg.text ?? 'ようこそ！', { full: true });
        addImageUpload('🖼️ キャラクター顔画像（ポートレート・任意）', 'portraitData', 128);
        addInput('枠の色', 'color', 'borderColor', cfg.borderColor || '#facc15');
        addInput('背景色', 'color', 'bgColor', cfg.bgColor || '#0f172a');
        addInput('文字色', 'color', 'textColor', cfg.textColor || '#ffffff');
        addSelect('フォント', 'fontFamily', [
          ['sans-serif', 'ゴシック体'], ['serif', '明朝体'],
          ['"Yu Gothic UI", sans-serif', '丸ゴシック'], ['monospace', '等幅ドット風'], ['cursive', 'ポップ風']
        ]);
        const prev = document.createElement('div');
        prev.className = 'dialog-live-preview';
        prev.innerHTML = '<div class="dialog-prev-row"><img class="dialog-portrait hidden"><div class="dialog-prev-col"><div class="dialog-speaker"></div><div class="dialog-text"></div></div></div>';
        box.appendChild(prev);
        previewUpdater = () => {
          prev.style.borderColor = cfg.borderColor || '#facc15';
          prev.style.backgroundColor = cfg.bgColor || '#0f172a';
          const pImg = prev.querySelector('.dialog-portrait');
          if (cfg.portraitData) { pImg.src = cfg.portraitData; pImg.classList.remove('hidden'); }
          else { pImg.classList.add('hidden'); }
          prev.querySelector('.dialog-speaker').style.color = cfg.borderColor || '#facc15';
          prev.querySelector('.dialog-speaker').textContent = cfg.speaker || '';
          const tx = prev.querySelector('.dialog-text');
          tx.style.color = cfg.textColor || '#ffffff';
          tx.style.fontSize = `${cfg.fontSize || 18}px`;
          tx.style.fontFamily = cfg.fontFamily || 'sans-serif';
          tx.textContent = cfg.text || '';
        };
        previewUpdater();
      } else if (node.type === 'ui_layout') {
        addSelect('移動するUIデータ', 'target', [
          ['vars', '📦 変数一覧'],
          ['inventory', '🎒 インベントリ'],
          ['statuses', '🔥 状態・バフ一覧'],
          ['stats', '❤️ HP・💪 力バー']
        ], { full: true });
        addInput('2D X座標 (左からのpx)', 'number', 'x', cfg.x ?? 20);
        addInput('2D Y座標 (上からのpx)', 'number', 'y', cfg.y ?? 90);
        addInput('画面に表示する (OFFで隠す)', 'checkbox', 'visible', cfg.visible !== false);
      } else if (node.type === 'ui_show_image') {
        addImageUpload('🖼️ 表示する画像ファイルを読込', 'imageData', 256);
        addInput('2D X座標 (px)', 'number', 'x', cfg.x ?? 40);
        addInput('2D Y座標 (px)', 'number', 'y', cfg.y ?? 100);
        addInput('幅 (px)', 'number', 'width', cfg.width ?? 180);
        addInput('高さ (px)', 'number', 'height', cfg.height ?? 180);
        addInput('透明度 (0.1〜1.0)', 'number', 'opacity', cfg.opacity ?? 1.0);
        addInput('表示秒数 (0でずっと表示)', 'number', 'duration', cfg.duration ?? 0);
      }

      if (fieldCount === 0) {
        const empty = document.createElement('div');
        empty.className = 'insp-hint';
        empty.textContent = 'このブロックには特別な設定項目はありません。ピンを繋いでそのまま使えます！';
        box.appendChild(empty);
      }

      this.dom.nodeModal.classList.remove('hidden');
    }

    _getPinPos(node, side, idx) {
      const def = WM.NODE_MAP[node.type];
      const list = side === 'in' ? def.inputs : def.outputs;
      const headerH = 22;
      const spacing = (def.height - headerH) / (list.length + 1);
      return {
        x: side === 'in' ? node.x : node.x + def.width,
        y: node.y + headerH + spacing * (idx + 1),
        kind: list[idx].kind
      };
    }

    _findPinAt(wx, wy) {
      for (let i = this.program.nodes.length - 1; i >= 0; i--) {
        const n = this.program.nodes[i];
        const def = WM.NODE_MAP[n.type];
        if (!def) continue;
        for (let j = 0; j < def.outputs.length; j++) {
          const p = this._getPinPos(n, 'out', j);
          if (Math.hypot(wx - p.x, wy - p.y) <= 13) return { nodeId: n.id, pinId: def.outputs[j].id, side: 'out', ...p };
        }
        for (let j = 0; j < def.inputs.length; j++) {
          const p = this._getPinPos(n, 'in', j);
          if (Math.hypot(wx - p.x, wy - p.y) <= 13) return { nodeId: n.id, pinId: def.inputs[j].id, side: 'in', ...p };
        }
      }
      return null;
    }

    _findNodeAt(wx, wy) {
      for (let i = this.program.nodes.length - 1; i >= 0; i--) {
        const n = this.program.nodes[i];
        const def = WM.NODE_MAP[n.type];
        if (def && wx >= n.x && wx <= n.x + def.width && wy >= n.y && wy <= n.y + def.height) return n;
      }
      return null;
    }

    _findWireAt(wx, wy) {
      const nodeMap = {};
      this.program.nodes.forEach((n) => { nodeMap[n.id] = n; });
      for (let i = this.program.wires.length - 1; i >= 0; i--) {
        const wire = this.program.wires[i];
        const s = nodeMap[wire.fromNodeId]; const d = nodeMap[wire.toNodeId];
        if (!s || !d || !WM.NODE_MAP[s.type] || !WM.NODE_MAP[d.type]) continue;
        const si = WM.NODE_MAP[s.type].outputs.findIndex((p) => p.id === wire.fromPin);
        const di = WM.NODE_MAP[d.type].inputs.findIndex((p) => p.id === wire.toPin);
        if (si < 0 || di < 0) continue;
        const p1 = this._getPinPos(s, 'out', si);
        const p2 = this._getPinPos(d, 'in', di);
        const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.5);
        for (let t = 0; t <= 1; t += 0.05) {
          const u = 1 - t;
          const bx = u*u*u*p1.x + 3*u*u*t*(p1.x+dx) + 3*u*t*t*(p2.x-dx) + t*t*t*p2.x;
          const by = u*u*u*p1.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p2.y;
          if (Math.hypot(wx - bx, wy - by) <= 10) return i;
        }
      }
      return -1;
    }

    _deleteSelectedNode() {
      if (!this.selectedNodeId) return;
      const id = this.selectedNodeId;
      this.program.nodes = this.program.nodes.filter((x) => x.id !== id);
      this.program.wires = this.program.wires.filter((w) => w.fromNodeId !== id && w.toNodeId !== id);
      this.selectedNodeId = null;
    }

    _bindCanvas() {
      this.canvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const wpos = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        const n = this._findNodeAt(wpos.x, wpos.y);
        if (n) {
          this.program.nodes = this.program.nodes.filter((x) => x.id !== n.id);
          this.program.wires = this.program.wires.filter((w) => w.fromNodeId !== n.id && w.toNodeId !== n.id);
          if (this.selectedNodeId === n.id) this.selectedNodeId = null;
          return;
        }
        const wi = this._findWireAt(wpos.x, wpos.y);
        if (wi >= 0) this.program.wires.splice(wi, 1);
      });

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
        const before = this.screenToWorld(sx, sy);
        this.zoom = Math.max(0.5, Math.min(1.8, this.zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
        this.panX = sx - before.x * this.zoom;
        this.panY = sy - before.y * this.zoom;
      }, { passive: false });

      this.canvas.addEventListener('mousedown', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
        const wpos = this.screenToWorld(sx, sy);
        this.mouseSX = sx; this.mouseSY = sy;
        this.mouseWX = wpos.x; this.mouseWY = wpos.y;
        if (e.button === 1) {
          this.isPanning = true; this.panStartMX = e.clientX; this.panStartMY = e.clientY;
          this.panStartX = this.panX; this.panStartY = this.panY; return;
        }
        if (e.button !== 0) return;
        const pin = this._findPinAt(wpos.x, wpos.y);
        if (pin) { this.wiringStart = pin; return; }
        const n = this._findNodeAt(wpos.x, wpos.y);
        if (n) {
          this.selectedNodeId = n.id; this.draggingNode = n; this.dragMoved = false;
          this.dragStartSX = e.clientX; this.dragStartSY = e.clientY;
          this.dragOffX = wpos.x - n.x; this.dragOffY = wpos.y - n.y;
        } else {
          this.selectedNodeId = null; this.isPanning = true;
          this.panStartMX = e.clientX; this.panStartMY = e.clientY;
          this.panStartX = this.panX; this.panStartY = this.panY;
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.targetBlock) return;
        if (this.paletteDragDef) {
          if (Math.hypot(e.clientX - this.paletteDragStartX, e.clientY - this.paletteDragStartY) > 6) {
            this.paletteDragMoved = true;
            this.paletteGhost.classList.remove('hidden');
          }
          this.paletteGhost.style.left = `${e.clientX - 60}px`;
          this.paletteGhost.style.top = `${e.clientY - 18}px`;
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left; const sy = e.clientY - rect.top;
        const wpos = this.screenToWorld(sx, sy);
        this.mouseSX = sx; this.mouseSY = sy;
        this.mouseWX = wpos.x; this.mouseWY = wpos.y;
        this.hoverPin = this._findPinAt(wpos.x, wpos.y);
        if (this.isPanning) {
          this.panX = this.panStartX + (e.clientX - this.panStartMX);
          this.panY = this.panStartY + (e.clientY - this.panStartMY);
          return;
        }
        if (this.draggingNode) {
          if (Math.hypot(e.clientX - this.dragStartSX, e.clientY - this.dragStartSY) > 5) this.dragMoved = true;
          this.draggingNode.x = Math.round((wpos.x - this.dragOffX) / 12) * 12;
          this.draggingNode.y = Math.round((wpos.y - this.dragOffY) / 12) * 12;
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (!this.targetBlock) return;
        if (this.paletteDragDef) {
          const def = this.paletteDragDef; const moved = this.paletteDragMoved;
          this.paletteDragDef = null; this.paletteGhost.classList.add('hidden');
          const rect = this.canvas.getBoundingClientRect();
          const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
          if (moved && inside) {
            const wpos = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
            this._spawnNode(def, wpos.x - def.width / 2, wpos.y - def.height / 2);
          } else if (!moved) {
            const center = this.screenToWorld(this.canvas.width / 2, this.canvas.height / 2);
            const off = (this.program.nodes.length % 5) * 24;
            this._spawnNode(def, center.x - def.width / 2 + off, center.y - def.height / 2 + off);
          }
          return;
        }
        if (this.wiringStart) {
          const end = this._findPinAt(this.mouseWX, this.mouseWY);
          if (end && end.side !== this.wiringStart.side && end.nodeId !== this.wiringStart.nodeId && end.kind === this.wiringStart.kind) {
            const outP = this.wiringStart.side === 'out' ? this.wiringStart : end;
            const inP = this.wiringStart.side === 'in' ? this.wiringStart : end;
            const dup = this.program.wires.some((w) => w.fromNodeId === outP.nodeId && w.fromPin === outP.pinId && w.toNodeId === inP.nodeId && w.toPin === inP.pinId);
            if (!dup) this.program.wires.push({ fromNodeId: outP.nodeId, fromPin: outP.pinId, toNodeId: inP.nodeId, toPin: inP.pinId });
          }
          this.wiringStart = null;
        }
        if (this.draggingNode && !this.dragMoved) {
          if (this.draggingNode.type === 'act_2d_screen') this._open2DForNode(this.draggingNode);
          else this._openNodeSettingsModal(this.draggingNode);
        }
        this.draggingNode = null;
        this.isPanning = false;
      });

      window.addEventListener('keydown', (e) => {
        if (!this.targetBlock) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Delete' || e.key === 'Backspace') this._deleteSelectedNode();
      });
    }

    _startLoop() {
      const render = () => {
        const p = this.canvas.parentElement;
        if (p) {
          const w = p.clientWidth || 640; const h = p.clientHeight || 420;
          if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
        }
        this._draw();
        this.rafId = requestAnimationFrame(render);
      };
      this.rafId = requestAnimationFrame(render);
    }

    _draw() {
      const ctx = this.ctx; const w = this.canvas.width; const h = this.canvas.height;
      ctx.fillStyle = '#090e1a'; ctx.fillRect(0, 0, w, h);

      const step = 24 * this.zoom;
      const ox = ((this.panX % step) + step) % step;
      const oy = ((this.panY % step) + step) % step;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = ox; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = oy; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();

      ctx.save();
      ctx.translate(this.panX, this.panY);
      ctx.scale(this.zoom, this.zoom);

      const nodeMap = {};
      this.program.nodes.forEach((n) => { nodeMap[n.id] = n; });

      this.program.wires.forEach((wire) => {
        const s = nodeMap[wire.fromNodeId]; const d = nodeMap[wire.toNodeId];
        if (!s || !d || !WM.NODE_MAP[s.type] || !WM.NODE_MAP[d.type]) return;
        const si = WM.NODE_MAP[s.type].outputs.findIndex((p) => p.id === wire.fromPin);
        const di = WM.NODE_MAP[d.type].inputs.findIndex((p) => p.id === wire.toPin);
        if (si < 0 || di < 0) return;
        const p1 = this._getPinPos(s, 'out', si);
        const p2 = this._getPinPos(d, 'in', di);
        const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.5);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.bezierCurveTo(p1.x + dx, p1.y, p2.x - dx, p2.y, p2.x, p2.y);
        ctx.stroke();
      });

      if (this.wiringStart) {
        const p1 = this.wiringStart; const p2 = { x: this.mouseWX, y: this.mouseWY };
        const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.5);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.bezierCurveTo(p1.x + (p1.side === 'out' ? dx : -dx), p1.y, p2.x + (p1.side === 'out' ? -dx : dx), p2.y, p2.x, p2.y);
        ctx.stroke(); ctx.setLineDash([]);
      }

      this.program.nodes.forEach((n) => {
        const def = WM.NODE_MAP[n.type];
        if (!def) return;
        const sel = n.id === this.selectedNodeId;
        ctx.fillStyle = '#151e32';
        ctx.strokeStyle = sel ? '#38bdf8' : '#334155';
        ctx.lineWidth = sel ? 2.6 : 1.5;
        ctx.beginPath(); ctx.roundRect(n.x, n.y, def.width, def.height, 8); ctx.fill(); ctx.stroke();

        ctx.fillStyle = def.color;
        ctx.beginPath(); ctx.roundRect(n.x, n.y, def.width, 22, [8, 8, 0, 0]); ctx.fill();

        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(def.name, n.x + def.width / 2, n.y + 11);

        const cfg = n.cfg || {};
        let sub = '';
        if (n.type === 'var_create') sub = `$${cfg.varName || 'score'} [${cfg.varType || 'num'}]`;
        else if (n.type === 'var_set') sub = `$${cfg.varName || '?'} = ${cfg.value ?? 0}`;
        else if (n.type === 'var_add') sub = `$${cfg.varName || '?'} ${Number(cfg.amount) >= 0 ? '+' : ''}${cfg.amount ?? 1}`;
        else if (n.type === 'var_cond') sub = `$${cfg.varName || '?'} ${cfg.op || '>='} ${cfg.compareValue ?? 0}`;
        else if (n.type === 'var_set_visible') sub = `$${cfg.varName || '?'}: ${cfg.visible !== false ? '👁️表示' : '🙈隠す'}`;
        else if (n.type === 'power_add') sub = `力 ${Number(cfg.amount) >= 0 ? '+' : ''}${cfg.amount ?? 1}`;
        else if (n.type === 'item_create' || n.type === 'item_give' || n.type === 'item_remove' || n.type === 'item_check') sub = `${cfg.itemName || 'カギ'} ×${cfg.count ?? 1}`;
        else if (n.type === 'status_create' || n.type === 'status_give' || n.type === 'status_remove' || n.type === 'status_check') sub = `${cfg.statusName || 'パワーUP'}`;
        else if (n.type === 'player_set_jump') sub = `ジャンプ:${cfg.jumpPower ?? 12}`;
        else if (n.type === 'player_set_speed') sub = `速度:${cfg.speed ?? 9}`;
        else if (n.type === 'player_set_size') sub = `サイズ:${cfg.scale ?? 1}倍`;
        else if (n.type === 'player_set_type') sub = cfg.playerType === 'fly' ? '🕊️浮遊' : '🚶通常';
        else if (n.type === 'block_light') sub = `💡明るさ:${cfg.lightLevel ?? 8}`;
        else if (n.type === 'act_2d_screen') sub = '▶ クリックで2D編集';
        else if (n.type === 'act_dialog') sub = `${cfg.speaker || 'セリフ'}`;
        else if (n.type === 'ui_layout') sub = `${cfg.target || 'vars'} (${cfg.x ?? 20},${cfg.y ?? 90})`;
        else if (n.type === 'ui_show_image') sub = `画像 (${cfg.x ?? 40},${cfg.y ?? 100})`;
        if (sub) {
          ctx.fillStyle = n.type === 'act_2d_screen' ? '#f472b6' : '#fde047';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(sub.slice(0, 20), n.x + def.width / 2, n.y + def.height - 12);
        }

        ctx.font = '9px sans-serif';
        def.inputs.forEach((pin, idx) => {
          const p = this._getPinPos(n, 'in', idx);
          const isHov = this.hoverPin && this.hoverPin.nodeId === n.id && this.hoverPin.pinId === pin.id && this.hoverPin.side === 'in';
          ctx.fillStyle = '#facc15';
          ctx.beginPath(); ctx.arc(p.x, p.y, isHov ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill();
          if (isHov) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
          ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'left'; ctx.fillText(pin.label, p.x + 9, p.y + 0.5);
        });
        def.outputs.forEach((pin, idx) => {
          const p = this._getPinPos(n, 'out', idx);
          const isHov = this.hoverPin && this.hoverPin.nodeId === n.id && this.hoverPin.pinId === pin.id && this.hoverPin.side === 'out';
          ctx.fillStyle = '#facc15';
          ctx.beginPath(); ctx.arc(p.x, p.y, isHov ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill();
          if (isHov) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
          ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'right'; ctx.fillText(pin.label, p.x - 9, p.y + 0.5);
        });
      });

      ctx.restore();
    }
  }

  global.WM3D.ProgramEditor = ProgramEditor;
})(window);
