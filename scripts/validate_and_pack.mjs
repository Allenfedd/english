#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeKey } from './generator_lottery.mjs';
import {
  LEDGER_PATH,
  LEVEL_WORD_RANGES,
  VALID_REGISTERS,
  VALID_TRAP_TYPES,
  assert,
  checkDialogueOpeners,
  checkEstMinutesWarn,
  countWords,
  hasInflectedPhrase,
  loadRecentOpeners,
  normTextLoose,
  r4ContentOverlapRatio,
  readJson,
  readSeedSafe
} from './validators/shared.mjs';
import {
  checkWordDedupShrinkage,
  deriveReadingBlob,
  validateDrama,
  validateGrammarDrills,
  validateListening,
  validateReading,
  validateRecallDrills,
  validateReviewHitsAndErrors,
  validateStrategyFlash,
  validateWords
} from './validators/daily.mjs';
import {
  validateLongListening,
  validateLongReading,
  validateWeekendPack
} from './validators/weekend.mjs';
import { writeDailyPack, writeWeekendPack } from './lib/pack_writer.mjs';

function scanAnswerBounds(node, p, errors) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item, i) => scanAnswerBounds(item, `${p}[${i}]`, errors));
    return;
  }
  if (Array.isArray(node.options) && 'answerIndex' in node) {
    if (!Number.isInteger(node.answerIndex) || node.answerIndex < 0 || node.answerIndex >= node.options.length) {
      errors.push(`${p}: invalid answerIndex ${node.answerIndex} for ${node.options.length} options`);
    }
  }
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') scanAnswerBounds(v, `${p}.${k}`, errors);
  }
}

function checkAnswerDistribution(label, idxs, warnings, isFourChoiceOnly = false) {
  if (!Array.isArray(idxs) || idxs.length < 4) return;
  if (idxs.every(x => x === idxs[0])) {
    warnings.push(`⚠️ ${label}: 全部 ${idxs.length} 題答案都落在 index ${idxs[0]}（請洗牌選項順序）`);
    return;
  }
  if (isFourChoiceOnly && idxs.length >= 8) {
    const c0 = idxs.filter(x => x === 0).length;
    const c3 = idxs.filter(x => x === 3).length;
    if (c0 === 0 || c3 === 0) {
      warnings.push(`⚠️ ${label}: ${idxs.length} 題四選一出現極端偏移（A=${c0}, D=${c3}），建議洗牌選項`);
    }
  }
}

function main() {
  const args = process.argv.slice(2);
  const inIdx = args.indexOf('--input');
  const dateIdx = args.indexOf('--date');
  const isWeekend = args.includes('--weekend');
  const skipOpenerCheck = args.includes('--skip-opener-check');
  const overwrite = args.includes('--overwrite');
  const legacyPack = args.includes('--legacy-pack');

  if (inIdx === -1 || !args[inIdx + 1]) {
    console.error('Usage: node scripts/validate_and_pack.mjs --input <raw_json> [--date YYYY-MM-DD] [--weekend] [--skip-opener-check] [--overwrite] [--legacy-pack]');
    process.exit(1);
  }

  const raw = readJson(path.resolve(args[inIdx + 1]));
  const dateStr = (dateIdx !== -1 && args[dateIdx + 1]) ? args[dateIdx + 1] : new Date().toISOString().slice(0, 10);
  const errors = [];
  const warnings = [];
  const valOpts = { legacyPack };
  const activeSeed = readSeedSafe();

  if (isWeekend || (Array.isArray(raw.longReadings) || Array.isArray(raw.longListenings))) {
    validateWeekendPack(raw, dateStr, activeSeed, errors, warnings, { skipOpenerCheck, legacyPack });
    if (warnings.length) console.warn('\n' + warnings.join('\n') + '\n');
    if (errors.length) {
      console.error('WEEKEND VALIDATION FAILED:\n- ' + errors.join('\n- '));
      process.exit(2);
    }
    const res = writeWeekendPack(raw, dateStr, activeSeed);
    console.log(`SUCCESS! Packed WEEKEND ${res.packPath}`);
    console.log(`Long Reading: ${res.readingCount}, Long Listening: ${res.listeningCount}`);
    return;
  }

  const readings = Array.isArray(raw.readings) ? raw.readings : [];
  const listenings = Array.isArray(raw.listenings) ? raw.listenings : [];
  const dramas = Array.isArray(raw.dramas) ? raw.dramas : [];
  const rawWords = Array.isArray(raw.words) ? raw.words : [];

  assert(readings.length >= 1, 'At least 1 reading required', errors);
  assert(listenings.length >= 1, 'At least 1 listening required', errors);
  assert(dramas.length >= 1, 'At least 1 drama required', errors);
  assert(Array.isArray(rawWords), 'words must be an array (0–15 optional)', errors);

  const recentOpeners = loadRecentOpeners(dateStr, 5);
  readings.forEach((r, i) => {
    validateReading(r, i, errors, warnings, valOpts);
    if (!legacyPack) {
      validateRecallDrills(r, i, errors, warnings);
      validateStrategyFlash(r, i, activeSeed, errors, warnings);
    }
  });
  validateWords(rawWords, errors, warnings, valOpts);
  if (!legacyPack) {
    validateGrammarDrills(raw.grammar_drills, { readings, listenings, dramas }, errors, warnings);
    validateReviewHitsAndErrors(raw, activeSeed, errors, warnings);
  }
  checkEstMinutesWarn([...readings, ...listenings, ...dramas], false, warnings);
  listenings.forEach((l, i) => {
    validateListening(l, i, errors, warnings, valOpts);
    checkDialogueOpeners(`Listening[${i}]`, l.segments, s => s.text, (s, si) => s.seg_id || `s${si + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });
  dramas.forEach((d, i) => {
    validateDrama(d, i, errors, warnings, valOpts);
    checkDialogueOpeners(`Drama[${i}]`, d.dialogue, t => t.en, (t, ti) => `turn ${t.turn || ti + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });

  const ledger = fs.existsSync(LEDGER_PATH)
    ? readJson(LEDGER_PATH)
    : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };

  const existingKeys = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  checkWordDedupShrinkage(rawWords, existingKeys, errors, warnings, valOpts);
  scanAnswerBounds(raw, 'pack', errors);

  const gdIdxs = [];
  (raw.grammar_drills || []).forEach(g => (g.items || []).forEach(it => {
    if (it?.type === 'choose' && Number.isInteger(it.answerIndex)) gdIdxs.push(it.answerIndex);
  }));
  checkAnswerDistribution('grammar_drills.choose', gdIdxs, warnings);

  const mc4Idxs = [];
  readings.forEach(r => (r.questions || []).forEach(q => {
    if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) mc4Idxs.push(q.answerIndex);
  }));
  listenings.forEach(l => (l.toeic_questions || []).forEach(q => {
    if (Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answerIndex)) mc4Idxs.push(q.answerIndex);
  }));
  checkAnswerDistribution('readings+listenings 4-choice MCQs', mc4Idxs, warnings, true);

  if (warnings.length) console.warn('\n' + warnings.join('\n') + '\n');
  if (errors.length) {
    console.error('VALIDATION FAILED:\n- ' + errors.join('\n- '));
    process.exit(2);
  }

  const res = writeDailyPack(raw, dateStr, ledger, existingKeys, activeSeed, { overwrite });
  console.log(`SUCCESS! Packed ${res.packPath}`);
  console.log(`Words added (after normKey dedup): ${res.wordsCount}, Reading: ${res.readingCount}, Listening: ${res.listeningCount}, Drama: ${res.dramaCount}`);
}

export {
  deriveReadingBlob,
  validateReading,
  validateWords,
  validateRecallDrills,
  validateGrammarDrills,
  validateReviewHitsAndErrors,
  r4ContentOverlapRatio,
  checkWordDedupShrinkage,
  hasInflectedPhrase,
  checkEstMinutesWarn,
  validateListening,
  validateDrama,
  validateLongReading,
  validateLongListening,
  validateStrategyFlash,
  VALID_TRAP_TYPES,
  LEVEL_WORD_RANGES,
  VALID_REGISTERS,
  normTextLoose,
  countWords
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
