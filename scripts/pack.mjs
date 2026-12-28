#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCRIPTS_DIR = path.join(ROOT, 'scripts');
const RAW_PACK_PATH = path.join(SCRIPTS_DIR, 'raw_pack.json');
const SEED_PATH = path.join(SCRIPTS_DIR, 'today_seed.json');
const PROMPT_PATH = path.join(SCRIPTS_DIR, 'today_prompt.md');

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  console.log(`
每日產包器（Daily Pack Generator）一鍵小幫手

用法：
  node scripts/pack.mjs 今日學習 [--import-backup <備份檔.json>] [--overwrite]
  node scripts/pack.mjs 週末學習 [--import-backup <備份檔.json>]
  （也支援英文別名：daily / weekend，以及 --clean 清除暫存檔）

自動流程：
  1. 若 scripts/raw_pack.json 尚未存在：
     自動執行抽籤並產生 scripts/today_prompt.md，請將它貼給任意 AI（Claude / ChatGPT / Gemini）
     並把 AI 輸出的 JSON 存成 scripts/raw_pack.json。
  2. 存好 scripts/raw_pack.json 後，再執行一次相同指令：
     自動執行格式校驗、打包寫入 data/packs/（同天連跑自動順延 -2 / -3 不覆寫）與 data/manifest.json、
     更新冷卻帳本與滾動單元佇列，並清理暫存檔。
`);
  process.exit(0);
}

const modeArg = args[0] || '';
const isWeekend = ['週末學習', '周末學習', 'weekend', '--weekend'].includes(modeArg) || args.includes('--weekend');
const isDaily = ['今日學習', '今日学习', 'daily', '--daily'].includes(modeArg);

if (!isWeekend && !isDaily && !args.includes('--clean')) {
  console.error(`❌ 無法辨識的模式：「${modeArg}」`);
  console.error('請輸入「今日學習」或「週末學習」（或 daily / weekend）。');
  process.exit(1);
}

function cleanTempFiles() {
  for (const file of [RAW_PACK_PATH, SEED_PATH, PROMPT_PATH]) {
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }
}

if (args.includes('--clean')) {
  cleanTempFiles();
  console.log('🧹 已清理 scripts/ 暫存檔（raw_pack.json / today_seed.json / today_prompt.md）。');
  process.exit(0);
}

const backupIdx = args.indexOf('--import-backup');
const backupPath = backupIdx !== -1 ? args[backupIdx + 1] : null;
const stateIdx = args.indexOf('--import-state');
const stateArg = stateIdx !== -1 ? args[stateIdx + 1] : null;
const tierIdx = args.indexOf('--tier');
const tierArg = tierIdx !== -1 ? args[tierIdx + 1] : null;
const modeLabel = isWeekend ? '週末學習' : '今日學習';

// Step 2: 若 raw_pack.json 已存在，執行校驗與打包
if (fs.existsSync(RAW_PACK_PATH) && !args.includes('--force-lottery')) {
  console.log(`📦 偵測到 scripts/raw_pack.json，開始校驗與打包【${modeLabel}】...`);
  const validateArgs = [path.join(SCRIPTS_DIR, 'validate_and_pack.mjs'), '--input', RAW_PACK_PATH];
  if (isWeekend) validateArgs.push('--weekend');
  if (args.includes('--overwrite')) validateArgs.push('--overwrite');

  execFileSync(process.execPath, validateArgs, { cwd: ROOT, stdio: 'inherit' });

  cleanTempFiles();
  console.log('\n🧹 已自動清理暫存檔（raw_pack.json / today_seed.json / today_prompt.md）。');
  console.log('🚀 接下來請執行以下指令推送上線：');
  console.log('   git add data/ scripts/cooling_ledger.json');
  console.log(`   git commit -m "chore: add ${isWeekend ? 'weekend' : 'daily'} pack"`);
  console.log('   git push origin main\n');
  process.exit(0);
}

// Step 1: 執行抽籤與組裝 today_prompt.md
console.log(`🎲 開始為【${modeLabel}】執行 6 大維度抽籤與組裝 Prompt...`);
const lotteryArgs = [path.join(SCRIPTS_DIR, 'generator_lottery.mjs')];
if (isWeekend) lotteryArgs.push('--weekend');
if (backupPath) {
  lotteryArgs.push('--import-backup', backupPath);
}
if (stateArg) {
  lotteryArgs.push('--import-state', stateArg);
}
if (tierArg) {
  lotteryArgs.push('--tier', tierArg);
}
if (args.includes('--overwrite')) {
  lotteryArgs.push('--overwrite');
}

execFileSync(process.execPath, lotteryArgs, { cwd: ROOT, stdio: 'inherit' });

console.log(`
✅ 已產生今日 Prompt：scripts/today_prompt.md

👉 下一步：
  1. 打開 scripts/today_prompt.md，全選複製貼給任意 AI（Claude / ChatGPT / Gemini）。
     （首次使用可一併附上 docs/04_DAILY_GENERATOR_SPEC.md 作為格式參考。）
  2. 將 AI 產出的純 JSON 存成：scripts/raw_pack.json
  3. 再次執行相同指令即可自動校驗、打包並清理暫存：
     node scripts/pack.mjs ${modeLabel}
`);
