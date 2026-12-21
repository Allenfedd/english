#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { normalizeKey } from './generator_lottery.mjs';
import { buildTutorPackForFile } from './build_tutor_pack.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'scripts', 'cooling_ledger.json');
const MANIFEST_PATH = path.join(ROOT, 'data', 'manifest.json');
const PACKS_DIR = path.join(ROOT, 'data', 'packs');
const SEED_PATH = path.join(ROOT, 'scripts', 'today_seed.json');

const VALID_GRAMMAR_IDS = new Set(
  Array.from({ length: 24 }, (_, i) => `G${String(i + 1).padStart(2, '0')}`)
);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readSeedSafe() {
  try {
    return fs.existsSync(SEED_PATH) ? readJson(SEED_PATH) : null;
  } catch {
    return null;
  }
}

function assert(cond, msg, errors) {
  if (!cond) errors.push(msg);
}

const CRUTCH_OPENER_RE = /^(?:honestly|actually|well|so|look|wait|i\s+mean|to\s+be\s+honest|fair\s+(?:enough|call|play)|spot\s+on|hold\s+on)\b(?:\s*[,?!.—–:-]|$)/i;

function normalizeOpener(raw) {
  return String(raw || '').toLowerCase().replace(/[,?!.—–:-]+$/g, '').replace(/\s+/g, ' ').trim();
}

function loadRecentOpeners(currentDateStr, maxPacks = 5) {
  const recent = new Map();
  if (!fs.existsSync(PACKS_DIR)) return recent;
  const files = fs.readdirSync(PACKS_DIR)
    .filter(f => /^\d{4}-\d{2}-\d{2}(?:-\d+)?\.json$/.test(f))
    .sort()
    .slice(-maxPacks);

  for (const file of files) {
    const packDate = file.replace(/\.json$/, '');
    try {
      const pack = readJson(path.join(PACKS_DIR, file));
      const rh = pack?.recentHistory || {};
      const scanTurns = (items, getTurns, getText) => {
        for (const it of (items || [])) {
          for (const t of (getTurns(it) || [])) {
            const m = String(getText(t) || '').trim().match(CRUTCH_OPENER_RE);
            if (!m) continue;
            const key = normalizeOpener(m[0]);
            if (!key) continue;
            if (!recent.has(key)) recent.set(key, new Set());
            recent.get(key).add(packDate);
          }
        }
      };
      scanTurns(rh.listening, it => it?.data?.segments, s => s?.text);
      scanTurns(rh.drama, it => it?.data?.dialogue, t => t?.en);
    } catch {
      // Ignore unreadable historical pack files
    }
  }
  return recent;
}

function checkDialogueOpeners(label, turns, getText, getId, errors, warnings, skipOpenerCheck, recentOpeners = new Map()) {
  const hits = [];
  (turns || []).forEach((t, idx) => {
    const txt = String(getText(t) || '').trim();
    const m = txt.match(CRUTCH_OPENER_RE);
    if (m) {
      hits.push({ id: getId(t, idx), opener: m[0].trim(), key: normalizeOpener(m[0]) });
    }
  });
  if (hits.length >= 2) {
    const hitList = hits.map(h => `${h.id}("${h.opener}")`).join('、');
    const fixIds = hits.slice(1).map(h => h.id).join('、');
    const aiPrompt = `請只修改 ${label} 的 ${fixIds} 開頭，拿掉開頭語氣詞改為直接從動作／問句／具體細節切入，其餘欄位保持不變並輸出完整 JSON。`;
    if (hits.length >= 3 && !skipOpenerCheck) {
      errors.push(`${label}: 過多回合以制式語氣詞開頭（${hitList}），上限最多 1 輪。\n   📋 可直接貼給 AI 修改的指令：${aiPrompt}`);
    } else {
      warnings.push(`⚠️ ${label}: 有 ${hits.length} 輪以語氣詞開頭（${hitList}），建議精簡為最多 1 輪。\n   📋 若要微調可直接貼給 AI：${aiPrompt}`);
    }
  }
  hits.forEach(h => {
    const prevDates = recentOpeners.get(h.key);
    if (prevDates && prevDates.size > 0) {
      warnings.push(`ℹ️ ${label} ${h.id} 開頭 "${h.opener}" 在近期教材（${Array.from(prevDates).sort().join(', ')}）已出現過，可視語境保留或換種接話動作（不退件）。`);
    }
  });
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(text, phrase) {
  const clean = String(phrase || '').trim();
  if (!clean) return false;
  const pat = new RegExp(`(?:^|[^a-z0-9'])${escapeRegExp(clean)}(?:$|[^a-z0-9'])`, 'i');
  return pat.test(String(text || ''));
}

function checkUiLengthWarn(label, val, warnings, maxLen = 40) {
  const s = String(val || '').trim();
  if (s.length > maxLen) {
    warnings.push(`⚠️ ${label} 超過 ${maxLen} 字（目前 ${s.length} 字），手機卡片可能換行過長`);
  }
}

function deriveReadingBlob(raw) {
  const sentences = Array.isArray(raw.sentences) ? raw.sentences : [];
  const pMap = new Map();
  for (const s of sentences) {
    const pid = s.p || 'p1';
    if (!pMap.has(pid)) pMap.set(pid, { p_id: pid, textParts: [], zhParts: [] });
    const entry = pMap.get(pid);
    const enSent = Array.isArray(s.chunks) ? s.chunks.join(' ') : '';
    const zhSent = s.nat_zh || (s.lit_zh ? s.lit_zh.replace(/\s*\/\s*/g, '') : '');
    if (enSent) entry.textParts.push(enSent);
    if (zhSent) entry.zhParts.push(zhSent);
  }
  const paragraphs = Array.from(pMap.values()).map(p => ({
    p_id: p.p_id,
    text: p.textParts.join(' '),
    zh: p.zhParts.join('')
  }));

  const highlights = Array.isArray(raw.highlights) ? raw.highlights : [];
  const vocabGlossary = highlights
    .filter(h => !Array.isArray(h.roles) || h.roles.includes('glossary') || h.roles.includes('blocker'))
    .map(h => ({
      t: h.expr || h.t || '',
      l: h.lemma || h.l || '',
      pos: h.pos || '',
      zh: h.zh || '',
      hl: 1
    }));

  const wordCount = paragraphs
    .map(p => p.text)
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    ...raw,
    paragraphs,
    word_count: raw.word_count || wordCount,
    vocab_glossary: raw.vocab_glossary || vocabGlossary,
    schemaVersion: 2
  };
}

function validateReading(r, idx, errors, warnings) {
  const label = `Reading[${idx}]`;
  const keys = Object.keys(r);
  assert(keys[0] === '_angle_card', `${label}: first key must be _angle_card`, errors);
  assert(typeof r.title === 'string' && r.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(r.sentences) && r.sentences.length > 0, `${label}: empty sentences`, errors);

  r.sentences.forEach((s, si) => {
    assert(Array.isArray(s.chunks) && s.chunks.length > 0, `${label}.sentences[${si}]: empty chunks`, errors);
    (s.chunks || []).forEach((ch, ci) => {
      assert(!/^[.,!?;:]/.test(String(ch || '').trim()), `${label}.sentences[${si}].chunks[${ci}]: punctuation must be at END of chunk`, errors);
    });
    const litParts = String(s.lit_zh || '').split('/');
    assert(litParts.length === s.chunks.length, `${label}.sentences[${si}]: lit_zh '/' count (${litParts.length}) !== chunks.length (${s.chunks.length})`, errors);
    assert(Array.isArray(s.core_idx) && s.core_idx.length > 0 && s.core_idx.length < Math.max(2, s.chunks.length), `${label}.sentences[${si}]: invalid core_idx`, errors);
    (s.g || []).forEach(gid => assert(VALID_GRAMMAR_IDS.has(gid), `${label}.sentences[${si}]: invalid grammar id ${gid}`, errors));
  });

  (r.questions || []).forEach((q, qi) => {
    assert(typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < (q.options || []).length, `${label}.questions[${qi}]: invalid answerIndex`, errors);
    assert(typeof q.evidence_sentence_idx === 'number' && q.evidence_sentence_idx >= 0 && q.evidence_sentence_idx < r.sentences.length, `${label}.questions[${qi}]: invalid evidence_sentence_idx`, errors);
    checkUiLengthWarn(`${label}.questions[${qi}].logic_explanation_zh`, q.logic_explanation_zh, warnings);
  });

  (r.xray_sentences || []).forEach((x, xi) => {
    assert(typeof x.sentence_idx === 'number' && x.sentence_idx >= 0 && x.sentence_idx < r.sentences.length, `${label}.xray_sentences[${xi}]: invalid sentence_idx`, errors);
    checkUiLengthWarn(`${label}.xray_sentences[${xi}].why_used_zh`, x.why_used_zh, warnings);
    checkUiLengthWarn(`${label}.xray_sentences[${xi}].anti_literal_tip_zh`, x.anti_literal_tip_zh, warnings);
  });

  assert(Array.isArray(r.highlights) && r.highlights.length > 0, `${label}: highlights must be non-empty array`, errors);
  (r.highlights || []).forEach((h, hi) => checkUiLengthWarn(`${label}.highlights[${hi}].why_used_zh`, h.why_used_zh, warnings));
  assert(!('meta_tags' in r), `${label}: meta_tags must be omitted`, errors);
}

function validateListening(l, idx, errors, warnings) {
  const label = `Listening[${idx}]`;
  const keys = Object.keys(l);
  assert(keys[0] === '_scene_card', `${label}: first key must be _scene_card`, errors);
  assert(typeof l.title === 'string' && l.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(l.segments) && l.segments.length > 0, `${label}: empty segments`, errors);

  const segTextById = new Map();
  l.segments.forEach((seg, si) => {
    segTextById.set(seg.seg_id, String(seg.text || ''));
    assert(Array.isArray(seg.cloze_words) && seg.cloze_words.length >= 1, `${label}.segments[${si}]: cloze_words required`, errors);
    (seg.cloze_words || []).forEach(cw => {
      assert(typeof cw === 'string' && cw.trim().length > 0, `${label}.segments[${si}]: cloze_word cannot be empty`, errors);
      assert(hasWholePhrase(seg.text, cw), `${label}.segments[${si}]: cloze_word "${cw}" not found verbatim (whole word/phrase) in text`, errors);
    });
    assert(!('cloze_template' in seg), `${label}.segments[${si}]: cloze_template must be omitted`, errors);
    checkUiLengthWarn(`${label}.segments[${si}].pronunciation_breakdown`, seg.pronunciation_breakdown, warnings);
    if (seg.part5_quiz) {
      assert(typeof seg.part5_quiz.answerIndex === 'number' && seg.part5_quiz.answerIndex >= 0 && seg.part5_quiz.answerIndex < (seg.part5_quiz.options || []).length, `${label}.segments[${si}].part5_quiz: invalid answerIndex`, errors);
    }
  });

  (l.toeic_questions || []).forEach((q, qi) => {
    assert(typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < (q.options || []).length, `${label}.toeic_questions[${qi}]: invalid answerIndex`, errors);
    if (q.answer_seg_id) assert(segTextById.has(q.answer_seg_id), `${label}.toeic_questions[${qi}]: unknown answer_seg_id ${q.answer_seg_id}`, errors);
  });
  (l.xray_highlights || []).forEach((xh, xi) => {
    assert(typeof xh.exact_quote === 'string' && xh.exact_quote.trim().length > 0, `${label}.xray_highlights[${xi}]: exact_quote cannot be empty`, errors);
    const segText = segTextById.get(xh.seg_id) || '';
    assert(segText.toLowerCase().includes(String(xh.exact_quote || '').trim().toLowerCase()), `${label}.xray_highlights[${xi}]: exact_quote not in ${xh.seg_id}`, errors);
  });
  assert(!('meta_tags' in l), `${label}: meta_tags must be omitted`, errors);
}

function validateDrama(d, idx, errors, warnings) {
  const label = `Drama[${idx}]`;
  const keys = Object.keys(d);
  assert(keys[0] === '_scene_card', `${label}: first key must be _scene_card`, errors);
  assert(Array.isArray(d.dialogue) && d.dialogue.length > 0, `${label}: empty dialogue`, errors);

  const allEn = d.dialogue.map(t => String(t.en || '')).join(' ');
  d.dialogue.forEach((turn, ti) => {
    assert(!('used_target_words' in turn) && !('used_target_idioms' in turn), `${label}.dialogue[${ti}]: used_target_* must be omitted`, errors);
    if (turn.speaker === 'A') {
      assert((turn.acting_cue_zh || '') === '', `${label}.dialogue[${ti}]: Role A acting_cue_zh must be empty string`, errors);
    } else if (turn.speaker === 'B') {
      assert(typeof turn.acting_cue_zh === 'string' && turn.acting_cue_zh.trim().length > 0, `${label}.dialogue[${ti}]: Role B acting_cue_zh required`, errors);
      assert(typeof turn.l2_anti_literal_hint === 'string' && turn.l2_anti_literal_hint.trim().length > 0, `${label}.dialogue[${ti}]: Role B l2_anti_literal_hint required`, errors);
      checkUiLengthWarn(`${label}.dialogue[${ti}].acting_cue_zh`, turn.acting_cue_zh, warnings);
    }
  });
  (d.bonus_idioms || []).forEach((bi, biIdx) => {
    assert(typeof bi.phrase === 'string' && bi.phrase.trim().length > 0 && allEn.includes(bi.phrase), `${label}.bonus_idioms[${biIdx}]: phrase "${bi.phrase}" must appear verbatim in dialogue[].en`, errors);
  });
  assert(d.bonus_improv_line && d.bonus_improv_line.en, `${label}: bonus_improv_line required`, errors);
  assert(!('meta_tags' in d), `${label}: meta_tags must be omitted`, errors);
}

function validateLongReading(lr, idx, errors) {
  const label = `LongReading[${idx}]`;
  assert(lr.examType === 'toeic_multi' || lr.examType === 'ielts_long', `${label}: invalid examType`, errors);
  assert(typeof lr.title === 'string' && lr.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(lr.passages) && lr.passages.length > 0, `${label}: passages required`, errors);
  assert(Array.isArray(lr.questions) && lr.questions.length > 0, `${label}: questions required`, errors);
  (lr.questions || []).forEach((q, qi) => {
    assert(typeof q.answerIndex === 'number', `${label}.questions[${qi}]: answerIndex required`, errors);
  });
}

function validateLongListening(ll, idx, errors) {
  const label = `LongListening[${idx}]`;
  assert(ll.examType === 'toeic_sets' || ll.examType === 'ielts_long', `${label}: invalid examType`, errors);
  assert(typeof ll.title === 'string' && ll.title.trim(), `${label}: missing title`, errors);
  assert(Array.isArray(ll.sets) && ll.sets.length > 0, `${label}: sets required`, errors);
  ll.sets.forEach((s, si) => {
    assert(Array.isArray(s.segments) && s.segments.length > 0, `${label}.sets[${si}]: segments required`, errors);
    assert(Array.isArray(s.questions) && s.questions.length > 0, `${label}.sets[${si}]: questions required`, errors);
  });
}

function resolveDailyPackSlot(dateStr, overwrite = false) {
  if (overwrite) {
    return { seq: 1, packFile: `${dateStr}.json`, packId: `pack_${dateStr}`, idSuffix: '' };
  }
  let seq = 1;
  while (seq < 100) {
    const file = seq === 1 ? `${dateStr}.json` : `${dateStr}-${seq}.json`;
    if (!fs.existsSync(path.join(PACKS_DIR, file))) {
      return {
        seq,
        packFile: file,
        packId: seq === 1 ? `pack_${dateStr}` : `pack_${dateStr}_${seq}`,
        idSuffix: seq === 1 ? '' : `_${seq}`
      };
    }
    seq++;
  }
  const ts = Date.now();
  return { seq, packFile: `${dateStr}-${ts}.json`, packId: `pack_${dateStr}_${ts}`, idSuffix: `_${ts}` };
}

function main() {
  const args = process.argv.slice(2);
  const inIdx = args.indexOf('--input');
  const dateIdx = args.indexOf('--date');
  const isWeekend = args.includes('--weekend');
  const skipOpenerCheck = args.includes('--skip-opener-check');
  const overwrite = args.includes('--overwrite');
  if (inIdx === -1 || !args[inIdx + 1]) {
    console.error('Usage: node scripts/validate_and_pack.mjs --input <raw_json> [--date YYYY-MM-DD] [--weekend] [--skip-opener-check] [--overwrite]');
    process.exit(1);
  }

  const raw = readJson(path.resolve(args[inIdx + 1]));
  const dateStr = (dateIdx !== -1 && args[dateIdx + 1]) ? args[dateIdx + 1] : new Date().toISOString().slice(0, 10);
  const errors = [];
  const warnings = [];

  if (isWeekend || (Array.isArray(raw.longReadings) || Array.isArray(raw.longListenings))) {
    const longReadings = Array.isArray(raw.longReadings) ? raw.longReadings : [];
    const longListenings = Array.isArray(raw.longListenings) ? raw.longListenings : [];
    assert(longReadings.length >= 1 || longListenings.length >= 1, 'At least 1 longReading or longListening required for weekend pack', errors);
    longReadings.forEach((lr, i) => validateLongReading(lr, i, errors));
    longListenings.forEach((ll, i) => validateLongListening(ll, i, errors));
    if (errors.length) {
      console.error('WEEKEND VALIDATION FAILED:\n- ' + errors.join('\n- '));
      process.exit(2);
    }

    const idbBlobs = {};
    const readingHistory = longReadings.map((lr, i) => {
      const id = `reading_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
      const idbKey = `hist_reading_${id}`;
      const wc = lr.word_count || (lr.passages || []).reduce((sum, p) => sum + (p.paragraphs || []).join(' ').split(/\s+/).filter(Boolean).length, 0);
      idbBlobs[idbKey] = { ...lr, _examLong: true, track: lr.track || '長篇精讀', word_count: wc, _sentenceNotes: lr._sentenceNotes || {} };
      return {
        id,
        savedAt: dateStr,
        title: lr.title,
        _examLong: true,
        track: lr.examType === 'toeic_multi' ? 'TOEIC' : 'IELTS',
        level: lr.level || 'B2',
        pinned: false,
        hasAudio: false,
        idbKey
      };
    });

    const listeningHistory = longListenings.map((ll, i) => ({
      id: `listening_wk_${dateStr.replace(/-/g, '')}_${i + 1}`,
      savedAt: dateStr,
      title: ll.title,
      _examLong: true,
      track: ll.examType === 'toeic_sets' ? 'TOEIC' : 'IELTS',
      level: ll.level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...ll, _examLong: true, track: ll.track || '長篇精聽', _sentenceNotes: ll._sentenceNotes || {} }
    }));

    const packPayload = {
      _backupFormat: 'dt_english_os_v6',
      mode: 'merge',
      hasAudio: false,
      customMission: null,
      words: [],
      recentHistory: { reading: readingHistory, listening: listeningHistory, drama: [], speaking: [] },
      _idbBlobs: idbBlobs
    };

    if (!fs.existsSync(PACKS_DIR)) fs.mkdirSync(PACKS_DIR, { recursive: true });
    const packFile = `${dateStr}-weekend.json`;
    const packPath = path.join(PACKS_DIR, packFile);
    fs.writeFileSync(packPath, JSON.stringify(packPayload, null, 2));

    const manifest = fs.existsSync(MANIFEST_PATH)
      ? readJson(MANIFEST_PATH)
      : { version: 1, updatedAt: new Date().toISOString(), packs: [] };
    const packId = `pack_${dateStr}_weekend`;
    manifest.packs = (manifest.packs || []).filter(p => p.id !== packId);
    manifest.packs.push({
      id: packId,
      date: dateStr,
      type: 'weekend',
      file: packFile,
      counts: { words: 0, reading: readingHistory.length, listening: listeningHistory.length, drama: 0 }
    });
    manifest.updatedAt = new Date().toISOString();
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

    const ledger = fs.existsSync(LEDGER_PATH)
      ? readJson(LEDGER_PATH)
      : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };
    const seedData = readSeedSafe();
    const wkReadSeed = seedData?.mode === 'weekend' ? (seedData.longReading || {}) : {};
    const wkListenSeed = seedData?.mode === 'weekend' ? (seedData.longListening || {}) : {};
    ledger.lastUpdated = new Date().toISOString();
    readingHistory.forEach((rh, i) => ledger.recentHistory.reading.unshift({
      topic: rh.title,
      topic_angle: wkReadSeed.topicAngle || '',
      savedAt: dateStr,
      grammar_ids: longReadings[i]?.grammar_ids || (wkReadSeed.targetGrammar?.id ? [wkReadSeed.targetGrammar.id] : [])
    }));
    listeningHistory.forEach((lh, i) => ledger.recentHistory.listening.unshift({
      topic: lh.title,
      topic_angle: wkListenSeed.topicAngle || '',
      accent_pair: wkListenSeed.accentPair?.id || '',
      setting_city: wkListenSeed.settingCity || '',
      persona_dynamic: wkListenSeed.persona || '',
      vibe: wkListenSeed.vibe || '',
      characters: Array.isArray(wkListenSeed.speakers) ? wkListenSeed.speakers : [],
      regional_idioms: Array.isArray(wkListenSeed.positiveIdiomCandidates) ? wkListenSeed.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: longListenings[i]?.grammar_ids || (wkListenSeed.targetGrammar?.id ? [wkListenSeed.targetGrammar.id] : [])
    }));
    ['reading', 'listening'].forEach(m => { ledger.recentHistory[m] = (ledger.recentHistory[m] || []).slice(0, 20); });
    fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));

    console.log(`SUCCESS! Packed WEEKEND ${packPath}`);
    console.log(`Long Reading: ${readingHistory.length}, Long Listening: ${listeningHistory.length}`);
    const tutorRes = buildTutorPackForFile(packPath);
    console.log(`Tutor handouts generated in data/tutor/: ${tutorRes.generatedFiles.map(f => f.file).join(', ')}`);
    return;
  }

  const readings = Array.isArray(raw.readings) ? raw.readings : [];
  const listenings = Array.isArray(raw.listenings) ? raw.listenings : [];
  const dramas = Array.isArray(raw.dramas) ? raw.dramas : [];
  const rawWords = Array.isArray(raw.words) ? raw.words : [];

  assert(readings.length >= 1, 'At least 1 reading required', errors);
  assert(listenings.length >= 1, 'At least 1 listening required', errors);
  assert(dramas.length >= 1, 'At least 1 drama required', errors);
  assert(rawWords.length >= 1, 'At least 1 word required', errors);

  const recentOpeners = loadRecentOpeners(dateStr, 5);
  readings.forEach((r, i) => validateReading(r, i, errors, warnings));
  listenings.forEach((l, i) => {
    validateListening(l, i, errors, warnings);
    checkDialogueOpeners(`Listening[${i}]`, l.segments, s => s.text, (s, si) => s.seg_id || `s${si + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });
  dramas.forEach((d, i) => {
    validateDrama(d, i, errors, warnings);
    checkDialogueOpeners(`Drama[${i}]`, d.dialogue, t => t.en, (t, ti) => `turn ${t.turn || ti + 1}`, errors, warnings, skipOpenerCheck, recentOpeners);
  });

  if (warnings.length) {
    console.warn('\n' + warnings.join('\n') + '\n');
  }

  if (errors.length) {
    console.error('VALIDATION FAILED:\n- ' + errors.join('\n- '));
    process.exit(2);
  }

  const ledger = fs.existsSync(LEDGER_PATH)
    ? readJson(LEDGER_PATH)
    : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };

  if (!fs.existsSync(PACKS_DIR)) fs.mkdirSync(PACKS_DIR, { recursive: true });
  const slot = resolveDailyPackSlot(dateStr, overwrite);
  const ymd = dateStr.replace(/-/g, '');

  const existingKeys = new Set((ledger.normKeys || []).map(normalizeKey).filter(Boolean));
  const cleanWords = [];
  rawWords.forEach((w, idx) => {
    const nk = normalizeKey(w.normKey || w.word || '');
    if (!nk || existingKeys.has(nk)) return;
    existingKeys.add(nk);
    const { srsBox, nextReviewDate, modeLevel, ...rest } = w;
    cleanWords.push({
      type: 'word',
      batchDay: rest.batchDay || 1,
      sources: Array.isArray(rest.sources) && rest.sources.length ? rest.sources : ['vocab_daily'],
      id: rest.id || `w_${ymd}${slot.idSuffix}_${idx}_${nk.replace(/\s+/g, '_')}`,
      ...rest,
      normKey: nk,
      addedDate: dateStr,
      status: 'unreviewed',
      reviews: []
    });
  });

  const idbBlobs = {};
  const readingHistory = readings.map((r, i) => {
    const id = `reading_${ymd}${slot.idSuffix}_${i + 1}`;
    const idbKey = `hist_reading_${id}`;
    idbBlobs[idbKey] = deriveReadingBlob(r);
    return {
      id,
      savedAt: dateStr,
      title: r.title,
      _examLong: false,
      track: r.track || 'DAILY',
      level: r.level || 'B1',
      pinned: false,
      hasAudio: false,
      idbKey
    };
  });

  const listeningHistory = listenings.map((l, i) => ({
    id: `listening_${ymd}${slot.idSuffix}_${i + 1}`,
    savedAt: dateStr,
    title: l.title,
    _examLong: false,
    track: l.track || 'TOEIC',
    level: l.level || 'B1',
    pinned: false,
    hasAudio: false,
    data: l
  }));

  const dramaHistory = dramas.map((d, i) => ({
    id: `drama_${ymd}${slot.idSuffix}_${i + 1}`,
    savedAt: dateStr,
    title: d.episode_title || d.title || `Micro-Drama ${dateStr}`,
    _examLong: false,
    track: d.track || '職場茶水間',
    level: d.level || 'B1',
    pinned: false,
    hasAudio: false,
    data: d
  }));

  const packPayload = {
    _backupFormat: 'dt_english_os_v6',
    mode: 'merge',
    hasAudio: false,
    customMission: null,
    words: cleanWords,
    recentHistory: {
      reading: readingHistory,
      listening: listeningHistory,
      drama: dramaHistory,
      speaking: []
    },
    _idbBlobs: idbBlobs
  };

  const packFile = slot.packFile;
  const packPath = path.join(PACKS_DIR, packFile);
  fs.writeFileSync(packPath, JSON.stringify(packPayload, null, 2));

  // Update data/manifest.json
  const manifest = fs.existsSync(MANIFEST_PATH)
    ? readJson(MANIFEST_PATH)
    : { version: 1, updatedAt: new Date().toISOString(), packs: [] };
  const packId = slot.packId;
  manifest.packs = (manifest.packs || []).filter(p => p.id !== packId);
  manifest.packs.push({
    id: packId,
    date: dateStr,
    seq: slot.seq,
    file: packFile,
    counts: {
      words: cleanWords.length,
      reading: readingHistory.length,
      listening: listeningHistory.length,
      drama: dramaHistory.length
    }
  });
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  // Update cooling_ledger.json
  ledger.normKeys = Array.from(existingKeys);
  if (!overwrite && Array.isArray(ledger.plannedQueue) && ledger.plannedQueue.length > 0) {
    ledger.plannedQueue.shift();
  }
  const seedData = readSeedSafe();
  const rSeeds = (seedData?.mode === 'daily' && Array.isArray(seedData.reading)) ? seedData.reading : [];
  const lSeeds = (seedData?.mode === 'daily' && Array.isArray(seedData.listening)) ? seedData.listening : [];
  const dSeed = (seedData?.mode === 'daily' && seedData.drama) ? seedData.drama : {};
  ledger.lastUpdated = new Date().toISOString();
  readingHistory.forEach((rh, i) => {
    const rs = rSeeds[i] || {};
    ledger.recentHistory.reading.unshift({
      topic: rh.title,
      topic_angle: rs.topicAngle || '',
      savedAt: dateStr,
      grammar_ids: readings[i].grammar_ids || (rs.targetGrammar?.id ? [rs.targetGrammar.id] : [])
    });
  });
  listeningHistory.forEach((lh, i) => {
    const ls = lSeeds[i] || {};
    const sp = listenings[i].speakers || {};
    ledger.recentHistory.listening.unshift({
      topic: lh.title,
      topic_angle: ls.topicAngle || '',
      accent_pair: ls.accentPair?.id || '',
      setting_city: ls.settingCity || '',
      persona_dynamic: ls.persona || '',
      vibe: ls.vibe || listenings[i]._scene_card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(ls.positiveIdiomCandidates) ? ls.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: listenings[i].grammar_ids || (ls.targetGrammar?.id ? [ls.targetGrammar.id] : [])
    });
  });
  dramaHistory.forEach((dh, i) => {
    const sp = dramas[i].speakers || {};
    ledger.recentHistory.drama.unshift({
      topic: dh.title,
      topic_angle: dSeed.topicAngle || '',
      accent_pair: dSeed.accentPair?.id || '',
      setting_city: dSeed.settingCity || '',
      persona_dynamic: dSeed.persona || '',
      vibe: dSeed.vibe || dramas[i]._scene_card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(dSeed.positiveIdiomCandidates) ? dSeed.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: dramas[i].grammar_ids || (dSeed.targetGrammar?.id ? [dSeed.targetGrammar.id] : [])
    });
  });
  ['reading', 'listening', 'drama'].forEach(m => {
    ledger.recentHistory[m] = (ledger.recentHistory[m] || []).slice(0, 20);
  });
  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));

  console.log(`SUCCESS! Packed ${packPath}`);
  console.log(`Words added (after normKey dedup): ${cleanWords.length}, Reading: ${readingHistory.length}, Listening: ${listeningHistory.length}, Drama: ${dramaHistory.length}`);
  const tutorRes = buildTutorPackForFile(packPath);
  console.log(`Tutor handouts generated in data/tutor/: ${tutorRes.generatedFiles.map(f => f.file).join(', ')}`);
}

main();
