#!/usr/bin/env node
/**
 * Blind Exam Extractor & Answer-Key Comparator
 * Strips all answer keys, explanations, hints, and evidence quotes from a Stage 1
 * pack or handout JSON so an independent blind solver can attempt every question.
 *
 * Usage:
 *   node scripts/qa/extract_blind_exam.mjs <pack_or_handout.json> [--out <blind.json>]
 *   node scripts/qa/extract_blind_exam.mjs <pack_or_handout.json> --compare <solver_answers.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);

export function extractBlindExam(data) {
  const blind = {
    sourceType: Array.isArray(data?.readings) || Array.isArray(data?.longReadings) ? 'pack' : 'handout',
    questions: []
  };
  const answerKey = {};

  const pushQ = (qid, contextText, stem, options, expectedAnswer, type = 'mcq') => {
    blind.questions.push({
      qid,
      type,
      context: contextText ? String(contextText).slice(0, 3600) : '',
      stem: String(stem || '').trim(),
      options: Array.isArray(options) ? [...options] : []
    });
    answerKey[qid] = expectedAnswer;
  };

  // Daily pack readings
  (data?.readings || []).forEach((r, ri) => {
    const passage = (r.sentences || []).map(s => (s.chunks || []).join(' ')).join(' ');
    (r.questions || []).forEach((q, qi) => {
      pushQ(`R${ri + 1}.Q${qi + 1}`, passage, q.question || q.prompt, q.options, q.answerIndex, q.type || 'mcq');
    });
    (r.strategy_flash?.items || []).forEach((q, qi) => {
      pushQ(`R${ri + 1}.SF${qi + 1}`, passage, q.stem || q.question, q.options, q.answerIndex, 'mcq');
    });
  });

  // Daily pack listenings
  (data?.listenings || []).forEach((l, li) => {
    const transcript = (l.segments || []).map(s => `${s.speaker || ''}: ${s.text || ''}`).join('\n');
    (l.toeic_questions || []).forEach((q, qi) => {
      pushQ(`L${li + 1}.Q${qi + 1}`, transcript, q.question || q.prompt, q.options, q.answerIndex, 'mcq');
    });
    (l.segments || []).forEach((s, si) => {
      if (s.part5_quiz) {
        pushQ(`L${li + 1}.S${si + 1}.P5`, s.text || '', s.part5_quiz.question || s.part5_quiz.stem, s.part5_quiz.options, s.part5_quiz.answerIndex, 'mcq');
      }
    });
  });

  // Daily pack grammar drills
  (data?.grammar_drills || []).forEach((gd, gi) => {
    (gd.items || []).forEach((it, ii) => {
      if (it.type === 'choose') {
        pushQ(`GD${gi + 1}.${gd.grammar_id || 'G'}.Q${ii + 1}`, '', it.stem_en, it.options, it.answerIndex, 'mcq');
      }
    });
  });

  // Weekend pack longReadings / longListenings
  (data?.longReadings || []).forEach((lr, ri) => {
    const passage = (lr.passages || []).map(p => `[${p.label || ''}]\n${(p.paragraphs || []).join('\n')}`).join('\n\n');
    (lr.questions || []).forEach((q, qi) => {
      const opts = Array.isArray(q.options) && q.options.length ? q.options : (String(q.type || '').toLowerCase() === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : []);
      pushQ(`LR${ri + 1}.Q${qi + 1}`, passage, q.prompt || q.question, opts, q.answerIndex, q.type || 'mcq');
    });
  });
  (data?.longListenings || []).forEach((ll, li) => {
    (ll.sets || []).forEach((st, si) => {
      const transcript = (st.segments || []).map(s => `${s.speaker || ''}: ${s.text || ''}`).join('\n');
      (st.questions || []).forEach((q, qi) => {
        if (q.type === 'blank') {
          pushQ(`LL${li + 1}.S${si + 1}.Q${qi + 1}`, transcript, q.prompt || q.question, [], q.answerText, 'blank');
        } else {
          pushQ(`LL${li + 1}.S${si + 1}.Q${qi + 1}`, transcript, q.prompt || q.question, q.options, q.answerIndex, 'mcq');
        }
      });
    });
  });

  // Handout appendix
  (data?.appendix?.grammar || []).forEach((q, qi) => {
    pushQ(`APP.G${qi + 1}`, '', q.q, q.options, q.answer ?? q.answerIndex, 'mcq');
  });
  (data?.appendix?.vocabCloze || []).forEach((q, qi) => {
    pushQ(`APP.VC${qi + 1}`, '', q.sentence, q.options || [], q.answer, 'blank');
  });

  return { blind, answerKey };
}

export function compareBlindAnswers(answerKey, solverAnswers = {}) {
  const diffs = [];
  let matched = 0;
  let total = 0;
  for (const [qid, expected] of Object.entries(answerKey)) {
    total++;
    const got = solverAnswers[qid];
    const norm = (v) => String(v ?? '').trim().toLowerCase();
    if (norm(got) === norm(expected)) {
      matched++;
    } else {
      diffs.push({ qid, expected, solverGot: got ?? null });
    }
  }
  return { total, matched, discrepancyCount: diffs.length, diffs };
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const cmpIdx = args.indexOf('--compare');
  const skip = new Set([outIdx >= 0 ? args[outIdx + 1] : '', cmpIdx >= 0 ? args[cmpIdx + 1] : '']);
  const fileArg = args.find(a => !a.startsWith('--') && !skip.has(a));
  if (!fileArg) {
    console.error('Usage: node scripts/qa/extract_blind_exam.mjs <json> [--out <blind.json>] [--compare <solver.json>]');
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(path.resolve(fileArg), 'utf8'));
  const { blind, answerKey } = extractBlindExam(data);

  if (cmpIdx >= 0 && args[cmpIdx + 1]) {
    const solver = JSON.parse(fs.readFileSync(path.resolve(args[cmpIdx + 1]), 'utf8'));
    const report = compareBlindAnswers(answerKey, solver);
    console.log(JSON.stringify(report, null, 2));
    process.exit(report.discrepancyCount > 0 ? 1 : 0);
  }

  const json = JSON.stringify(blind, null, 2) + '\n';
  if (outIdx >= 0 && args[outIdx + 1]) {
    fs.writeFileSync(path.resolve(args[outIdx + 1]), json, 'utf8');
    console.log(`Extracted ${blind.questions.length} blind question(s) -> ${args[outIdx + 1]}`);
  } else {
    process.stdout.write(json);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
