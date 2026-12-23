# §2 live check, round 3: result

- Commit checked: `f9b30e7ca92c9534e526bac910b3a0cfdf284b66` (HEAD of the worktree; tree clean before and after)
- Date: 2026-12-23
- No server, port, model or external service was used.

| Step | Tag | Did | Saw | Result | Files |
| --- | --- | --- | --- | --- | --- |
| 1 | agent | Wrote and ran `build.mjs`. It reads the requirements, cases, documents, `device.json` and `labels.md` in the worktree, and `blind-labels.json` here, and builds the page. Opened the page in headless Edge at 1100 px and 390 px, light and dark, and clicked a section name. | 24 blocks: 13 `met`, 4 `partly_met`, 4 `missing`, 3 `not_applicable`. 45 elements: 34 with a quote, 11 with "no evidence". 24 blind labels, all equal to the expected verdict; 0 disagreements. 0 quotes not found. 0 failed checks; exit code 0. Nothing wider than the screen. The click opened the closed document at the section. | pass | `page.html`, `build.mjs`, `build-output.txt`, `step-1-top.png`, `step-1-look-closely.png`, `step-1-phone.png`, `step-1-phone-case.png`, `step-1-dark.png`, `step-1-section-link.png` |
| 2 | owner only | Nothing: the judgement is the owner's. | - | not done (owner only) | `page.html` is what to read |

AC6 stays open until the owner has confirmed all 24 cases (step 2).

## The script

Re-run, from this folder: `node build.mjs [output folder] [worktree]`. The output folder
defaults to this one, the worktree to `../../2-fixtures`; `blind-labels.json` must sit beside
the script. `node shots.mjs` retakes the screenshots (Edge, with its own profile in
`tmp-profile`, which can be deleted afterwards).

The counts come from the data and are then compared with the ones the step expects. The
script also recomputes each verdict from the rule, the device and the elements, and
compares verdicts, elements and sections with both label files. A second run into another
folder gave an identical page. On copies with one thing changed (a quoted sentence, a
verdict, a label) it exited 1 and named the case.

Written by the checker, not taken from the repository: the short subjects, the wording of
"To weigh" and its links, which sentences are added around a labeller's quote, and which
sentence stands for "nearest text". Added sentences are unmarked on the page. For 18.1 and
21.2 the brief doesn't say which sections come close, so the links there are the checker's
own choice; the reviews may have meant others.

## What struck the checker while reading

No verdict looked wrong against its paraphrase and quotes. For the owner to weigh:

- **4:** besides training, the regulation's own point on safety information names
  contra-indications, as far as the checker remembers it (not looked up). The instructions
  leave these out; they are only in Intended use. The paraphrase doesn't mention them, so
  `met` follows from the paraphrase, but perhaps not from the full text.
- **17.4:** `missing` follows from the rule "has software". The documents describe embedded
  software and neither describe a network nor say there is none, so an expert might call
  the network part not applicable.
- **18.1:** "Electrical safety and electromagnetic compatibility" says that leakage currents
  and insulation stay within limits "with any single fault". It is the nearest to a second
  section for the electronics element. It covers shock only.
- **18.2, 18.3:** Contra-indications rules out medicines where a few minutes' interruption
  would put the patient in immediate danger. That weakens the claim that safety depends on
  the power supply. The cases don't discuss the condition.
- **7** (minor): transport "on its stand" is allowed, but the vibration and drop tests were
  done in the packaging.
