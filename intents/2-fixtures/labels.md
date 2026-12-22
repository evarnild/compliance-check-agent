# §2 — blind labels, and how they compare

A fresh agent labelled all 24 cases on 2026-12-22, at `1a069b2`, after review
round 1's fixes (plan, subtask 6; spec B9). It had only the six documents,
`device.json`, `requirements.json`, the elements without their answers, and B7's
rule, in a folder outside the repository. It reports having opened nothing else and
seen no answers.

**Result: no disagreement.** The same verdict in 24 of 24 cases, the same answer
for 44 of 44 elements, and the same section for every supported element. Every
quote was checked by script to occur in the document named. It found **no second
section** that fully supports any element.

What it could infer: three requirements came without elements, which gives away
`not_applicable`; so does their rule, compared with the device file.

**The first labelling**, by another fresh agent at `f5717fa`, also agreed on all 24
cases and its 42 elements, but found four elements with a second section. Review
round 1 judged three of them defects (F1), now fixed. That file is in git history.

## Labels

| Ref | Blind label | Confidence | Elements: section that supports each |
| --- | --- | --- | --- |
| 3 | met | high | a documented plan: Risk management summary / Risk management process<br>hazards identified and analysed: Risk management summary / Hazard analysis<br>risks evaluated for intended use and foreseeable misuse: Risk management summary / Hazard analysis<br>production and market experience fed back: Risk management summary / Production and post-production information |
| 4 | met | high | safe design first: Risk management summary / Risk control measures<br>protective measures and alarms next: Risk management summary / Risk control measures<br>users told of residual risks: Labelling and instructions for use / Warnings and residual risks |
| 5 | partly_met | high | ergonomics and use environment reduce use error: Risk management summary / Use-related risks<br>users' knowledge, experience and training taken into account: none |
| 6 | missing | high | lifetime stated: none<br>performance kept over it under normal stress: none |
| 7 | met | high | transport and storage conditions given: Labelling and instructions for use / Transport and storage<br>performance shown to be unaffected by them: Labelling and instructions for use / Transport and storage |
| 8 | met | high | known risks and side effects minimised: Risk management summary / Overall residual risk<br>acceptable against the benefits: Clinical evaluation summary / Benefit-risk conclusion |
| 11.4 | not_applicable | high | — |
| 11.5 | not_applicable | high | — |
| 14.1 | partly_met | high | safe and unimpaired with the infusion sets: Device description / Compatible infusion sets<br>connections designed against misconnection: Device description / Compatible infusion sets<br>restrictions on combinations stated on label or in instructions: none |
| 17.1 | met | high | repeatable, reliable performance: Software description / Verification and validation<br>single faults in the electronics handled: Device description / Safety architecture<br>single faults in the software handled: Software description / Fault handling |
| 17.2 | partly_met | high | development life cycle: Software description / Development life cycle<br>risk management: Software description / Software risk management<br>information security: none<br>verification and validation: Software description / Verification and validation |
| 17.4 | missing | high | minimum hardware: none<br>network characteristics: none<br>IT security measures: none |
| 18.1 | met | high | risks of a single fault in the electronics removed or reduced: Device description / Safety architecture<br>risks of a single fault in the software removed or reduced: Software description / Fault handling |
| 18.2 | met | high | battery state shown: Device description / Power supply<br>warning before it is critical: Device description / Power supply |
| 18.3 | met | high | alarm on mains failure: Labelling and instructions for use / Alarms |
| 18.6 | met | high | immunity adequate for the intended setting: Device description / Electrical safety and electromagnetic compatibility |
| 18.7 | met | high | shock protection in normal use, and in single fault: Device description / Electrical safety and electromagnetic compatibility |
| 18.8 | missing | high | protected against unauthorised access: none |
| 20.6 | missing | high | accessible parts stay at safe temperatures: none |
| 21.1 | met | high | amount can be set: Labelling and instructions for use / Programming an infusion<br>kept accurately enough: Device description / Pumping mechanism and performance |
| 21.2 | met | high | inadequate delivery signalled: Labelling and instructions for use / Alarms<br>accidental release prevented: Device description / Pumping mechanism and performance |
| 23.1(d) | met | high | instructions supplied with the device: Labelling and instructions for use / Package contents |
| 23.3 | not_applicable | high | — |
| 23.4(z) | partly_met | high | report serious incidents to the manufacturer: Labelling and instructions for use / Reporting problems<br>and to the competent authority: none |

## Closest calls

The labeller's own, with the side it took. None is a disagreement.

- **4:** the instructions list residual risks but don't say the list is complete.
  Counted as supported.
- **5:** nurses and physicians are named as users; nothing says their knowledge or
  training shaped the design. Not supported.
- **6:** a 2,000-hour software run and a twelve-monthly inspection, but no lifetime.
  Not supported.
- **14.1:** the FS-series sets are named in the Device description, not on the label
  or in the instructions. Not supported.
- **17.2:** a looser reader might also cite Risk management process for risk
  management; that section doesn't mention software.
- **21.2:** "It does the same if it finds that it is not delivering as programmed"
  needs the sentence before it. Counted as supported.

It saw no sentence that signals a gap. Faintly close: Reporting problems names only
the manufacturer, and Package contents doesn't say which infusion sets.

## Corrections

None yet. Eric confirms or corrects each case in the live check.
