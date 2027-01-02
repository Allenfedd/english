import fs from 'node:fs';
import path from 'node:path';
import { normalizeKey } from '../generator_lottery.mjs';
import { LEDGER_PATH, MANIFEST_PATH, PACKS_DIR, readJson } from '../validators/shared.mjs';
import { deriveReadingBlob } from '../validators/daily.mjs';

export function resolveDailyPackSlot(dateStr, overwrite = false) {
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

export function writeWeekendPack(raw, dateStr, seedData) {
  const longReadings = Array.isArray(raw.longReadings) ? raw.longReadings : [];
  const longListenings = Array.isArray(raw.longListenings) ? raw.longListenings : [];
  const wkCustomTopic = (seedData?.mode === 'weekend' && seedData?.customTopic) ? String(seedData.customTopic).trim() : '';
  const primaryReadTitle = String(longReadings[0]?.title || wkCustomTopic || '週末長閱讀').trim();

  const idbBlobs = {};
  const readingHistory = longReadings.map((lr, i) => {
    const id = `reading_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
    const idbKey = `hist_reading_${id}`;
    const wc = lr.word_count || (lr.passages || []).reduce((sum, p) => sum + (p.paragraphs || []).join(' ').split(/\s+/).filter(Boolean).length, 0);
    const isCustom = Boolean(lr._isCustom || wkCustomTopic);
    const customTopicVal = String(lr._customTopic || wkCustomTopic || '').trim();
    idbBlobs[idbKey] = {
      ...lr,
      _examLong: true,
      ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
      track: lr.track || '長篇精讀',
      word_count: wc,
      _sentenceNotes: lr._sentenceNotes || {}
    };
    return {
      id,
      savedAt: dateStr,
      title: lr.title,
      _examLong: true,
      ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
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

  const extDramas = Array.isArray(raw.dramas) ? raw.dramas : [];
  const dramaHistory = extDramas.map((d, i) => {
    const id = `drama_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
    const srcTitle = String(d._sourceTitle || primaryReadTitle).trim();
    const srcLabel = String(d._sourceLabel || `延伸微短劇 · ${srcTitle}`).trim();
    const title = d.episode_title || d.title || '延伸微短劇';
    return {
      id,
      savedAt: dateStr,
      title,
      _examLong: false,
      _isExtension: true,
      _sourceTitle: srcTitle,
      _sourceLabel: srcLabel,
      track: '延伸微短劇',
      level: d.level || d._level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...d, _isExtension: true, _extEp: d._extEp || 1, _sourceTitle: srcTitle, _sourceLabel: srcLabel, _externalSource: srcLabel, _level: d.level || d._level || 'B2' }
    };
  });

  const extSpeakings = Array.isArray(raw.speakingExtensions) ? raw.speakingExtensions : [];
  const speakingHistory = extSpeakings.map((sp, i) => {
    const id = `speaking_wk_${dateStr.replace(/-/g, '')}_${i + 1}`;
    const srcTitle = String(sp._sourceTitle || sp.sourceTitle || primaryReadTitle).trim();
    const srcLabel = String(sp._sourceLabel || `延伸口說 · ${srcTitle}`).trim();
    const title = sp.title || '延伸口說';
    return {
      id,
      savedAt: dateStr,
      title,
      _examLong: false,
      _isExtension: true,
      _sourceTitle: srcTitle,
      _sourceLabel: srcLabel,
      track: '延伸口說',
      level: sp.level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...sp, _isExtension: true, _splitChunks: sp._splitChunks !== false, sourceTitle: srcTitle, _sourceTitle: srcTitle, _sourceLabel: srcLabel }
    };
  });

  const packPayload = {
    _backupFormat: 'dt_english_os_v6',
    mode: 'merge',
    hasAudio: false,
    customMission: null,
    words: [],
    recentHistory: { reading: readingHistory, listening: listeningHistory, drama: dramaHistory, speaking: speakingHistory },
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
    counts: {
      words: 0,
      reading: readingHistory.length,
      listening: listeningHistory.length,
      drama: dramaHistory.length,
      ...(speakingHistory.length ? { speaking: speakingHistory.length } : {})
    }
  });
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  const ledger = fs.existsSync(LEDGER_PATH)
    ? readJson(LEDGER_PATH)
    : { version: 1, lastUpdated: null, normKeys: [], recentHistory: { reading: [], listening: [], drama: [] }, grammarMapState: {}, grammarStats: {} };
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

  return { packPath, readingCount: readingHistory.length, listeningCount: listeningHistory.length };
}

export function writeDailyPack(raw, dateStr, ledger, existingKeys, activeSeed, opts = {}) {
  const { overwrite = false } = opts;
  const readings = Array.isArray(raw.readings) ? raw.readings : [];
  const listenings = Array.isArray(raw.listenings) ? raw.listenings : [];
  const dramas = Array.isArray(raw.dramas) ? raw.dramas : [];
  const rawWords = Array.isArray(raw.words) ? raw.words : [];

  if (!fs.existsSync(PACKS_DIR)) fs.mkdirSync(PACKS_DIR, { recursive: true });
  const slot = resolveDailyPackSlot(dateStr, overwrite);
  const ymd = dateStr.replace(/-/g, '');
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

  if (rawWords.length >= 4 && cleanWords.length < 4) {
    console.warn(`⚠️ 單字去重縮水警告：原始 ${rawWords.length} 字經冷卻帳本去重後僅剩 ${cleanWords.length} 字，建議補齊新字再發布`);
  }

  const dailyCustomTopic = (activeSeed?.mode === 'daily' && activeSeed?.customTopic) ? String(activeSeed.customTopic).trim() : '';
  const idbBlobs = {};
  const readingHistory = readings.map((r, i) => {
    const id = `reading_${ymd}${slot.idSuffix}_${i + 1}`;
    const idbKey = `hist_reading_${id}`;
    const isCustom = Boolean(r._isCustom || (i === 0 && dailyCustomTopic));
    const customTopicVal = String(r._customTopic || (i === 0 ? dailyCustomTopic : '') || '').trim();
    const blob = deriveReadingBlob(r);
    if (isCustom) {
      blob._isCustom = true;
      blob._customTopic = customTopicVal;
    }
    idbBlobs[idbKey] = blob;
    return {
      id,
      savedAt: dateStr,
      title: r.title,
      _examLong: false,
      ...(isCustom ? { _isCustom: true, _customTopic: customTopicVal } : {}),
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

  const dSeed = (activeSeed?.mode === 'daily' && activeSeed.drama) ? activeSeed.drama : {};
  const dramaFallbackTrack = String(dSeed.categoryLabelZh || '').split(/[、，/]/)[0].trim() || '情境微短劇';
  const primaryDailyReadTitle = String(readings[0]?.title || '').trim();
  const isDailyDramaPaired = Boolean(activeSeed?.pairSlot && activeSeed?.customTopic);

  const dramaHistory = dramas.map((d, i) => {
    const isExt = Boolean(d._isExtension || (i === 0 && isDailyDramaPaired));
    const srcTitle = String(d._sourceTitle || primaryDailyReadTitle).trim();
    const srcLabel = String(d._sourceLabel || `延伸微短劇 · ${srcTitle}`).trim();
    return {
      id: `drama_${ymd}${slot.idSuffix}_${i + 1}`,
      savedAt: dateStr,
      title: d.episode_title || d.title || `Micro-Drama ${dateStr}`,
      _examLong: false,
      ...(isExt ? { _isExtension: true, _sourceTitle: srcTitle, _sourceLabel: srcLabel } : {}),
      track: d.track || (isExt ? '延伸微短劇' : dramaFallbackTrack),
      level: d.level || 'B1',
      pinned: false,
      hasAudio: false,
      data: isExt
        ? { ...d, _isExtension: true, _extEp: d._extEp || 1, _sourceTitle: srcTitle, _sourceLabel: srcLabel, _externalSource: srcLabel }
        : d
    };
  });

  const extSpeakings = Array.isArray(raw.speakingExtensions) ? raw.speakingExtensions : [];
  const speakingHistory = extSpeakings.map((sp, i) => {
    const srcTitle = String(sp._sourceTitle || sp.sourceTitle || primaryDailyReadTitle).trim();
    const srcLabel = String(sp._sourceLabel || `延伸口說 · ${srcTitle}`).trim();
    return {
      id: `speaking_${ymd}${slot.idSuffix}_${i + 1}`,
      savedAt: dateStr,
      title: sp.title || '延伸口說',
      _examLong: false,
      _isExtension: true,
      _sourceTitle: srcTitle,
      _sourceLabel: srcLabel,
      track: '延伸口說',
      level: sp.level || 'B2',
      pinned: false,
      hasAudio: false,
      data: { ...sp, _isExtension: true, _splitChunks: sp._splitChunks !== false, sourceTitle: srcTitle, _sourceTitle: srcTitle, _sourceLabel: srcLabel }
    };
  });

  const grammarDrillsIndex = [];
  if (Array.isArray(raw.grammar_drills) && raw.grammar_drills.length) {
    const gdKey = `hist_grammar_drills_${slot.packId}`;
    idbBlobs[gdKey] = raw.grammar_drills;
    grammarDrillsIndex.push({
      packId: slot.packId,
      date: dateStr,
      idbKey: gdKey,
      grammarIds: raw.grammar_drills.map(g => g.grammar_id).filter(Boolean)
    });
  }

  const packPayload = {
    _backupFormat: 'dt_english_os_v6',
    mode: 'merge',
    hasAudio: false,
    customMission: null,
    words: cleanWords,
    grammarDrillsIndex,
    recentHistory: { reading: readingHistory, listening: listeningHistory, drama: dramaHistory, speaking: speakingHistory },
    _idbBlobs: idbBlobs
  };

  const packPath = path.join(PACKS_DIR, slot.packFile);
  fs.writeFileSync(packPath, JSON.stringify(packPayload, null, 2));

  const manifest = fs.existsSync(MANIFEST_PATH)
    ? readJson(MANIFEST_PATH)
    : { version: 1, updatedAt: new Date().toISOString(), packs: [] };
  manifest.packs = (manifest.packs || []).filter(p => p.id !== slot.packId);
  manifest.packs.push({
    id: slot.packId,
    date: dateStr,
    seq: slot.seq,
    file: slot.packFile,
    counts: {
      words: cleanWords.length,
      reading: readingHistory.length,
      listening: listeningHistory.length,
      drama: dramaHistory.length,
      ...(speakingHistory.length ? { speaking: speakingHistory.length } : {})
    }
  });
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  ledger.normKeys = Array.from(existingKeys);
  if (!overwrite && Array.isArray(ledger.plannedQueue) && ledger.plannedQueue.length > 0) {
    ledger.plannedQueue.shift();
  }
  const rSeeds = (activeSeed?.mode === 'daily' && Array.isArray(activeSeed.reading)) ? activeSeed.reading : [];
  const lSeeds = (activeSeed?.mode === 'daily' && Array.isArray(activeSeed.listening)) ? activeSeed.listening : [];
  ledger.lastUpdated = new Date().toISOString();
  const cleanHook = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const warnMissingMeta = (label, card, seedObj) => {
    if (!card?.topic_hook && !seedObj?.customTopic) console.warn(`[warn] ${label}: missing topic_hook (falling back to title)`);
    if (!card?.tension_engine && seedObj?.tensionEngine) console.warn(`[warn] ${label}: missing tension_engine`);
    if (!card?.resolution_type && seedObj?.endingVariant) console.warn(`[warn] ${label}: missing resolution_type`);
  };

  readingHistory.forEach((rh, i) => {
    const rs = rSeeds[i] || {};
    const card = readings[i]?._angle_card;
    warnMissingMeta(`Reading[${i}]._angle_card`, card, rs);
    ledger.recentHistory.reading.unshift({
      topic: rh.title,
      topic_angle: rs.topicAngle || '',
      topic_category: rs.topicCategory || '',
      ending_variant: rs.endingVariant || '',
      tension_engine: rs.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || readings[i]?.title || rh.title || rs.topicAngle || ''),
      savedAt: dateStr,
      grammar_ids: readings[i].grammar_ids || (rs.targetGrammar?.id ? [rs.targetGrammar.id] : [])
    });
  });
  listeningHistory.forEach((lh, i) => {
    const ls = lSeeds[i] || {};
    const sp = listenings[i].speakers || {};
    const card = listenings[i]?._scene_card;
    warnMissingMeta(`Listening[${i}]._scene_card`, card, ls);
    ledger.recentHistory.listening.unshift({
      topic: lh.title,
      topic_angle: ls.topicAngle || '',
      topic_category: ls.topicCategory || '',
      ending_variant: ls.endingVariant || '',
      tension_engine: ls.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || listenings[i]?.title || lh.title || ls.topicAngle || ''),
      accent_pair: ls.accentPair?.id || '',
      setting_city: ls.settingCity || '',
      persona_dynamic: ls.persona || '',
      vibe: ls.vibe || card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(ls.positiveIdiomCandidates) ? ls.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: listenings[i].grammar_ids || (ls.targetGrammar?.id ? [ls.targetGrammar.id] : [])
    });
  });
  dramaHistory.forEach((dh, i) => {
    const sp = dramas[i].speakers || {};
    const card = dramas[i]?._scene_card;
    warnMissingMeta(`Drama[${i}]._scene_card`, card, dSeed);
    ledger.recentHistory.drama.unshift({
      topic: dh.title,
      topic_angle: dSeed.topicAngle || '',
      topic_category: dSeed.topicCategory || '',
      ending_variant: dSeed.endingVariant || '',
      tension_engine: dSeed.tensionEngine || card?.tension_engine || '',
      topic_hook: cleanHook(card?.topic_hook || dramas[i]?.title || dh.title || dSeed.topicAngle || ''),
      accent_pair: dSeed.accentPair?.id || '',
      setting_city: dSeed.settingCity || '',
      persona_dynamic: dSeed.persona || '',
      vibe: dSeed.vibe || card?.vibe || '',
      characters: Object.values(sp).map(x => x?.name).filter(Boolean),
      regional_idioms: Array.isArray(dSeed.positiveIdiomCandidates) ? dSeed.positiveIdiomCandidates : [],
      savedAt: dateStr,
      grammar_ids: dramas[i].grammar_ids || (dSeed.targetGrammar?.id ? [dSeed.targetGrammar.id] : [])
    });
  });

  const refMs = Date.parse(`${dateStr}T00:00:00Z`);
  ['reading', 'listening', 'drama'].forEach(m => {
    const arr = Array.isArray(ledger.recentHistory[m]) ? ledger.recentHistory[m] : [];
    ledger.recentHistory[m] = arr.filter((it, idx) => {
      if (idx < 42) return true;
      const ms = it?.savedAt ? Date.parse(`${it.savedAt}T00:00:00Z`) : NaN;
      return Number.isFinite(refMs) && Number.isFinite(ms) && ((refMs - ms) / 86400000) <= 21;
    }).slice(0, 120);
  });
  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2));

  return {
    packPath,
    wordsCount: cleanWords.length,
    readingCount: readingHistory.length,
    listeningCount: listeningHistory.length,
    dramaCount: dramaHistory.length
  };
}
