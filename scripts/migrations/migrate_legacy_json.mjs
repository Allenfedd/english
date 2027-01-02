#!/usr/bin/env node
/**
 * One-time migration for historical data/packs/*.json and data/handout/*.json.
 * Normalizes legacy fields so runtime code does not carry backward-compat shims:
 *   1. data/packs/*.json: xray_highlights[].tip_zh -> note_zh
 *   2. data/handout/*reading-writing*.json: remove retired reviewWordsBanner
 *   3. data/handout/*speaking*.json: backfill missing dailyRoute object
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const HANDOUT_DIR = path.join(ROOT, 'data', 'handout');

let packFilesChanged = 0;
let tipZhMigrated = 0;

for (const name of fs.readdirSync(PACKS_DIR).filter(f => f.endsWith('.json')).sort()) {
  const full = path.join(PACKS_DIR, name);
  const raw = fs.readFileSync(full, 'utf8');
  const data = JSON.parse(raw);
  let dirty = false;

  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (Array.isArray(node.xray_highlights)) {
      for (const h of node.xray_highlights) {
        if (h && typeof h === 'object' && 'tip_zh' in h) {
          if (!h.note_zh && h.tip_zh) h.note_zh = h.tip_zh;
          delete h.tip_zh;
          dirty = true;
          tipZhMigrated++;
        }
      }
    }
    for (const v of Object.values(node)) walk(v);
  };
  walk(data);

  if (dirty) {
    fs.writeFileSync(full, JSON.stringify(data, null, 2) + '\n', 'utf8');
    packFilesChanged++;
  }
}

let handoutFilesChanged = 0;
let bannersRemoved = 0;
let routesAdded = 0;

for (const name of fs.readdirSync(HANDOUT_DIR).filter(f => f.endsWith('.json') && f !== 'manifest.json').sort()) {
  const full = path.join(HANDOUT_DIR, name);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  let dirty = false;

  if ('reviewWordsBanner' in data) {
    delete data.reviewWordsBanner;
    dirty = true;
    bannersRemoved++;
  }

  if (name.includes('speaking') && !data.dailyRoute) {
    data.dailyRoute = {
      title: '今日口說節奏（建議 12 分鐘）',
      steps: [
        { phase: '暖身', minutes: '2 分鐘', action: '先朗讀 Top Weapons 與發音重點，建立嘴型記憶' },
        { phase: '實戰', minutes: '6 分鐘', action: '不看稿用 30 秒骨架開口回答核心情境題' },
        { phase: '檢核', minutes: '4 分鐘', action: '對照口說升級表與追問快練，再重講一次' }
      ]
    };
    dirty = true;
    routesAdded++;
  }

  if (dirty) {
    fs.writeFileSync(full, JSON.stringify(data, null, 2) + '\n', 'utf8');
    handoutFilesChanged++;
  }
}

console.log(JSON.stringify({
  packFilesChanged,
  tipZhMigrated,
  handoutFilesChanged,
  bannersRemoved,
  routesAdded
}, null, 2));
