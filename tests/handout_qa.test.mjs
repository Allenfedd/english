import test from 'node:test';
import assert from 'node:assert/strict';
import { auditHandoutData } from '../scripts/qa/handout_qa.mjs';

test('Case #5: detects Comma Splice and unnatural "sign a rule" in clean reading bucket', () => {
  const sample = {
    reading: [{
      id: 'R1',
      paragraphs: [{
        p_id: 'p1',
        sentences: [{
          chunks: ['Nobody signs a written rule, still everyone seems to claim the exact same corner.']
        }]
      }]
    }]
  };
  const res = auditHandoutData(sample);
  assert.ok(res.issues.some(i => i.rule === 'COMMA_SPLICE' && i.severity === 'error'));
  assert.ok(res.issues.some(i => i.rule === 'SUSPECT_COLLOCATION'));
});

test('Case #10: detects missing stress marker, missing avoid reason, and wrong-bucket comma splice', () => {
  const sample = {
    scripts: [{
      lines: [{
        en: 'Clara, hold on a second by the track gate—are you really about to finish a second litre?',
        toneNote: '語氣帶著輕微驚訝與關心，語速稍微放慢。',
        avoid: '✗ Wait one second near the door, do you really drink? → ✓ Are you really about to finish that?'
      }]
    }]
  };
  const res = auditHandoutData(sample);
  assert.ok(res.issues.some(i => i.rule === 'MISSING_STRESS_MARK'));
  assert.ok(res.issues.some(i => i.rule === 'AVOID_NO_REASON'));
  assert.ok(res.issues.some(i => i.rule === 'AVOID_COMMA_SPLICE'));
});

test('Case #12: detects duplicate appendix questions with high token overlap', () => {
  const sample = {
    appendix: {
      grammar: [
        { q: 'Engineers work around the clock to keep the massive server halls _____ at peak capacity.' },
        { q: 'Technicians operate all night to keep the massive server halls _____ at peak capacity.' }
      ]
    }
  };
  const res = auditHandoutData(sample);
  assert.ok(res.issues.some(i => i.rule === 'DUPLICATE_QUESTION'));
});

test('Spelling consistency: detects UK/US mix inside clean bucket', () => {
  const sample = {
    reading: [{
      id: 'R1',
      paragraphs: [{
        p_id: 'p1',
        sentences: [
          { chunks: ['The city centre opened a new transit hub.'] },
          { chunks: ['Commuters can organize their travel cards at the center.'] }
        ]
      }]
    }]
  };
  const res = auditHandoutData(sample);
  assert.ok(res.issues.some(i => i.rule === 'SPELLING_MIX'));
});

test('Clean high-quality handout passes with zero issues', () => {
  const clean = {
    scripts: [{
      lines: [{
        en: 'Hold on a second—are you really about to finish a second litre?',
        toneNote: '重音落在 **REALLY** 與 **SECOND**，帶出輕微驚訝語氣。',
        avoid: '✗ Do you really drink?（現在簡單式表習慣且缺受詞易誤解為喝酒） → ✓ Are you really about to finish that?'
      }]
    }]
  };
  const res = auditHandoutData(clean);
  assert.equal(res.summary.totalIssues, 0);
});
