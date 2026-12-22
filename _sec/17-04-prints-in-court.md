---
title: "Prints in court"
order: 4
level: biometrics
summary: "Crime-scene fingerprints: the myth of zero error, the McKie and Mayfield cases, how context biases examiners, why big databases make false matches certain, and the reforms since."
topics: ["forensics", "McKie case", "cognitive bias", "infallibility"]
takeaways:
  - "A latent print is small, smudged and judged by a person, so examiner skill and expectations matter more than admitted."
  - "McKie, Cowans and Mayfield were matched with confidence and all wrong; context bias made examiners reverse their own matches."
  - "Scale breaks small error rates: one in ten billion looks safe by hand but not across 10 billion comparisons a year."
  - "Belief in infallibility breeds carelessness, and denied failures explode: four examiners were themselves tried for perjury."
  - "Reforms: report error rates, hide irrelevant case facts, document the latent first, and never claim 100% certainty."
---

## How forensic matching works

Prints lifted from a crime scene (**latents**) are searched against a database, and an examiner decides whether one matches a suspect. A match is often enough to convict on its own. The hard part is the latent: small, smudged, distorted, sometimes old.

Countries set different bars for a match:

| Country (as in the book) | Rule |
|---|---|
| UK | 16 matching points (minutiae); a police expert claimed a chance match was one in billions |
| Greece | 10 points |
| Turkey | 8 points |
| USA | no fixed number; it certifies examiners instead, so poorer prints are used but can be challenged |

England and Wales dropped the 16-point rule in 2001 for a non-numerical standard, and Scotland later followed.

## When "certain" was wrong

For almost a century nobody in the UK successfully challenged fingerprint evidence. Then:

- **Shirley McKie**, a Scottish police officer, was matched on 16 points, confirmed by four examiners, to a print at a murder scene she said she had never entered. Senior officers pressed her to give a false explanation for the print; when she refused, she was prosecuted for perjury. No British expert would testify for her, so she brought in two Americans, and was acquitted (1999). The man convicted of the murder was freed on appeal, years of political fighting followed, and she eventually received £750,000.
- **Stephan Cowans** (Boston) served six years for shooting a police officer before DNA testing cleared him; the print was then re-examined and found not to match.
- **Brandon Mayfield**, an Oregon lawyer, was named by the FBI as a Madrid train bomber in 2004 on a match it called "absolutely incontrovertible". Spanish police found the real owner of the print; the FBI paid Mayfield $2m.

## Context biases examiners

Psychologist Itiel Dror tested experts with **their own past casework**:

- Five examiners were shown a pair of prints described as the Mayfield prints and asked where the FBI went wrong. In fact each pair was one the examiner had personally matched in an earlier case. Only one still called it a match.
- Six experts re-judged eight prints they had each handled in recent years; only two were fully consistent, and the other four changed six decisions between them.

FBI proficiency tests have long shown error rates around 1%, and misleading context can push that to 10% or, in some cases, over 50%. The errors cluster in the **difficult** prints, exactly the ones that end up in contested trials.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="The path of fingerprint evidence: latent print, AFIS candidate list, examiner, verifier, court. At each step something can bias or weaken it: the latent is noisy, partial or even planted; the top AFIS candidate primes the examiner; case context leaks to the examiner; the verifier is not blind and knows the first call; and in court the result was presented as having a zero error rate.">
    <defs><marker id="court-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 30H159" marker-end="url(#court-head)" />
    <path class="edge" d="M287 30H316" marker-end="url(#court-head)" />
    <path class="edge" d="M444 30H473" marker-end="url(#court-head)" />
    <path class="edge" d="M601 30H630" marker-end="url(#court-head)" />
    <g class="node node--muted"><rect x="4" y="10" width="126" height="40" rx="8" /><text x="67" y="30">latent</text></g>
    <g class="node node--proc"><rect x="161" y="10" width="126" height="40" rx="8" /><text x="224" y="30">AFIS list</text></g>
    <g class="node node--proc"><rect x="318" y="10" width="126" height="40" rx="8" /><text x="381" y="30">examiner</text></g>
    <g class="node node--proc"><rect x="475" y="10" width="126" height="40" rx="8" /><text x="538" y="30">verifier</text></g>
    <g class="node node--call"><rect x="632" y="10" width="126" height="40" rx="8" /><text x="695" y="30">court</text></g>
    <text class="edge-label" x="67" y="78">noisy, partial,</text>
    <text class="edge-label" x="67" y="98">maybe planted</text>
    <text class="edge-label" x="224" y="78">top candidate</text>
    <text class="edge-label" x="224" y="98">primes the eye</text>
    <text class="edge-label" x="381" y="78">case context</text>
    <text class="edge-label" x="381" y="98">leaks in</text>
    <text class="edge-label" x="538" y="78">not blind:</text>
    <text class="edge-label" x="538" y="98">knows the call</text>
    <text class="edge-label" x="695" y="78">"zero error"</text>
    <text class="edge-label" x="695" y="98">claimed</text>
  </svg>
  <figcaption>Each step can add bias, and the confidence claimed at the end hides all of it</figcaption>
</figure>

## Four lessons

| Lesson | In the fingerprint story |
|---|---|
| **evidence is noisy** | latents are partial and dirty, so the examiner's skill and expectations matter far more than the profession admitted; its main body treated testimony of a "probable" match as misconduct, so only certainty was allowed |
| **scale breaks small error rates** | a one-in-ten-billion chance looks safe when a print is compared by hand with a hundred local burglars; with 10,000 searches a year against a million records, that is 10 billion comparisons, so expect a false 16-point match every year. EU police now search each other's fingerprint and DNA databases (the Prüm system), which multiplies the comparisons again |
| **belief in infallibility breeds carelessness** | 16 points stayed for tradition when computers arrived; all UK experts were police or ex-police, so defendants had nobody independent to hire; blind checking by several examiners would have exposed disagreements, and lost cases |
| **denied failures explode** | as in the Munden cash machine case (see [Phantom withdrawals]({{ site.baseurl }}{% link _sec/12-06-phantom-withdrawals.md %})), procedures and culture arose to deny any error, so when one could no longer be denied, the damage was huge: four examiners were themselves tried for perjury |

Even a **correct** match proves less than it seems. Prints can be lifted with tape and planted, or moulded, using techniques police invented; most documented fabrication cases involve law enforcement staff rather than rival criminals. A guilty defendant can also claim he was framed.

In the US, the Supreme Court's **Daubert** ruling (1993) tells judges to screen the science behind expert evidence. Fingerprint evidence has usually survived these hearings, but the FBI's old claim of a zero error rate is now widely ridiculed.

## Reforms since the book

- **NAS report (2009).** The US National Academy of Sciences found that apart from DNA analysis, no forensic method had been rigorously shown to link evidence to one specific source, and criticized fragmented practice, missing standards and weak governance.
- **PCAST (2016).** The US President's science advisers judged latent print comparison scientifically valid, but found that black-box studies put its false positive rate as high as about 1 in 306 in one study and 1 in 18 in another, far higher than juries expect. Examiners should report error rates and be shielded from irrelevant case information.
- **Testimony rules.** Since 2018 the US Justice Department's uniform language for fingerprint examiners bars them from claiming 100% certainty or a zero error rate.
- **Context management.** Labs increasingly use **linear sequential unmasking**: document the latent's features before seeing the suspect's print, and give verifiers no hint of the first answer.
- **Regulation.** England and Wales now have a statutory Forensic Science Regulator (law of 2021, code of practice in force since 2023). The EU's 2024 "Prüm II" regulation adds facial images to the data police forces can search across borders.

> **Key idea:** a forensic match is a human judgement on a noisy sample, open to bias and to the arithmetic of huge databases. Treating it as infallible makes the examiners careless and the eventual failure catastrophic; publish error rates, blind the checkers and let the defence test the evidence.
