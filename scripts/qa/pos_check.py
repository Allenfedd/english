#!/usr/bin/env python3
"""
輕量詞性（POS）與假同義詞初篩副腳本（使用 NLTK WordNet）
接收 JSON 陣列（stdin）：[{"word": "intentional", "meta": "adj. · B2 · 通用", "syn": "on purpose, deliberate"}]
輸出 JSON 陣列（stdout）：疑似詞性錯配清單
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LOCAL_NLTK_DATA = os.path.join(ROOT, "tools", "bin", "nltk_data")

try:
    import nltk
    if os.path.isdir(LOCAL_NLTK_DATA) and LOCAL_NLTK_DATA not in nltk.data.path:
        nltk.data.path.insert(0, LOCAL_NLTK_DATA)
    from nltk.corpus import wordnet as wn
    # Probe lazy load
    _ = wn.NOUN
except Exception:
    print(json.dumps({"available": False, "issues": []}, ensure_ascii=False))
    sys.exit(0)

POS_MAP = {
    "n": wn.NOUN, "n.": wn.NOUN, "noun": wn.NOUN,
    "v": wn.VERB, "v.": wn.VERB, "verb": wn.VERB, "vt.": wn.VERB, "vi.": wn.VERB,
    "adj": wn.ADJ, "adj.": wn.ADJ, "a.": wn.ADJ, "adjective": wn.ADJ,
    "adv": wn.ADV, "adv.": wn.ADV, "adverb": wn.ADV,
}

POS_LABEL = {
    wn.NOUN: "n.",
    wn.VERB: "v.",
    wn.ADJ: "adj.",
    wn.ADV: "adv.",
}


def parse_pos_from_meta(meta: str):
    if not meta:
        return None
    head = str(meta).split("·")[0].strip().lower()
    for token in re.split(r"[\s/,]+", head):
        if token in POS_MAP:
            return POS_MAP[token]
    return None


def wordnet_pos_set(phrase: str):
    clean = re.sub(r"[^a-zA-Z\s_-]", "", str(phrase or "")).strip().lower()
    if not clean:
        return set()
    # Multi-word lookup with underscore
    synsets = wn.synsets(clean.replace(" ", "_"))
    if not synsets:
        # Known adverbial phrase heuristic when absent from WordNet
        if clean in {"on purpose", "by accident", "in advance", "on time", "in person", "by chance", "at once", "for sure"}:
            return {wn.ADV}
        return set()
    pos_set = set()
    for s in synsets:
        p = s.pos()
        if p == "s":  # adjective satellite -> adjective
            p = wn.ADJ
        pos_set.add(p)
    return pos_set


def main():
    raw = sys.stdin.read().strip()
    if not raw:
        print(json.dumps({"available": True, "issues": []}, ensure_ascii=False))
        return
    try:
        items = json.loads(raw)
    except Exception:
        print(json.dumps({"available": True, "issues": []}, ensure_ascii=False))
        return

    issues = []
    for item in items:
        word = str(item.get("word") or "").strip()
        target_pos = parse_pos_from_meta(item.get("meta") or "")
        if not target_pos:
            # Fallback to wordnet dominant pos if single unambiguous pos
            w_pos = wordnet_pos_set(word)
            if len(w_pos) == 1:
                target_pos = next(iter(w_pos))
        if not target_pos:
            continue

        syn_raw = str(item.get("syn") or "")
        candidates = [c.strip() for c in re.split(r"[,;/]", syn_raw) if c.strip()]
        for cand in candidates:
            c_pos = wordnet_pos_set(cand)
            if not c_pos:
                continue
            if target_pos not in c_pos:
                issues.append({
                    "word": word,
                    "word_pos": POS_LABEL.get(target_pos, target_pos),
                    "candidate": cand,
                    "candidate_pos": "/".join(sorted(POS_LABEL.get(p, p) for p in c_pos)),
                })

    print(json.dumps({"available": True, "issues": issues}, ensure_ascii=False))


if __name__ == "__main__":
    main()
