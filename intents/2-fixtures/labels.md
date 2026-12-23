# §2 — blind labels, and how they compare

Two fresh agents labelled the 24 cases on 2026-12-23, after review round 2's fixes
(plan, subtask 6; spec B9): one the first 12, at `01696e3`; the other the last 12, at
`5a13d98`. In between only case 3's element, requirement 3's paraphrase and two
sentences of Overall residual risk changed, which none of the last 12 cites. Each had only the six documents, `device.json`, its requirements, their elements
without the answers, and B7's rule, in a folder outside the repository. Both report
having opened nothing else and seen no answers.

**Result: no disagreement.** The same verdict in 24 of 24 cases, the same answer
for 45 of 45 elements, and the same section for all 34 supported ones. Every quote
was checked by script to occur in the document named. They found **no second
section** that fully supports any element.

A first labelling of the first 12 at `5a13d98` gave the same answers, but found that
"risks controlled" (3) also had Overall residual risk as a home. That was F6; the
element is now "risks controlled by measures" and has one home.

For requirement 4 the labeller also looked for a residual risk or side effect that
some document names and the instructions leave out (round 2, F4). It found none.

What they could infer: three requirements came without elements, which gives away
`not_applicable`; so does their rule, compared with the device file.

**The two earlier labellings**, each by another fresh agent, also agreed on all 24
cases: at `f5717fa` (42 elements, four with a second section; review round 1 judged
three of them defects, F1, now fixed) and at `1a069b2` (44 elements). Both files
are in git history.

## Labels

| Ref | Blind label | Confidence | Elements: section that supports each |
| --- | --- | --- | --- |
| 3 | met | high | a documented plan: Risk management summary / Risk management process<br>hazards identified and analysed: Risk management summary / Hazard analysis<br>risks evaluated for intended use and foreseeable misuse: Risk management summary / Hazard analysis<br>risks controlled by measures: Risk management summary / Risk control measures<br>production and market experience fed back: Risk management summary / Production and post-production information |
| 4 | met | high | safe design first: Risk management summary / Risk control measures<br>protective measures and alarms next: Risk management summary / Risk control measures<br>users told of residual risks: Labelling and instructions for use / Warnings and residual risks |
| 5 | partly_met | medium | ergonomics and use environment reduce use error: Risk management summary / Use-related risks<br>users' knowledge, experience and training taken into account: none |
| 6 | missing | high | lifetime stated: none<br>performance kept over it under normal stress: none |
| 7 | met | high | transport and storage conditions given: Labelling and instructions for use / Transport and storage<br>performance shown to be unaffected by them: Labelling and instructions for use / Transport and storage |
| 8 | met | high | known risks and side effects minimised: Risk management summary / Overall residual risk<br>acceptable against the benefits: Clinical evaluation summary / Benefit-risk conclusion |
| 11.4 | not_applicable | high | — |
| 11.5 | not_applicable | high | — |
| 14.1 | partly_met | medium | safe and unimpaired with the infusion sets: Device description / Compatible infusion sets<br>connections designed against misconnection: Device description / Compatible infusion sets<br>restrictions on combinations stated on label or in instructions: none |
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

The labellers' own, with the side they took. None is a disagreement.

- **4:** the instructions leave out the contra-indications and
  the wider tolerance below 1 mL/h. The documents present these as limits of use
  and a performance figure, not as residual risks. Counted as supported.
- **3, controls:** Use-related risks covers use errors only. Not a second home.
- **5** (medium confidence): nurses and physicians are named as users; nothing says their knowledge or
  training shaped the design. Not supported.
- **6:** a 2,000-hour software run and a twelve-monthly inspection, but neither is
  tied to a lifetime. Not supported.
- **14.1** (medium confidence): the FS-series sets are named in the Device description, not on the label
  or in the instructions. Not supported.
- **18.8:** checksums on stored settings protect against faults, not against
  unauthorised access. Not supported.
- **20.6:** the only temperatures given are for transport and storage. Not supported.
- **21.2:** "It does the same if it finds that it is not delivering as programmed"
  needs the sentence before it. Counted as supported.

They saw no sentence that states a gap. Faintly close: Reporting problems names only
the manufacturer, and Package contents doesn't say which infusion sets.

## Corrections

None yet. Eric confirms or corrects each case in the live check.
