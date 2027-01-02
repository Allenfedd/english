#!/usr/bin/env node
/**
 * Deterministic 0-Token Handout Skeleton Pre-Assembler
 * Converts data/packs/<id>.json + data/grammar_canon.json into complete RW & Speaking
 * handout JSON skeletons so AI agents only fill pedagogical polish (never drop items).
 *
 * Usage:
 *   node scripts/build_handout_skeleton.mjs --pack data/packs/2027-01-01.json [--out-dir <dir>] [--kind rw|speaking|both]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GRAMMAR_CANON_PATH = path.join(ROOT, 'data', 'grammar_canon.json');

export function loadGrammarCanonMap() {
  const raw = JSON.parse(fs.readFileSync(GRAMMAR_CANON_PATH, 'utf8'));
  const map = new Map();
  for (const node of (raw.nodes || [])) {
    if (node?.id) map.set(String(node.id).toUpperCase(), node);
  }
  return map;
}

function collectPackGrammarIds(pack) {
  const ids = [];
  const seen = new Set();
  const add = (id) => {
    const clean = String(id || '').trim().toUpperCase();
    if (clean && !seen.has(clean)) { seen.add(clean); ids.push(clean); }
  };
  const rh = pack?.recentHistory || {};
  const blobs = pack?._idbBlobs || {};
  for (const r of (rh.reading || [])) {
    const d = r.data || (r.idbKey ? blobs[r.idbKey] : null) || {};
    (d.grammar_ids || []).forEach(add);
  }
  for (const l of (rh.listening || [])) {
    const d = l.data || (l.idbKey ? blobs[l.idbKey] : null) || {};
    (d.grammar_ids || []).forEach(add);
  }
  for (const dr of (rh.drama || [])) {
    const d = dr.data || (dr.idbKey ? blobs[dr.idbKey] : null) || {};
    (d.grammar_ids || []).forEach(add);
  }
  for (const gd of (pack?.grammarDrillsIndex || [])) {
    (gd.grammarIds || []).forEach(add);
  }
  return ids;
}

function resolveRecData(rec, blobs) {
  if (rec?.data && typeof rec.data === 'object') return rec.data;
  if (rec?.idbKey && blobs && blobs[rec.idbKey]) return blobs[rec.idbKey];
  return {};
}

export function buildRwSkeleton(pack, meta = {}) {
  const canon = loadGrammarCanonMap();
  const blobs = pack?._idbBlobs || {};
  const rh = pack?.recentHistory || {};
  const isWeekend = Boolean(meta.isWeekend || (rh.reading || []).some(r => r._examLong));
  const dateStr = meta.date || (rh.reading?.[0]?.savedAt) || new Date().toISOString().slice(0, 10);

  const gids = collectPackGrammarIds(pack);
  const grammar = gids.map(code => {
    const c = canon.get(code);
    return {
      code,
      name: c?.title || code,
      registerTier: c?.register_tier || '口語⇄書面',
      core: c?.core || c?.logicZh || '',
      formulas: Array.isArray(c?.formulas) ? [...c.formulas] : (c?.formula ? [c.formula] : []),
      coreBullets: Array.isArray(c?.coreBullets) ? [...c.coreBullets] : [],
      contrast: c?.contrast ? JSON.parse(JSON.stringify(c.contrast)) : null,
      whenToUse: c?.whenToUse || '',
      extraExamples: [],
      wrongRightPairs: c?.wrongEn && c?.rightEn ? [{
        tag: '核心對照',
        wrong: c.wrongEn,
        right: c.rightEn,
        blindspot: c.trapNoteZh || ''
      }] : [],
      detailChecks: []
    };
  });

  // Group words by track while preserving every word verbatim
  const words = Array.isArray(pack?.words) ? pack.words : [];
  const trackGroups = new Map();
  for (const w of words) {
    const track = String(w?.track || 'GENERAL').toUpperCase();
    if (!trackGroups.has(track)) trackGroups.set(track, []);
    trackGroups.get(track).push({
      word: w.word || '',
      meta: `${w.pos || ''} · ${w.level || 'B1'} · ${w.register || '通用'}`.trim(),
      sourceTag: Array.isArray(w.sources) && w.sources.length ? w.sources.join('/') : track,
      zh: w.zhDef || w.zh_def || w.zh || '',
      family: w.lemma || w.word || '',
      colloc: w.collocation || w.collocation_chunk || '',
      syn: Array.isArray(w.synonyms) ? w.synonyms.join(' / ') : String(w.synonyms || ''),
      ex: w.exampleEn || w.context_sentence || '',
      exZh: w.exampleZh || '',
      confusables: Array.isArray(w.confusables) ? w.confusables : []
    });
  }
  const vocab = Array.from(trackGroups.entries()).map(([track, list]) => ({
    track,
    words: list,
    pitfalls: [],
    nuances: []
  }));

  const reading = (rh.reading || []).map((rec, idx) => {
    const d = resolveRecData(rec, blobs);
    if (d._examLong && Array.isArray(d.passages)) {
      return {
        id: `LR${idx + 1}`,
        track: rec.track || d.examType || 'IELTS',
        level: d.level || rec.level || 'B2',
        title: d.title || rec.title || '',
        summaryZh: d.summary_zh || '',
        documents: d.passages.map((p, pi) => ({
          label: p.label || `Passage ${pi + 1}`,
          gistZh: d.paragraphGistsZh?.[pi] || '',
          paragraphs: (p.paragraphs || []).map((txt, pii) => ({
            id: `p${pi + 1}_${pii + 1}`,
            sentences: [{ en: txt, zh: '' }]
          }))
        })),
        xray: (d.keySentences || []).map(ks => ({
          sentence: ks.sentence || '',
          zh: ks.zh || '',
          formula: ks.grammar || '',
          trunk: '',
          whyUsed: ks.tip || '',
          avoidPair: null,
          examples: []
        })),
        writingTask: null,
        prompt: null
      };
    }
    const pMap = new Map();
    for (const s of (d.sentences || [])) {
      const pid = s.p || 'p1';
      if (!pMap.has(pid)) pMap.set(pid, []);
      pMap.get(pid).push({
        chunks: Array.isArray(s.chunks) ? s.chunks : [],
        core_idx: Array.isArray(s.core_idx) ? s.core_idx : [],
        lit_zh: s.lit_zh || '',
        nat_zh: s.nat_zh || '',
        g: Array.isArray(s.g) ? s.g : []
      });
    }
    return {
      id: `R${idx + 1}`,
      track: d.track || rec.track || 'DAILY',
      level: d.level || rec.level || 'B1',
      title: d.title || rec.title || '',
      registerTone: d.register_tone || '',
      summaryZh: d.summary_zh || '',
      paragraphs: Array.from(pMap.entries()).map(([id, sentences]) => ({ id, sentences })),
      xray: (d.xray_sentences || []).map(x => ({
        sentence: x.original_sentence || (d.sentences?.[x.sentence_idx]?.chunks || []).join(' '),
        formula: x.formula || '',
        trunk: x.core_trunk_en || '',
        trunkZh: x.core_trunk_zh || '',
        evolution: x.sentence_evolution || null,
        whyUsed: x.why_used_zh || '',
        avoidPair: x.anti_literal_tip_zh ? { note: x.anti_literal_tip_zh } : null,
        examples: x.portable_examples || []
      })),
      prompt: d.read_to_speak_prompt_zh ? {
        question: d.read_to_speak_prompt_zh,
        starter: d.read_to_speak_starter || '',
        dailySample: d.read_to_speak_models?.casual?.en || '',
        examSample: d.read_to_speak_models?.exam?.en || '',
        avoid: d.read_to_speak_anti_literal_zh || ''
      } : null
    };
  });

  // Appendix: pull ALL grammar drills & reading comprehension questions verbatim (0 drops)
  const appendixGrammar = [];
  for (const gdIdx of (pack?.grammarDrillsIndex || [])) {
    const drillGroups = blobs[gdIdx.idbKey] || [];
    for (const grp of drillGroups) {
      for (const it of (grp.items || [])) {
        if (it.type === 'choose') {
          appendixGrammar.push({
            grammarId: grp.grammar_id,
            q: it.stem_en || '',
            options: Array.isArray(it.options) ? it.options : [],
            answer: it.options?.[it.answerIndex] || '',
            answerIndex: it.answerIndex,
            explain: it.why_zh || ''
          });
        }
      }
    }
  }
  const appendixReading = (rh.reading || []).map((rec, idx) => {
    const d = resolveRecData(rec, blobs);
    return {
      title: d.title || rec.title || `R${idx + 1}`,
      items: (d.questions || []).map((q, qi) => ({
        id: q.id || `Q${qi + 1}`,
        q: q.prompt || q.question || '',
        options: Array.isArray(q.options) ? q.options : [],
        answerIndex: q.answerIndex,
        answer: Array.isArray(q.options) && Number.isInteger(q.answerIndex) ? q.options[q.answerIndex] : '',
        explain: q.explanationZh || q.logic_explanation_zh || ''
      }))
    };
  });

  return {
    schemaVersion: 2,
    kind: 'rw',
    isWeekend,
    date: dateStr,
    title: isWeekend ? '週末長篇讀寫講義' : '英文讀寫講義',
    topWeapons: [],
    dailyRoute: '文法挑 1 節點（6 分）→ 精讀 1 篇（先盲讀抓主旨、再開視讀斷句掃長句，16 分）→ 寫作微輸出寫 Step 1（8 分）；其餘文章與附錄當選讀。',
    grammar,
    vocab,
    reading,
    appendix: {
      grammar: appendixGrammar,
      vocabCloze: [],
      reading: appendixReading
    }
  };
}

export function buildSpeakingSkeleton(pack, meta = {}) {
  const blobs = pack?._idbBlobs || {};
  const rh = pack?.recentHistory || {};
  const isWeekend = Boolean(meta.isWeekend || (rh.listening || []).some(l => l._examLong));
  const dateStr = meta.date || (rh.listening?.[0]?.savedAt) || new Date().toISOString().slice(0, 10);

  const scripts = [];
  const listeningQuiz = [];
  const pronunciationRules = [];

  (rh.listening || []).forEach((rec, idx) => {
    const d = resolveRecData(rec, blobs);
    const segs = d._examLong
      ? (d.sets || []).flatMap(st => (st.segments || []).map(s => ({ ...s, _speakers: st.speakers })))
      : (d.segments || []);
    scripts.push({
      id: d._examLong ? `LL${idx + 1}` : `L${idx + 1}`,
      kind: 'listening',
      track: d.track || rec.track || 'TOEIC',
      level: d.level || rec.level || 'B1',
      title: d.title || rec.title || '',
      speakers: d.speakers || (d.sets?.[0]?.speakers || []),
      lines: segs.map(s => ({
        segId: s.seg_id || '',
        speaker: s.speaker || '',
        en: s.text || '',
        zh: s.zh || '',
        toneNote: s.pronunciation_breakdown || '',
        tutorPoint: '',
        avoid: ''
      }))
    });
    for (const cs of (d.connected_speech || [])) {
      pronunciationRules.push({
        name: cs.phrase || '',
        soundHint: cs.sound_hint || '',
        explanation: cs.tip_zh || '',
        example: cs.phrase || ''
      });
    }
    const qs = d._examLong
      ? (d.sets || []).flatMap(st => st.questions || [])
      : (d.toeic_questions || []);
    for (const q of qs) {
      listeningQuiz.push({
        q: q.prompt || q.question || '',
        options: Array.isArray(q.options) ? q.options : [],
        answer: q.type === 'blank' ? (q.answerText || '') : (q.options?.[q.answerIndex] || ''),
        explain: q.explanationZh || q.logic_explanation_zh || ''
      });
    }
  });

  (rh.drama || []).forEach((rec, idx) => {
    const d = resolveRecData(rec, blobs);
    scripts.push({
      id: `D${idx + 1}`,
      kind: 'drama',
      track: d.track || rec.track || '微短劇',
      level: d.level || rec.level || 'B1',
      title: d.episode_title || d.title || rec.title || '',
      speakers: d.speakers || {},
      lines: (d.dialogue || []).map((t, ti) => ({
        turn: t.turn || ti + 1,
        speaker: t.speaker || '',
        en: t.en || '',
        zh: t.zh || '',
        toneNote: t.acting_cue_zh || t.emotion_zh || '',
        tutorPoint: '',
        avoid: t.l2_anti_literal_hint || ''
      }))
    });
  });

  return {
    schemaVersion: 2,
    kind: 'speaking',
    isWeekend,
    date: dateStr,
    title: isWeekend ? '週末長獨白口說講義' : '英文口說講義',
    dailyRoute: 'PART 01 跟讀微短劇 3 遍 → PART 02 練 1 組萬用骨架 → PART 03 挑 1 張任務卡開口錄音 → 附錄 3 秒中翻英暖身。',
    topWeapons: [],
    pronunciationLab: { rules: pronunciationRules },
    accentRadar: [],
    patternLab: [],
    scripts,
    speakingUpgrades: [],
    adaptationCards: [],
    followUpDrills: [],
    registerShifts: [],
    appendix: {
      listeningQuiz,
      quickDrills: [],
      rapidReplies: [],
      qaBank: [],
      ieltsNotes: []
    }
  };
}

function main() {
  const args = process.argv.slice(2);
  const pIdx = args.indexOf('--pack');
  const outIdx = args.indexOf('--out-dir');
  const kindIdx = args.indexOf('--kind');
  const kind = kindIdx >= 0 ? String(args[kindIdx + 1] || 'both').toLowerCase() : 'both';
  if (pIdx === -1 || !args[pIdx + 1]) {
    console.error('Usage: node scripts/build_handout_skeleton.mjs --pack <pack.json> [--out-dir <dir>] [--kind rw|speaking|both]');
    process.exit(1);
  }
  const packPath = path.resolve(args[pIdx + 1]);
  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  const baseName = path.basename(packPath, '.json');
  const isWeekend = /weekend/i.test(baseName);
  const dateMatch = baseName.match(/^(\d{4}-\d{2}-\d{2})/);
  const date = dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10);
  const outDir = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : path.join(ROOT, 'evals', 'skeletons');
  fs.mkdirSync(outDir, { recursive: true });

  const written = [];
  if (kind === 'rw' || kind === 'both') {
    const rw = buildRwSkeleton(pack, { date, isWeekend });
    const rwFile = path.join(outDir, `${baseName}-reading-writing.skeleton.json`);
    fs.writeFileSync(rwFile, JSON.stringify(rw, null, 2) + '\n', 'utf8');
    written.push(rwFile);
  }
  if (kind === 'speaking' || kind === 'both') {
    const spk = buildSpeakingSkeleton(pack, { date, isWeekend });
    const spkFile = path.join(outDir, `${baseName}-speaking.skeleton.json`);
    fs.writeFileSync(spkFile, JSON.stringify(spk, null, 2) + '\n', 'utf8');
    written.push(spkFile);
  }
  console.log(`Built ${written.length} skeleton(s):\n- ${written.join('\n- ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
