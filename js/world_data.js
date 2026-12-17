/**
 * 3Dワールドメーカー (3DWM) v2.0 - ボクセルワールドデータ
 * ・ワールドタイプ（normal: 通常 / lighting: 明暗）
 * ・プレイヤータイプ（normal: 通常 / fly: 浮遊）
 * ・WP画面管理データ：型付き変数(varDefs)・アイテム定義(itemDefs, 画像対応)・状態定義(statusDefs)・ワールドプログラム
 * ・ブロック拡張：大きさ(size: 0.5〜2.0)・形(shape: cube/sphere/prism/pyramid)・明るさ(lightLevel, lightColor)・6面テクスチャ
 */
(function (global) {
  'use strict';

  global.WM3D = global.WM3D || {};

  const DEFAULT_BLOCK = {
    color: '#60a5fa',
    maxHp: 3,
    unbreakable: false,
    size: 1.0,
    shape: 'cube', // 'cube' | 'sphere' | 'prism' | 'pyramid'
    lightLevel: 0, // 0..10 (明暗ワールドで発光！)
    lightColor: '#fde047'
  };

  const DEFAULT_SKY = {
    topColor: '#0b132b',
    midColor: '#1b2a4a',
    bottomColor: '#0f172a',
    showStars: true,
    bgImage: null
  };

  function keyOf(x, y, z) {
    return `${x},${y},${z}`;
  }

  function cloneBlockTemplate(blk) {
    if (!blk) return null;
    return {
      color: blk.color || DEFAULT_BLOCK.color,
      maxHp: Math.max(1, Math.round(blk.maxHp || DEFAULT_BLOCK.maxHp)),
      unbreakable: !!blk.unbreakable,
      size: Number(blk.size) || 1.0,
      shape: blk.shape || 'cube',
      lightLevel: Number(blk.lightLevel) || 0,
      lightColor: blk.lightColor || '#fde047',
      textures: blk.textures ? JSON.parse(JSON.stringify(blk.textures)) : {},
      program: blk.program ? JSON.parse(JSON.stringify(blk.program)) : { nodes: [], wires: [] }
    };
  }

  class WorldData {
    constructor() {
      this.blocks = new Map();
      this.startPos = { x: 0, y: 1, z: 0 };
      this.sky = { ...DEFAULT_SKY };
      this.worldType = 'normal';   // 'normal' | 'lighting'
      this.playerType = 'normal';  // 'normal' | 'fly'
      // WP画面で作成する定義リスト
      this.varDefs = [];     // [{ name, varType: 'number'|'string'|'boolean', initialValue, visible }]
      this.itemDefs = [];    // [{ name, icon, imageData }]
      this.statusDefs = [];  // [{ name, icon, imageData, color }]
      this.worldProgram = { nodes: [], wires: [] };
    }

    clear() {
      this.blocks.clear();
      this.startPos = { x: 0, y: 1, z: 0 };
      this.varDefs = [];
      this.itemDefs = [];
      this.statusDefs = [];
      this.worldProgram = { nodes: [], wires: [] };
    }

    getVarNames() {
      const names = new Set();
      (this.varDefs || []).forEach((v) => { if (v && v.name) names.add(v.name); });
      if (this.worldProgram && Array.isArray(this.worldProgram.nodes)) {
        this.worldProgram.nodes.forEach((n) => {
          if (n.type === 'var_create' && n.cfg && n.cfg.varName) names.add(String(n.cfg.varName).trim());
        });
      }
      return Array.from(names).filter(Boolean);
    }

    getItemNames() {
      const names = new Set();
      (this.itemDefs || []).forEach((it) => { if (it && it.name) names.add(it.name); });
      if (this.worldProgram && Array.isArray(this.worldProgram.nodes)) {
        this.worldProgram.nodes.forEach((n) => {
          if (n.type === 'item_create' && n.cfg && n.cfg.itemName) names.add(String(n.cfg.itemName).trim());
        });
      }
      return Array.from(names).filter(Boolean);
    }

    getItemDef(name) {
      const found = (this.itemDefs || []).find((it) => it.name === name);
      if (found) return found;
      if (this.worldProgram && Array.isArray(this.worldProgram.nodes)) {
        const n = this.worldProgram.nodes.find((nd) => nd.type === 'item_create' && nd.cfg && nd.cfg.itemName === name);
        if (n) return { name: n.cfg.itemName, icon: n.cfg.icon || '🎒', imageData: n.cfg.imageData || null };
      }
      return { name: name || 'アイテム', icon: '🎒', imageData: null };
    }

    getStatusNames() {
      const names = new Set();
      (this.statusDefs || []).forEach((st) => { if (st && st.name) names.add(st.name); });
      if (this.worldProgram && Array.isArray(this.worldProgram.nodes)) {
        this.worldProgram.nodes.forEach((n) => {
          if (n.type === 'status_create' && n.cfg && n.cfg.statusName) names.add(String(n.cfg.statusName).trim());
        });
      }
      return Array.from(names).filter(Boolean);
    }

    getStatusDef(name) {
      const found = (this.statusDefs || []).find((st) => st.name === name);
      if (found) return found;
      if (this.worldProgram && Array.isArray(this.worldProgram.nodes)) {
        const n = this.worldProgram.nodes.find((nd) => nd.type === 'status_create' && nd.cfg && nd.cfg.statusName === name);
        if (n) return { name: n.cfg.statusName, icon: n.cfg.icon || '✨', imageData: n.cfg.imageData || null, color: n.cfg.color || '#a855f7' };
      }
      return { name: name || '状態', icon: '✨', imageData: null, color: '#a855f7' };
    }

    addVarDef(name, varType, initialValue, visible) {
      const clean = String(name || '').trim();
      if (!clean) return false;
      const vt = ['number', 'string', 'boolean'].includes(varType) ? varType : 'number';
      let val = initialValue;
      if (vt === 'number') val = Number(val) || 0;
      else if (vt === 'boolean') val = (val === true || val === 'true' || val === '1' || val === 1);
      else val = String(val ?? '');
      const ex = this.varDefs.find((v) => v.name === clean);
      if (ex) {
        ex.varType = vt; ex.initialValue = val; ex.visible = visible !== false;
        return true;
      }
      this.varDefs.push({ name: clean, varType: vt, initialValue: val, visible: visible !== false });
      return true;
    }

    removeVarDef(name) {
      this.varDefs = this.varDefs.filter((v) => v.name !== name);
    }

    addItemDef(name, icon, imageData) {
      const clean = String(name || '').trim();
      if (!clean) return false;
      const ex = this.itemDefs.find((it) => it.name === clean);
      if (ex) {
        if (icon) ex.icon = icon;
        if (imageData !== undefined) ex.imageData = imageData;
        return true;
      }
      this.itemDefs.push({ name: clean, icon: icon || '🗝️', imageData: imageData || null });
      return true;
    }

    removeItemDef(name) {
      this.itemDefs = this.itemDefs.filter((it) => it.name !== name);
    }

    addStatusDef(name, icon, color, imageData) {
      const clean = String(name || '').trim();
      if (!clean) return false;
      const ex = this.statusDefs.find((st) => st.name === clean);
      if (ex) {
        if (icon) ex.icon = icon;
        if (color) ex.color = color;
        if (imageData !== undefined) ex.imageData = imageData;
        return true;
      }
      this.statusDefs.push({ name: clean, icon: icon || '⚡', color: color || '#a855f7', imageData: imageData || null });
      return true;
    }

    removeStatusDef(name) {
      this.statusDefs = this.statusDefs.filter((st) => st.name !== name);
    }

    getBlock(x, y, z) {
      return this.blocks.get(keyOf(x, y, z)) || null;
    }

    setBlock(x, y, z, options) {
      const opts = (typeof options === 'object' && options !== null) ? options : {};
      const maxHp = Math.max(1, Math.round(opts.maxHp !== undefined ? opts.maxHp : DEFAULT_BLOCK.maxHp));
      const blk = {
        x: Math.round(x),
        y: Math.round(y),
        z: Math.round(z),
        color: opts.color || DEFAULT_BLOCK.color,
        maxHp: maxHp,
        hp: maxHp,
        unbreakable: opts.unbreakable !== undefined ? !!opts.unbreakable : DEFAULT_BLOCK.unbreakable,
        size: Math.max(0.4, Math.min(2.0, Number(opts.size) || DEFAULT_BLOCK.size)),
        shape: ['cube', 'sphere', 'prism', 'pyramid'].includes(opts.shape) ? opts.shape : 'cube',
        lightLevel: Math.max(0, Math.min(10, Number(opts.lightLevel) || 0)),
        lightColor: opts.lightColor || '#fde047',
        textures: opts.textures ? JSON.parse(JSON.stringify(opts.textures)) : {},
        program: opts.program ? JSON.parse(JSON.stringify(opts.program)) : { nodes: [], wires: [] }
      };
      this.blocks.set(keyOf(blk.x, blk.y, blk.z), blk);
      return blk;
    }

    removeBlock(x, y, z) {
      return this.blocks.delete(keyOf(x, y, z));
    }

    cloneForPlay() {
      const copy = new WorldData();
      copy.startPos = { ...this.startPos };
      copy.sky = { ...DEFAULT_SKY, ...(this.sky || {}) };
      copy.worldType = this.worldType || 'normal';
      copy.playerType = this.playerType || 'normal';
      copy.varDefs = JSON.parse(JSON.stringify(this.varDefs || []));
      copy.itemDefs = JSON.parse(JSON.stringify(this.itemDefs || []));
      copy.statusDefs = JSON.parse(JSON.stringify(this.statusDefs || []));
      copy.worldProgram = JSON.parse(JSON.stringify(this.worldProgram || { nodes: [], wires: [] }));
      this.blocks.forEach((b) => {
        copy.setBlock(b.x, b.y, b.z, b);
      });
      return copy;
    }

    serialize() {
      return {
        version: 6,
        startPos: { ...this.startPos },
        sky: { ...DEFAULT_SKY, ...(this.sky || {}) },
        worldType: this.worldType || 'normal',
        playerType: this.playerType || 'normal',
        varDefs: JSON.parse(JSON.stringify(this.varDefs || [])),
        itemDefs: JSON.parse(JSON.stringify(this.itemDefs || [])),
        statusDefs: JSON.parse(JSON.stringify(this.statusDefs || [])),
        worldProgram: JSON.parse(JSON.stringify(this.worldProgram || { nodes: [], wires: [] })),
        blocks: Array.from(this.blocks.values()).map((b) => ({
          x: b.x, y: b.y, z: b.z,
          color: b.color, maxHp: b.maxHp, unbreakable: b.unbreakable,
          size: b.size, shape: b.shape,
          lightLevel: b.lightLevel || 0, lightColor: b.lightColor || '#fde047',
          textures: b.textures || {}, program: b.program
        }))
      };
    }

    deserialize(data) {
      if (!data || !Array.isArray(data.blocks)) return false;
      this.clear();
      if (data.startPos) {
        this.startPos = {
          x: Math.round(data.startPos.x || 0),
          y: Math.round(data.startPos.y || 1),
          z: Math.round(data.startPos.z || 0)
        };
      }
      this.sky = data.sky ? { ...DEFAULT_SKY, ...data.sky } : { ...DEFAULT_SKY };
      this.worldType = data.worldType === 'lighting' ? 'lighting' : 'normal';
      this.playerType = data.playerType === 'fly' ? 'fly' : 'normal';
      this.varDefs = Array.isArray(data.varDefs) ? JSON.parse(JSON.stringify(data.varDefs)) : [];
      this.itemDefs = Array.isArray(data.itemDefs) ? JSON.parse(JSON.stringify(data.itemDefs)) : [];
      this.statusDefs = Array.isArray(data.statusDefs) ? JSON.parse(JSON.stringify(data.statusDefs)) : [];
      this.worldProgram = data.worldProgram && Array.isArray(data.worldProgram.nodes)
        ? JSON.parse(JSON.stringify(data.worldProgram))
        : { nodes: [], wires: [] };
      data.blocks.forEach((b) => this.setBlock(b.x, b.y, b.z, b));
      return true;
    }

    /**
     * プリセット1：v2.0 体験ワールド（形・光・商人2Dショップ・状態バフ・アイテム）
     */
    loadPresetAthletic() {
      this.clear();
      this.worldType = 'normal';
      this.playerType = 'normal';
      this.startPos = { x: 0, y: 1, z: 0 };

      this.addVarDef('coin', 'number', 10, true);
      this.addVarDef('score', 'number', 0, true);
      this.addItemDef('カギ', '🗝️', null);
      this.addItemDef('回復薬', '🧪', null);
      this.addStatusDef('パワーUP', '🔥', '#f97316', null);
      this.addStatusDef('スピードUP', '⚡', '#38bdf8', null);

      for (let x = -2; x <= 2; x++) {
        for (let z = -2; z <= 2; z++) {
          this.setBlock(x, 0, z, { color: '#22c55e', unbreakable: true });
        }
      }

      // クリックで力+1＆状態「パワーUP」＆セリフ（丸いオーブ型ブロック！）
      this.setBlock(2, 1, 0, {
        color: '#facc15', unbreakable: true, shape: 'sphere', lightLevel: 8, lightColor: '#fde047',
        program: {
          nodes: [
            { id: 'n1', type: 'ev_click', x: 36, y: 60, cfg: {} },
            { id: 'n2', type: 'power_add', x: 228, y: 60, cfg: { amount: 1 } },
            { id: 'n3', type: 'status_give', x: 420, y: 60, cfg: { statusName: 'パワーUP', duration: 15 } },
            {
              id: 'n4', type: 'act_dialog', x: 612, y: 60,
              cfg: {
                speaker: '光のオーブ',
                text: '「力」が +1 上がり、「🔥 パワーUP」状態になった！',
                borderColor: '#facc15', bgColor: '#0f172a', textColor: '#ffffff', fontSize: 18, fontFamily: 'sans-serif'
              }
            }
          ],
          wires: [
            { fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' },
            { fromNodeId: 'n2', fromPin: 'exec', toNodeId: 'n3', toPin: 'exec' },
            { fromNodeId: 'n3', fromPin: 'exec', toNodeId: 'n4', toPin: 'exec' }
          ]
        }
      });

      // 商人ブロック（クリックで2Dショップを開く！）
      this.setBlock(2, 1, 2, {
        color: '#38bdf8', unbreakable: true, shape: 'pyramid',
        program: {
          nodes: [
            { id: 'n1', type: 'ev_click', x: 36, y: 72, cfg: {} },
            {
              id: 'n2', type: 'act_2d_screen', x: 240, y: 72,
              cfg: { screen2d: global.WM3D.createShopTemplate2D ? global.WM3D.createShopTemplate2D() : null }
            }
          ],
          wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
        }
      });

      // 破壊テスト用ブロック（壊すとcoin+5）
      const coinProg = {
        nodes: [
          { id: 'n1', type: 'ev_break', x: 36, y: 60, cfg: {} },
          { id: 'n2', type: 'var_add', x: 228, y: 60, cfg: { varName: 'coin', amount: 5 } }
        ],
        wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
      };
      this.setBlock(-2, 1, 1, { color: '#f472b6', maxHp: 1, program: coinProg });
      this.setBlock(-2, 2, 1, { color: '#f472b6', maxHp: 1, shape: 'prism', program: coinProg });
      this.setBlock(-2, 1, 2, { color: '#94a3b8', maxHp: 4, program: coinProg });

      // ジャンプ足場＆ゴール
      this.setBlock(0, 0, 4, { color: '#b45309', unbreakable: true });
      this.setBlock(0, 1, 6, {
        color: '#facc15', unbreakable: true,
        program: {
          nodes: [
            { id: 'n1', type: 'ev_step', x: 40, y: 80, cfg: {} },
            { id: 'n2', type: 'act_jump', x: 240, y: 80, cfg: { power: 14 } }
          ],
          wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
        }
      });
      this.setBlock(0, 3, 9, { color: '#b45309', unbreakable: true });
      this.setBlock(1, 3, 9, { color: '#b45309', unbreakable: true });
      this.setBlock(0, 3, 11, {
        color: '#a855f7', unbreakable: true, shape: 'sphere', lightLevel: 9, lightColor: '#c084fc',
        program: {
          nodes: [
            { id: 'n1', type: 'ev_step', x: 40, y: 80, cfg: {} },
            { id: 'n2', type: 'act_goal', x: 240, y: 80, cfg: {} }
          ],
          wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
        }
      });
    }

    loadPresetSmashRoom() {
      this.clear();
      this.worldType = 'normal';
      this.playerType = 'normal';
      this.startPos = { x: 0, y: 1, z: -2 };
      this.addVarDef('score', 'number', 0, true);
      for (let x = -4; x <= 4; x++) {
        for (let z = -4; z <= 4; z++) {
          this.setBlock(x, 0, z, { color: '#64748b', unbreakable: true });
        }
      }
      const breakProg = {
        nodes: [
          { id: 'n1', type: 'ev_break', x: 36, y: 60, cfg: {} },
          { id: 'n2', type: 'var_add', x: 228, y: 60, cfg: { varName: 'score', amount: 10 } }
        ],
        wires: [{ fromNodeId: 'n1', fromPin: 'exec', toNodeId: 'n2', toPin: 'exec' }]
      };
      for (let x = -2; x <= 2; x++) {
        for (let y = 1; y <= 3; y++) {
          for (let z = 1; z <= 3; z++) {
            const col = (x + y + z) % 2 === 0 ? '#f472b6' : '#38bdf8';
            this.setBlock(x, y, z, { color: col, maxHp: 1, program: breakProg });
          }
        }
      }
    }

    loadPresetFlat() {
      this.clear();
      this.worldType = 'normal';
      this.playerType = 'normal';
      this.startPos = { x: 0, y: 1, z: 0 };
      for (let x = -3; x <= 3; x++) {
        for (let z = -3; z <= 3; z++) {
          this.setBlock(x, 0, z, { color: '#22c55e', unbreakable: true });
        }
      }
    }
  }

  global.WM3D.DEFAULT_BLOCK = DEFAULT_BLOCK;
  global.WM3D.DEFAULT_SKY = DEFAULT_SKY;
  global.WM3D.cloneBlockTemplate = cloneBlockTemplate;
  global.WM3D.WorldData = WorldData;
})(window);
