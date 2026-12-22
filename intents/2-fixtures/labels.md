# §2 — blind labels, and how they compare

A fresh agent labelled the 24 cases on 2026-12-22, at `f5717fa` (plan, subtask 6;
spec B9). It had only the six documents, `device.json`, `requirements.json`, the
elements without their answers, and B7's rule, in a folder outside the repository.
It reports having opened nothing else and seen no answers.

**Result: no disagreement.** The same verdict in 24 of 24 cases, the same answer
for 42 of 42 elements, and the same section for every supported element. Every
quote was checked by script to occur in the document named.

What it could infer: three requirements came without elements, which gives away
`not_applicable`; so does their rule, compared with the device file.

## Labels

| Ref | Blind label | Confidence | Elements: section that supports each |
| --- | --- | --- | --- |
| 3 | met | high | a documented plan: Risk management summary / Risk management process<br>hazards identified and analysed: Risk management summary / Hazard analysis<br>risks evaluated for intended use and foreseeable misuse: Risk management summary / Hazard analysis<br>production and market experience fed back: Risk management summary / Production and post-production information |
| 4 | met | medium | safe design first: Risk management summary / Risk control measures<br>protective measures and alarms next: Risk management summary / Risk control measures<br>users told of residual risks: Labelling and instructions for use / Warnings and residual risks |
| 5 | partly_met | high | ergonomics and use environment reduce use error: Risk management summary / Use-related risks<br>users' knowledge, experience and training taken into account: none |
| 6 | missing | high | lifetime stated: none<br>performance kept over it under normal stress: none |
| 7 | met | high | transport and storage conditions given: Labelling and instructions for use / Transport and storage<br>performance shown to be unaffected by them: Labelling and instructions for use / Transport and storage |
| 8 | met | high | known risks and side effects minimised: Risk management summary / Overall residual risk<br>acceptable against the benefits: Clinical evaluation summary / Benefit-risk conclusion |
| 11.4 | not_applicable | high | — |
| 11.5 | not_applicable | high | — |
| 14.1 | partly_met | medium | safe and unimpaired with the infusion sets: Device description / Compatible infusion sets<br>connections designed against misconnection: Device description / Compatible infusion sets<br>restrictions on combinations stated on label or in instructions: none |
| 17.1 | met | high | repeatable, reliable performance: Software description / Verification and validation<br>single faults handled: Software description / Fault handling |
| 17.2 | partly_met | high | development life cycle: Software description / Development life cycle<br>risk management: Software description / Software risk management<br>information security: none<br>verification and validation: Software description / Verification and validation |
| 17.4 | missing | high | minimum hardware: none<br>network characteristics: none<br>IT security measures: none |
| 18.1 | met | high | single fault detected and its risk reduced: Device description / Safety architecture |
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

## For the review and the live check

The labeller's remarks. None is a disagreement; whether one needs a change is for
the review, or for Eric when he confirms the cases.

- **A second home for a fact.** It also accepted: hazards identified (3) in
  Software description / Software risk management; single faults handled (17.1) in
  Device description / Safety architecture; single fault detected (18.1) in Software
  description / Fault handling; inadequate delivery signalled (21.2) in Device
  description / Safety architecture. The plan wants one home per fact, because
  retrieval could find such a section and be scored as wrong.
- **4, medium confidence.** The paraphrase says *every* residual risk; no document
  says the list in the instructions is complete.
- **14.1, medium confidence.** The restriction to FS-series sets is in the Device
  description, and contra-indications are in Intended use. Someone who counts
  either would say `met`.
- **Possible hints.** "Report other problems and complaints to Veltrane Medical as
  well" draws attention to the missing authority (23.4(z)). "A fixed order of
  priority" lists a first and a second step, then stops (4). Three sentences follow
  the requirement's wording closely: Overall residual risk, Verification and
  validation, Benefit-risk conclusion.
- **Elements narrower than their paraphrase:** 3, 4, 5, 7, 14.1, 18.7, 20.6, 23.4(z);
  and 18.2 and 18.3 drop the condition that safety depends on the power supply.

## Corrections

None yet. Eric confirms or corrects each case in the live check.
