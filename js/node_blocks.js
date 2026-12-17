/**
 * 3Dワールドメーカー (3DWM) v2.0 - 全面刷新プログラムブロック＆実行エンジン
 * ・数値/文字ブロックを廃止し、すべてブロック設定内で直接指定する超わかりやすい方式！
 * ・変数タイプ（数値/文字/ON-OFF）、アイテム作成/付与/削除、状態作成/付与/削除、
 *   プレイヤー設定（ジャンプ力/スピード/大きさ/タイプ）、明るさブロックを搭載！
 */
(function (global) {
  'use strict';

  global.WM3D = global.WM3D || {};

  const NODE_CATEGORIES = [
    { id: 'event',  name: '🎯 イベント',     color: '#f59e0b' },
    { id: 'var',    name: '📦 変数・力',     color: '#ec4899' },
    { id: 'item',   name: '🎒 アイテム',     color: '#9333ea' },
    { id: 'status', name: '🔥 状態・バフ',   color: '#f97316' },
    { id: 'player', name: '🏃 プレイヤー',   color: '#06b6d4' },
    { id: 'block',  name: '🧱 ブロック・光', color: '#0284c7' },
    { id: 'flow',   name: '✨ 演出・制御',   color: '#10b981' }
  ];

  const NODE_DEFS = [
    // ==================== 1. イベント (6種) ====================
    {
      type: 'ev_click', name: 'クリックした時', cat: 'event', color: '#f59e0b', width: 156, height: 64,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      desc: 'プレイ中にこのブロックをクリックした瞬間に実行する。'
    },
    {
      type: 'ev_break', name: '壊れた時', cat: 'event', color: '#ef4444', width: 152, height: 64,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      desc: 'このブロックの体力が0になって壊れた瞬間に実行する。'
    },
    {
      type: 'ev_step', name: '上に乗った時', cat: 'event', color: '#eab308', width: 156, height: 64,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      desc: 'プレイヤーがこのブロックの上に乗った瞬間に実行する。'
    },
    {
      type: 'ev_start', name: 'プレイ開始時', cat: 'event', color: '#16a34a', width: 156, height: 64,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      desc: 'プレイモード開始時に1回だけ実行する。'
    },
    {
      type: 'ev_tick', name: '毎秒くり返し', cat: 'event', color: '#d97706', width: 156, height: 64,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      desc: 'プレイ中、1秒ごとに繰り返し実行する。'
    },
    {
      type: 'ev_key', name: '⌨️ キーを押した時', cat: 'event', color: '#b45309', width: 168, height: 68,
      inputs: [], outputs: [{ id: 'exec', label: '実行▶', kind: 'exec' }],
      defaultCfg: { keyCode: 'KeyT' },
      desc: '指定したキーボードを押した瞬間に実行する。'
    },

    // ==================== 2. 変数・力 (7種) ====================
    {
      type: 'var_create', name: '📦 変数作成 (WP専用)', cat: 'var', color: '#be185d', width: 184, height: 74,
      wpOnly: true, inputs: [], outputs: [],
      defaultCfg: { varName: 'score', varType: 'number', initialValue: 0, visible: true },
      desc: '【WP画面専用】タイプ（数値 / 文字 / ON-OFF）を指定してワールド変数を作成する。'
    },
    {
      type: 'var_set', name: '📦 変数に代入', cat: 'var', color: '#e11d48', width: 166, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { varName: 'score', value: '0' },
      desc: 'WP画面で作成した変数に指定した値（数値・文字・ON/OFF）を代入する。'
    },
    {
      type: 'var_add', name: '📦 変数を増減', cat: 'var', color: '#ec4899', width: 166, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { varName: 'score', amount: 1 },
      desc: '数値変数を指定した量だけ増減する（マイナス値で減少）。'
    },
    {
      type: 'var_cond', name: '🔀 変数で条件分岐', cat: 'var', color: '#6d28d9', width: 174, height: 92,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [
        { id: 'yes', label: 'はい▶', kind: 'exec' },
        { id: 'no',  label: 'いいえ▶', kind: 'exec' }
      ],
      defaultCfg: { varName: 'score', op: '>=', compareValue: '10' },
      desc: '変数の値を設定した条件（= / ≠ / ≥ / <）で判定し、「はい」「いいえ」へ分岐する。'
    },
    {
      type: 'var_set_visible', name: '👁️ 変数の画面表示', cat: 'var', color: '#db2777', width: 176, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { varName: 'coin', visible: true },
      desc: '指定した変数をプレイ画面HUDに表示するか隠すかを切り替える。'
    },
    {
      type: 'power_add', name: '💪 「力」を増減', cat: 'var', color: '#f43f5e', width: 164, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { amount: 1 },
      desc: '標準変数「力」（殴りダメージ）を指定量だけ増減する。'
    },
    {
      type: 'power_set', name: '💪 「力」を設定', cat: 'var', color: '#9d174d', width: 164, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { value: 1 },
      desc: '標準変数「力」を指定した数値に設定する。'
    },

    // ==================== 3. アイテム (4種: 作成・付与・削除・判定) ====================
    {
      type: 'item_create', name: '🎒 アイテム作成 (WP専用)', cat: 'item', color: '#7e22ce', width: 192, height: 74,
      wpOnly: true, inputs: [], outputs: [],
      defaultCfg: { itemName: 'カギ', icon: '🗝️', imageData: null },
      desc: '【WP画面専用】新しいアイテムを作成（絵文字または画像アイコンを指定可能）。'
    },
    {
      type: 'item_give', name: '🎒 アイテム付与', cat: 'item', color: '#9333ea', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { itemName: 'カギ', count: 1 },
      desc: '作成したアイテムを選択し、指定個数だけプレイヤーに付与する。'
    },
    {
      type: 'item_remove', name: '🎒 アイテム削除', cat: 'item', color: '#6b21a8', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { itemName: 'カギ', count: 1 },
      desc: '作成したアイテムを選択し、指定個数だけプレイヤーから削除する。'
    },
    {
      type: 'item_check', name: '🎒 アイテム所持分岐', cat: 'item', color: '#581c87', width: 178, height: 92,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [
        { id: 'yes', label: '持ってる▶', kind: 'exec' },
        { id: 'no',  label: '持ってない▶', kind: 'exec' }
      ],
      defaultCfg: { itemName: 'カギ', count: 1 },
      desc: '作成したアイテムを必要個数持っているかで分岐する。'
    },

    // ==================== 4. 状態・バフ (4種: 作成・付与・削除・判定) ====================
    {
      type: 'status_create', name: '🔥 状態作成 (WP専用)', cat: 'status', color: '#c2410c', width: 186, height: 74,
      wpOnly: true, inputs: [], outputs: [],
      defaultCfg: { statusName: 'パワーUP', icon: '🔥', color: '#f97316', imageData: null },
      desc: '【WP画面専用】戦闘やギミック用の状態（毒・無敵・パワーUP等）を作成（画像アイコン対応）。'
    },
    {
      type: 'status_give', name: '🔥 状態付与', cat: 'status', color: '#ea580c', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { statusName: 'パワーUP', duration: 10 },
      desc: '作成した状態をプレイヤーに付与する（秒数0で永続）。'
    },
    {
      type: 'status_remove', name: '🔥 状態削除', cat: 'status', color: '#9a3412', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { statusName: 'パワーUP' },
      desc: 'プレイヤーに付いている指定の状態を解除・削除する。'
    },
    {
      type: 'status_check', name: '🔥 状態判定分岐', cat: 'status', color: '#7c2d12', width: 174, height: 92,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [
        { id: 'yes', label: '状態中▶', kind: 'exec' },
        { id: 'no',  label: '違う▶', kind: 'exec' }
      ],
      defaultCfg: { statusName: 'パワーUP' },
      desc: 'プレイヤーが指定の状態になっているかで分岐する。'
    },

    // ==================== 5. プレイヤー系 (8種) ====================
    {
      type: 'player_set_jump', name: '🦘 ジャンプ力変更', cat: 'player', color: '#0891b2', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { jumpPower: 12 },
      desc: 'プレイヤーのジャンプ力を変更する（標準8.6）。'
    },
    {
      type: 'player_set_speed', name: '⚡ スピード変更', cat: 'player', color: '#0284c7', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { speed: 9.0 },
      desc: 'プレイヤーの移動スピードを変更する（標準5.6）。'
    },
    {
      type: 'player_set_size', name: '📏 プレイヤー大きさ', cat: 'player', color: '#0369a1', width: 176, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { scale: 1.0 },
      desc: 'プレイヤーの大きさを変更する（0.4〜2.5倍。視点高さと当たり判定が変化！）。'
    },
    {
      type: 'player_set_type', name: '🕊️ プレイヤータイプ', cat: 'player', color: '#0ea5e9', width: 178, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { playerType: 'fly' },
      desc: 'プレイヤーを「通常（歩行）」または「浮遊（自由飛行）」に切り替える！'
    },
    {
      type: 'player_hp_set', name: '❤️ プレイヤーHP設定', cat: 'player', color: '#be123c', width: 178, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { hp: 10, maxHp: 10 },
      desc: 'プレイヤーの現在HPと最大HPを設定する。'
    },
    {
      type: 'player_hp_add', name: '💔 HP増減(ダメ/回復)', cat: 'player', color: '#dc2626', width: 184, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { amount: -2 },
      desc: 'プレイヤーのHPを増減する（マイナスでダメージ、プラスで回復！）。'
    },
    {
      type: 'player_teleport', name: '🌀 座標へワープ', cat: 'player', color: '#7c3aed', width: 168, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { x: 0, y: 2, z: 0 },
      desc: 'プレイヤーを指定した3D座標(X, Y, Z)へ瞬間移動させる。'
    },
    {
      type: 'player_respawn', name: '↩️ スタートへ戻す', cat: 'player', color: '#b91c1c', width: 168, height: 68,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      desc: 'プレイヤーをスタート地点へ戻す。'
    },

    // ==================== 6. ブロック・光 (7種) ====================
    {
      type: 'block_light', name: '💡 明るさ設定', cat: 'block', color: '#eab308', width: 172, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { lightLevel: 8, lightColor: '#fde047' },
      desc: 'このブロックの明るさ(0〜10)と光の色を設定！明暗ワールドで周囲を照らす光源になる！'
    },
    {
      type: 'block_move', name: '📦 ブロック移動', cat: 'block', color: '#0284c7', width: 168, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { dx: 0, dy: 1, dz: 0 },
      desc: 'このブロックを指定方向(X, Y, Z)へ移動させる（上に乗ったプレイヤーも運ぶ）。'
    },
    {
      type: 'block_color', name: '🎨 ブロック色変更', cat: 'block', color: '#0d9488', width: 168, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { color: '#38bdf8' },
      desc: 'このブロックの色を変更する。'
    },
    {
      type: 'block_destroy', name: '💥 このブロック消去', cat: 'block', color: '#dc2626', width: 172, height: 68,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      desc: 'このブロック自身を消去する。'
    },
    {
      type: 'block_heal', name: '🔧 ブロック体力回復', cat: 'block', color: '#16a34a', width: 172, height: 68,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      desc: 'このブロックの硬さ(HP)を全回復させる。'
    },
    {
      type: 'block_spawn', name: '🧱 座標にブロック出現', cat: 'block', color: '#0f766e', width: 182, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { x: 0, y: 1, z: 3, color: '#38bdf8', maxHp: 3, shape: 'cube', size: 1.0 },
      desc: '指定した座標に新しいブロックを出現させる。'
    },
    {
      type: 'block_remove_at', name: '🗑️ 指定座標ブロック消去', cat: 'block', color: '#991b1b', width: 186, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { x: 0, y: 1, z: 3 },
      desc: '指定した座標にあるブロックを消去する。'
    },

    // ==================== 7. 演出・制御 (8種) ====================
    {
      type: 'flow_wait', name: '⏱️ 少し待つ', cat: 'flow', color: '#0891b2', width: 158, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '後で▶', kind: 'exec' }],
      defaultCfg: { seconds: 1.0 },
      desc: '指定した秒数だけ待ってから次を実行する。'
    },
    {
      type: 'flow_repeat', name: '🔁 回数くり返し', cat: 'flow', color: '#0e7490', width: 168, height: 86,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [
        { id: 'loop', label: 'くり返し▶', kind: 'exec' },
        { id: 'done', label: '完了後▶', kind: 'exec' }
      ],
      defaultCfg: { count: 3 },
      desc: '設定した回数だけ「くり返し▶」を実行し、終わったら「完了後▶」へ進む。'
    },
    {
      type: 'act_msg', name: '📢 メッセージ表示', cat: 'flow', color: '#10b981', width: 168, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { text: 'やったね！' },
      desc: '画面上部にメッセージを表示する。'
    },
    {
      type: 'act_dialog', name: '💬 セリフ', cat: 'flow', color: '#f59e0b', width: 168, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '閉じたら▶', kind: 'exec' }],
      defaultCfg: {
        speaker: '村人', text: 'ようこそ！', portraitData: null,
        borderColor: '#facc15', bgColor: '#0f172a', textColor: '#ffffff',
        fontSize: 18, fontFamily: 'sans-serif'
      },
      desc: '会話用のRPG風セリフ枠を表示（顔画像・枠色・文字色・サイズ・フォント自由設定）。'
    },
    {
      type: 'ui_layout', name: '📐 UI表示位置設定', cat: 'flow', color: '#0ea5e9', width: 176, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { target: 'vars', x: 20, y: 90, visible: true },
      desc: '変数・インベントリ・バフ(状態)・HP/力バーの表示場所を2D座標(X, Y)で自由に移動＆表示切替！'
    },
    {
      type: 'ui_show_image', name: '🖼️ 画面に画像を表示', cat: 'flow', color: '#8b5cf6', width: 180, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { imageData: null, x: 40, y: 100, width: 180, height: 180, opacity: 1.0, duration: 0 },
      desc: '立ち絵・カットイン・ロゴ・マップ等の画像を2D座標(X, Y)とサイズ指定で画面上に表示する！'
    },
    {
      type: 'ui_clear_images', name: '🧹 画面の画像を消す', cat: 'flow', color: '#64748b', width: 176, height: 68,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      desc: '「画面に画像を表示」で出したオーバーレイ画像をすべて消去する。'
    },
    {
      type: 'act_2d_screen', name: '🎮 2D画面', cat: 'flow', color: '#ec4899', width: 176, height: 78,
      unique: true,
      inputs: [{ id: 'exec', label: '▶開く', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '閉じたら▶', kind: 'exec' }],
      defaultCfg: { screen2d: null },
      desc: '1つ限定！クリックで2Dプログラム画面へ移動（3Dの変数・アイテム・状態と完全連携！）。'
    },
    {
      type: 'act_jump', name: '⬆️ 大ジャンプさせる', cat: 'flow', color: '#059669', width: 170, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { power: 14 },
      desc: 'プレイヤーを上へ勢いよく飛ばす（ジャンプ床に最適）。'
    },
    {
      type: 'act_sound', name: '🔊 効果音を鳴らす', cat: 'flow', color: '#0284c7', width: 164, height: 74,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [{ id: 'exec', label: '次へ▶', kind: 'exec' }],
      defaultCfg: { sound: 'coin' },
      desc: '効果音を鳴らす。'
    },
    {
      type: 'act_goal', name: '🏆 ゴール達成！', cat: 'flow', color: '#9333ea', width: 164, height: 68,
      inputs: [{ id: 'exec', label: '▶実行', kind: 'exec' }],
      outputs: [],
      desc: 'ステージクリア演出＆クリアタイムを表示する！'
    }
  ];

  const NODE_MAP = {};
  NODE_DEFS.forEach((d) => { NODE_MAP[d.type] = d; });

  function runBlockProgram(block, eventType, runtime, eventPayload) {
    if (!block || !block.program || !Array.isArray(block.program.nodes)) return;
    const nodes = block.program.nodes;
    const wires = block.program.wires || [];
    const nodeById = {};
    nodes.forEach((n) => { nodeById[n.id] = n; });

    const execFrom = (fromNodeId, fromPin, stepBudget) => {
      if (stepBudget <= 0) return;
      const nextWires = wires.filter((w) => w.fromNodeId === fromNodeId && w.fromPin === fromPin);
      for (let i = 0; i < nextWires.length; i++) {
        const dst = nodeById[nextWires[i].toNodeId];
        if (!dst) continue;
        const cfg = dst.cfg || {};

        if (dst.type === 'var_set') {
          runtime.setVar(cfg.varName || 'score', cfg.value ?? 0);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'var_add') {
          const cur = Number(runtime.getVar(cfg.varName || 'score')) || 0;
          runtime.setVar(cfg.varName || 'score', cur + (Number(cfg.amount) || 0));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'var_cond') {
          const cur = runtime.getVar(cfg.varName || 'score');
          const cmp = cfg.compareValue ?? '0';
          const op = cfg.op || '>=';
          let pass = false;
          if (op === '==') pass = String(cur) === String(cmp);
          else if (op === '!=') pass = String(cur) !== String(cmp);
          else if (op === '>=') pass = (Number(cur) || 0) >= (Number(cmp) || 0);
          else if (op === '<')  pass = (Number(cur) || 0) < (Number(cmp) || 0);
          execFrom(dst.id, pass ? 'yes' : 'no', stepBudget - 1);
        } else if (dst.type === 'var_set_visible') {
          if (runtime.setVarVisible) runtime.setVarVisible(cfg.varName || 'coin', cfg.visible !== false);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'power_add') {
          runtime.setPower(Math.max(1, runtime.getPower() + (Number(cfg.amount) || 0)));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'power_set') {
          runtime.setPower(Math.max(1, Number(cfg.value) || 1));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'item_give') {
          if (runtime.giveItem) runtime.giveItem(cfg.itemName || 'カギ', Number(cfg.count ?? 1));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'item_remove') {
          if (runtime.removeItem) runtime.removeItem(cfg.itemName || 'カギ', Number(cfg.count ?? 1));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'item_check') {
          const ok = runtime.hasItem ? runtime.hasItem(cfg.itemName || 'カギ', Number(cfg.count ?? 1)) : false;
          execFrom(dst.id, ok ? 'yes' : 'no', stepBudget - 1);
        } else if (dst.type === 'status_give') {
          if (runtime.giveStatus) runtime.giveStatus(cfg.statusName || 'パワーUP', Number(cfg.duration ?? 10));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'status_remove') {
          if (runtime.removeStatus) runtime.removeStatus(cfg.statusName || 'パワーUP');
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'status_check') {
          const ok = runtime.hasStatus ? runtime.hasStatus(cfg.statusName || 'パワーUP') : false;
          execFrom(dst.id, ok ? 'yes' : 'no', stepBudget - 1);
        } else if (dst.type === 'player_set_jump') {
          if (runtime.setPlayerJump) runtime.setPlayerJump(Number(cfg.jumpPower) || 8.6);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_set_speed') {
          if (runtime.setPlayerSpeed) runtime.setPlayerSpeed(Number(cfg.speed) || 5.6);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_set_size') {
          if (runtime.setPlayerSize) runtime.setPlayerSize(Number(cfg.scale) || 1.0);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_set_type') {
          if (runtime.setPlayerType) runtime.setPlayerType(cfg.playerType || 'normal');
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_hp_set') {
          if (runtime.setPlayerHp) runtime.setPlayerHp(Number(cfg.hp) || 10, Number(cfg.maxHp) || 10);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_hp_add') {
          const amt = Number(cfg.amount) || 0;
          if (amt < 0 && runtime.damagePlayer) runtime.damagePlayer(-amt);
          else if (amt > 0 && runtime.healPlayer) runtime.healPlayer(amt);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_teleport') {
          if (runtime.teleportPlayer) runtime.teleportPlayer(Number(cfg.x) || 0, Number(cfg.y) || 2, Number(cfg.z) || 0);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'player_respawn') {
          runtime.respawnPlayer();
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_light') {
          if (block && !block.__isWorld) {
            block.lightLevel = Math.max(0, Math.min(10, Number(cfg.lightLevel) || 0));
            block.lightColor = cfg.lightColor || '#fde047';
          }
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_move') {
          if (runtime.moveBlock) runtime.moveBlock(block, Number(cfg.dx) || 0, Number(cfg.dy) || 0, Number(cfg.dz) || 0);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_color') {
          if (block && !block.__isWorld) block.color = cfg.color || '#38bdf8';
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_destroy') {
          runtime.destroyBlock(block);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_heal') {
          if (block && !block.__isWorld) block.hp = block.maxHp;
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_spawn') {
          if (runtime.spawnBlockAt) {
            runtime.spawnBlockAt(Number(cfg.x) || 0, Number(cfg.y) || 1, Number(cfg.z) || 0, {
              color: cfg.color || '#38bdf8', maxHp: Number(cfg.maxHp) || 3,
              shape: cfg.shape || 'cube', size: Number(cfg.size) || 1.0
            });
          }
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'block_remove_at') {
          if (runtime.removeBlockAt) runtime.removeBlockAt(Number(cfg.x) || 0, Number(cfg.y) || 1, Number(cfg.z) || 0);
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'flow_wait') {
          const ms = Math.max(50, Math.min(10000, (Number(cfg.seconds) || 1) * 1000));
          runtime.schedule(() => execFrom(dst.id, 'exec', stepBudget - 1), ms);
        } else if (dst.type === 'flow_repeat') {
          const cnt = Math.max(0, Math.min(20, Math.round(Number(cfg.count ?? 3))));
          for (let r = 0; r < cnt; r++) execFrom(dst.id, 'loop', Math.min(stepBudget - 1, 20));
          execFrom(dst.id, 'done', stepBudget - 1);
        } else if (dst.type === 'act_msg') {
          runtime.showMessage(String(cfg.text || 'メッセージ'));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'act_dialog') {
          const dcfg = {
            speaker: cfg.speaker || '', text: String(cfg.text || ''),
            portraitData: cfg.portraitData || null,
            borderColor: cfg.borderColor || '#facc15', bgColor: cfg.bgColor || '#0f172a',
            textColor: cfg.textColor || '#ffffff', fontSize: Math.max(12, Math.min(36, Number(cfg.fontSize) || 18)),
            fontFamily: cfg.fontFamily || 'sans-serif'
          };
          if (runtime.showDialog) runtime.showDialog(dcfg, () => execFrom(dst.id, 'exec', stepBudget - 1));
          else execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'ui_layout') {
          if (runtime.setUiLayout) {
            runtime.setUiLayout(cfg.target || 'vars', Number(cfg.x) || 20, Number(cfg.y) || 90, cfg.visible !== false);
          }
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'ui_show_image') {
          if (runtime.showOverlayImage && cfg.imageData) {
            runtime.showOverlayImage({
              imageData: cfg.imageData,
              x: Number(cfg.x) || 40, y: Number(cfg.y) || 100,
              width: Math.max(16, Number(cfg.width) || 180),
              height: Math.max(16, Number(cfg.height) || 180),
              opacity: Math.max(0.05, Math.min(1, Number(cfg.opacity ?? 1))),
              duration: Math.max(0, Number(cfg.duration) || 0)
            });
          }
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'ui_clear_images') {
          if (runtime.clearOverlayImages) runtime.clearOverlayImages();
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'act_2d_screen') {
          if (runtime.open2DScreen) runtime.open2DScreen(cfg.screen2d, () => execFrom(dst.id, 'exec', stepBudget - 1));
          else execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'act_jump') {
          runtime.jumpPlayer(Number(cfg.power ?? 14));
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'act_sound') {
          runtime.playSound(cfg.sound || 'coin');
          execFrom(dst.id, 'exec', stepBudget - 1);
        } else if (dst.type === 'act_goal') {
          runtime.triggerGoal();
        }
      }
    };

    const starts = nodes.filter((n) => {
      if (n.type !== eventType) return false;
      if (eventType === 'ev_key' && eventPayload && eventPayload.keyCode) {
        return ((n.cfg && n.cfg.keyCode) || 'KeyT') === eventPayload.keyCode;
      }
      return true;
    });
    starts.forEach((s) => execFrom(s.id, 'exec', 40));
  }

  global.WM3D.NODE_CATEGORIES = NODE_CATEGORIES;
  global.WM3D.NODE_DEFS = NODE_DEFS;
  global.WM3D.NODE_MAP = NODE_MAP;
  global.WM3D.runBlockProgram = runBlockProgram;
})(window);
