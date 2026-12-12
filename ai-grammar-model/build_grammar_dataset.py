"""Build the EduConnect English Grammar & Exercise dataset from Hugging Face + curated exam items.

Downloads real English grammar chapters from `AbhinavPullat/english-practical-grammar`
and merges them with structured multiple-choice / fill-in-the-blank exercise items
across 8 core grammar topics and 2 document types (EXERCISE vs THEORY_NOTE).
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

import pandas as pd

HF_BASE = "https://huggingface.co/datasets/AbhinavPullat/english-practical-grammar/raw/main/data"
CHAPTER_MAP: list[tuple[str, str]] = [
    ("05_articles.jsonl", "ARTICLES_COMPARISONS"),
    ("08_degrees_of_comparison.jsonl", "ARTICLES_COMPARISONS"),
    ("09_verbs.jsonl", "SUBJECT_VERB_AGREEMENT"),
    ("10_verbs_tenses.jsonl", "TENSES"),
    ("11_active_and_passive_voice.jsonl", "PASSIVE_VOICE"),
    ("12_concord.jsonl", "SUBJECT_VERB_AGREEMENT"),
    ("13_prepositions.jsonl", "PREPOSITIONS"),
    ("15_direct_and_indirect_speech.jsonl", "REPORTED_SPEECH"),
    ("17_clause_patterns.jsonl", "RELATIVE_CLAUSES"),
]

CURATED_EXERCISES: list[tuple[str, str, str]] = [
    # TENSES
    ("1. She usually ____ to school by bus every morning. A. go B. goes C. is going D. went", "TENSES", "EXERCISE"),
    ("2. By the time we arrived at the station, the train ____ already ____. A. has/left B. had/left C. was/leaving D. will/leave", "TENSES", "EXERCISE"),
    ("3. Look! The children ____ football in the schoolyard right now. A. play B. played C. are playing D. have played", "TENSES", "EXERCISE"),
    ("4. I ____ English for five years since 2021. A. learn B. learned C. have been learning D. am learning", "TENSES", "EXERCISE"),
    ("5. While I ____ dinner last night, the phone suddenly rang. A. cooked B. was cooking C. have cooked D. cook", "TENSES", "EXERCISE"),
    ("6. Tomorrow at 9 a.m., we ____ our final presentation. A. will be giving B. gave C. give D. have given", "TENSES", "EXERCISE"),
    ("7. Yesterday, Tom ____ his homework before going to bed. A. finishes B. finished C. has finished D. will finish", "TENSES", "EXERCISE"),
    ("8. Have you ____ been to London before? A. yet B. ever C. ago D. yesterday", "TENSES", "EXERCISE"),
    # PASSIVE_VOICE
    ("9. This historic bridge ____ in 1995 by local engineers. A. built B. was built C. has built D. is building", "PASSIVE_VOICE", "EXERCISE"),
    ("10. English ____ all over the world as an international language. A. speaks B. is spoken C. spoke D. speaking", "PASSIVE_VOICE", "EXERCISE"),
    ("11. The report must ____ before Friday afternoon. A. submit B. be submitted C. submitted D. be submitting", "PASSIVE_VOICE", "EXERCISE"),
    ("12. A new hospital is going to ____ in our district next year. A. build B. be built C. built D. building", "PASSIVE_VOICE", "EXERCISE"),
    ("13. The windows ____ by the students every weekend. A. are cleaned B. clean C. cleaned D. cleaning", "PASSIVE_VOICE", "EXERCISE"),
    ("14. Passive voice is formed with be + past participle (V3/ed) when the subject receives the action.", "PASSIVE_VOICE", "THEORY_NOTE"),
    # CONDITIONALS
    ("15. If it ____ tomorrow, we will cancel the outdoor picnic. A. rains B. rained C. will rain D. had rained", "CONDITIONALS", "EXERCISE"),
    ("16. If I ____ you, I would practice speaking English every day. A. am B. was C. were D. will be", "CONDITIONALS", "EXERCISE"),
    ("17. If she had studied harder, she ____ the scholarship last year. A. would pass B. would have passed C. will pass D. passed", "CONDITIONALS", "EXERCISE"),
    ("18. Unless you ____ now, you will miss the last train. A. leave B. don't leave C. left D. will leave", "CONDITIONALS", "EXERCISE"),
    ("19. Type 1 conditional expresses real future possibility: If + S + V(s/es), S + will + V0.", "CONDITIONALS", "THEORY_NOTE"),
    ("20. Type 2 conditional expresses unreal present situations: If + S + V2/were, S + would + V0.", "CONDITIONALS", "THEORY_NOTE"),
    # RELATIVE_CLAUSES
    ("21. The woman ____ lives next door is a famous IELTS teacher. A. which B. who C. whom D. whose", "RELATIVE_CLAUSES", "EXERCISE"),
    ("22. This is the laptop ____ I bought for my online classes. A. who B. whom C. which D. whose", "RELATIVE_CLAUSES", "EXERCISE"),
    ("23. The student ____ essay won first prize is from Hanoi. A. who B. which C. whose D. whom", "RELATIVE_CLAUSES", "EXERCISE"),
    ("24. Hanoi, ____ is the capital of Vietnam, has many historic sites. A. that B. which C. who D. where", "RELATIVE_CLAUSES", "EXERCISE"),
    ("25. Non-defining relative clauses are separated by commas and cannot use 'that'.", "RELATIVE_CLAUSES", "THEORY_NOTE"),
    # REPORTED_SPEECH
    ("26. She said that she ____ to Ho Chi Minh City the next day. A. will go B. would go C. goes D. went", "REPORTED_SPEECH", "EXERCISE"),
    ("27. He asked me where I ____ from. A. come B. came C. am coming D. will come", "REPORTED_SPEECH", "EXERCISE"),
    ("28. The teacher told us ____ our cameras during the 1:1 lesson. A. turn on B. to turn on C. turning on D. turned on", "REPORTED_SPEECH", "EXERCISE"),
    ("29. In reported speech, backshift present simple to past simple and change 'tomorrow' to 'the next day'.", "REPORTED_SPEECH", "THEORY_NOTE"),
    # PREPOSITIONS
    ("30. My English class starts ____ 7:30 p.m. ____ Mondays and Wednesdays. A. in/on B. at/on C. on/at D. at/in", "PREPOSITIONS", "EXERCISE"),
    ("31. She is very interested ____ learning academic vocabulary. A. on B. at C. in D. for", "PREPOSITIONS", "EXERCISE"),
    ("32. We have lived in Da Nang ____ 2018. A. for B. since C. in D. during", "PREPOSITIONS", "EXERCISE"),
    ("33. Use 'at' for exact times, 'on' for days and dates, and 'in' for months, years, and seasons.", "PREPOSITIONS", "THEORY_NOTE"),
    # ARTICLES_COMPARISONS
    ("34. She plays ____ piano very well and wants to be ____ musician. A. the/a B. a/the C. an/the D. the/an", "ARTICLES_COMPARISONS", "EXERCISE"),
    ("35. This course is much ____ than the previous one. A. useful B. more useful C. most useful D. as useful", "ARTICLES_COMPARISONS", "EXERCISE"),
    ("36. Mount Everest is ____ highest mountain in the world. A. a B. an C. the D. no article", "ARTICLES_COMPARISONS", "EXERCISE"),
    ("37. Use 'the' before superlatives and musical instruments; use 'an' before vowel sounds.", "ARTICLES_COMPARISONS", "THEORY_NOTE"),
    # SUBJECT_VERB_AGREEMENT
    ("38. Neither the teacher nor the students ____ in the classroom right now. A. is B. are C. was D. has", "SUBJECT_VERB_AGREEMENT", "EXERCISE"),
    ("39. Each of the participants ____ given a certificate at the end of the course. A. are B. were C. is D. have", "SUBJECT_VERB_AGREEMENT", "EXERCISE"),
    ("40. The number of online learners ____ increasing rapidly every year. A. are B. is C. were D. have", "SUBJECT_VERB_AGREEMENT", "EXERCISE"),
    ("41. 'The number of + plural noun' takes a singular verb, while 'A number of + plural noun' takes a plural verb.", "SUBJECT_VERB_AGREEMENT", "THEORY_NOTE"),
]


def fetch_hf_rows() -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    for filename, topic in CHAPTER_MAP:
        url = f"{HF_BASE}/{filename}"
        try:
            with urllib.request.urlopen(url, timeout=10) as resp:
                raw = resp.read().decode("utf-8", errors="ignore")
        except Exception as exc:
            print(f"Warning: could not fetch {filename}: {exc}")
            continue

        count = 0
        for line in raw.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except Exception:
                continue
            msgs = obj.get("messages") or []
            user_text = next((m.get("content", "") for m in msgs if m.get("role") == "user"), "").strip()
            assistant_text = next((m.get("content", "") for m in msgs if m.get("role") == "assistant"), "").strip()
            row_type = str(obj.get("type") or "").lower()
            if not user_text:
                continue
            is_exercise = row_type == "exercise" or any(k in user_text.lower() for k in ("fill in", "choose", "correct", "rewrite", "change into", "blank", "____"))
            doc_type = "EXERCISE" if is_exercise else "THEORY_NOTE"
            combined_text = user_text if len(user_text) >= 25 else f"{user_text} {assistant_text[:180]}"
            rows.append({
                "text": combined_text[:450].replace("\n", " "),
                "grammar_topic": topic,
                "doc_type": doc_type,
                "source": f"hf_english_practical_grammar/{filename}",
            })
            count += 1
        print(f"Fetched {count} rows from {filename} -> {topic}")
    return rows


def main() -> None:
    all_rows = fetch_hf_rows()
    for text, topic, doc_type in CURATED_EXERCISES:
        # Weight exam-format items so MCQs and cloze prompts are well-represented
        for _ in range(6):
            all_rows.append({
                "text": text,
                "grammar_topic": topic,
                "doc_type": doc_type,
                "source": "educonnect_curated_exercises",
            })

    df = pd.DataFrame(all_rows).sample(frac=1.0, random_state=42).reset_index(drop=True)
    out_path = Path(__file__).resolve().parent / "dataset" / "english_grammar_dataset.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False, encoding="utf-8")
    print(f"\nSaved {len(df)} total rows to {out_path}")
    print("\nGrammar topic distribution:")
    print(df["grammar_topic"].value_counts().to_string())
    print("\nDoc type distribution:")
    print(df["doc_type"].value_counts().to_string())


if __name__ == "__main__":
    main()
