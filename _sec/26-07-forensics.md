---
title: "Digital evidence"
order: 7
level: surveillance
summary: "How police recover data from phones and the cloud, the chain of custody, the rules that decide whether computer evidence is admitted, and what goes wrong: Operation Ore, one-sided evidence, untrained users and tools with bugs."
topics: ["forensics", "chain of custody", "admissibility", "cloud evidence"]
takeaways:
  - "Digital evidence needs lawful collection and a chain of custody: an evidential copy, a recorded hash, and work only on copies."
  - "Phone kiosks and cloud extraction flood police with evidence faster than rules and training keep up."
  - "Extraction tools parse attacker-controlled data, so they can have bugs and corrupt the examiner's report."
  - "Evidence you cannot examine is hard to test: Munden, Horizon and the EncroChat challenges all turn on the defence's access."
  - "Operation Ore shows what skipping expertise does: thousands of raids on cardholders who were mostly fraud victims."
---

Police and courts need to turn data on seized devices and in online accounts into **evidence**. This is hard for three reasons: there is far more data, much of it sits in cloud services that need slow legal process, and many officers have little training. The book also notes the result: cybercrime, bullying and online extremism are rarely prosecuted, because forensics is expensive and forces choose their cases.

## The forensic pipeline

<figure class="flow" style="--w: 752px">
  <svg viewBox="0 0 752 200" role="img" aria-label="Four stages of digital forensics: lawful seizure, evidential copy, analysis, and court. Under each stage is a typical failure: no valid warrant, a copy that was altered or never hashed, a tool or untrained user making errors, and a defence that is denied access to the system that produced the evidence. Arrows from each failure point up to its stage.">
    <defs><marker id="forn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M157 26H197" marker-end="url(#forn-head)" />
    <path class="edge" d="M355 26H395" marker-end="url(#forn-head)" />
    <path class="edge" d="M553 26H593" marker-end="url(#forn-head)" />
    <path class="edge" d="M79 130V50" stroke-dasharray="6 5" marker-end="url(#forn-head)" />
    <path class="edge" d="M277 130V50" stroke-dasharray="6 5" marker-end="url(#forn-head)" />
    <path class="edge" d="M475 130V50" stroke-dasharray="6 5" marker-end="url(#forn-head)" />
    <path class="edge" d="M673 130V50" stroke-dasharray="6 5" marker-end="url(#forn-head)" />
    <text class="edge-label" x="376" y="100">what can go wrong</text>
    <g class="node node--proc"><rect x="1" y="4" width="156" height="44" rx="8" /><text x="79" y="26">lawful seizure</text></g>
    <g class="node node--proc"><rect x="199" y="4" width="156" height="44" rx="8" /><text x="277" y="26">evidential copy</text></g>
    <g class="node node--proc"><rect x="397" y="4" width="156" height="44" rx="8" /><text x="475" y="26">analysis</text></g>
    <g class="node node--ok"><rect x="595" y="4" width="156" height="44" rx="8" /><text x="673" y="26">court</text></g>
    <g class="node node--call"><rect x="1" y="132" width="156" height="44" rx="8" /><text x="79" y="154">no warrant</text></g>
    <g class="node node--call"><rect x="199" y="132" width="156" height="44" rx="8" /><text x="277" y="154">no hash, no log</text></g>
    <g class="node node--call"><rect x="397" y="132" width="156" height="44" rx="8" /><text x="475" y="154">tool or user bug</text></g>
    <g class="node node--call"><rect x="595" y="132" width="156" height="44" rx="8" /><text x="673" y="154">defence shut out</text></g>
  </svg>
  <figcaption>Each stage has a rule that makes the evidence usable, and a typical way it fails</figcaption>
</figure>

Two requirements frame all of it:

- **Lawful collection**: a search warrant or equivalent power, and care with privileged material such as lawyer-client mail or a suspect's employer's trade secrets.
- **Chain of custody**: the officer must satisfy a court that nothing was altered. In practice: make an **evidential copy** with a trustworthy tool, record a **hash** of it (see [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %})), work only on copies, and document every step. Forensics also finds tampering: for example, noise patterns in a camera's sensor can identify which camera took a photo, and which parts were edited.

## Phones, clouds and borders

| Stage | What changed | Consequence |
|---|---|---|
| **Seizing PCs** | police once switched machines off to copy the disk; memory-resident malware and disk encryption beat this, so officers sometimes grab a machine while it is running (as in the arrest of the Silk Road founder in 2013) | live capture, with its own risks |
| **Phones** (2016 onwards) | a few firms sell **extraction kiosks** that let ordinary officers pull the contents of a phone cheaply | a flood of evidence, little training, thin legal rules |
| **Cloud forensics** (since about 2017) | a kiosk takes the access tokens stored on the phone and downloads the suspect's mail, photos and social accounts | some forces treat this as "data at rest" and keep everything; others (Police Scotland, per the book) need a warrant |
| **Data abroad** | data sits with a foreign firm; the formal route is a mutual legal assistance treaty, with forms and weeks of delay | after the 2013 Woolwich killing, the data arrived instantly while the suspects were at large, but took weeks once they were in custody |

*Updates since the book:*

- **Cross-border access has new rules.** The US **CLOUD Act** (2018) lets US authorities compel data held abroad by US firms and enables direct agreements; the US-UK agreement under it took effect in 2022. The EU's **e-Evidence Regulation** (adopted 2023) creates orders sent directly to service providers in other member states and applies from August 2026.
- **Encrypted-phone operations.** In 2020 French and Dutch police compromised the EncroChat network of encrypted phones, and later similar services such as Sky ECC. Thousands of arrests followed across Europe. Defendants challenged the evidence, because the method was classed as a French defence secret and the courts had to decide whether it was "interception" or stored data. Courts in several countries admitted it; the EU Court of Justice ruled in 2024 that states may use it if the defence can effectively comment on it. It shows the book's point: evidence you cannot examine is hard to test.
- **Tools face hostile input.** Extraction tools parse data written by the device's owner, so they can have bugs. In 2021 the developer of Signal published flaws in a widely used extraction product, showing that a seized phone could be set up to corrupt the examiner's report. Phones with hardware-backed encryption also mean that extraction works only on some models and software versions, until vendors patch the hole.

> **Note:** a forensic tool is a parser for attacker-controlled data, and an evidence database is only as good as its worst tool. A defence expert should be able to test both.

## Admissibility

Old law worried that computer output was **hearsay**. The common-law answer was to admit it as a business record, if the source and method do not suggest a lack of trustworthiness (US Federal Rules of Evidence 803(6); the UK is similar, as Stephen Mason's survey of common-law countries shows). Courts also treat an email as writing, and a signature as an expression of intent.

For signatures the law took two paths:

- **US:** the ESIGN Act (2000) gives force to any sound, symbol or process by which a person assents, so a keypad press or a click-wrap "continue" can bind a consumer.
- **EU:** the first directive tried to give special force to smartcard-style "advanced" signatures, but made the owner liable for anything the card appeared to sign, with no trusted display; nobody wanted that. The eIDAS Regulation (2014) tiers signatures as simple, advanced and qualified, and requires a qualified signature to be accepted where handwriting was required. **eIDAS 2** (2024) adds a digital identity wallet that member states must offer by about the end of 2026. The book notes that in 2019 the Commission's reference implementation had bugs that would let anyone impersonate anyone.

*Update since the book:* the Horizon scandal ([Frauds and failures]({{ site.baseurl }}{% link _sec/12-03-frauds-and-failures.md %})) pushed the UK to review the legal **presumption that a computer is working properly**. The Ministry of Justice asked for evidence on whether to change it in 2025. The presumption helped the Post Office, because defendants had to prove a fault in a system they could not inspect.

## What goes wrong

- **Trusting one party's system.** Munden's case is the pattern: a lender that would not open its system to the defence expert lost its case ([Phantom withdrawals]({{ site.baseurl }}{% link _sec/12-06-phantom-withdrawals.md %})). The same has happened with curfew tags ([Curfew tags]({{ site.baseurl }}{% link _sec/14-06-curfew-tags.md %})). Horizon is the same lesson at scale. Even there, the claimants won only because a litigation funder paid for years of challenge.
- **Operation Ore.** After a raid on a US site that sold child abuse images, investigators found hundreds of thousands of card numbers, about 8,000 from the UK. Some 3,000 UK homes were raided in the early 2000s before it was clear that many cardholders were fraud victims whose cards had been misused. The causes were: untrained staff, a fixation on convictions, no card-fraud expertise, no capacity to process the machines quickly, and political pressure from the top. The book reports that over thirty suspects killed themselves, and that at least one, a senior officer, was apparently innocent; the organisers abroad were barely pursued. The US treated the same data as *intelligence* rather than proof and quietly investigated the most concerning people, with over a hundred real convictions.
- **Money.** A county drugs squad often cannot afford basic forensics, so police use what is cheap, such as copies of messages on a cooperating witness's phone, and then kiosks, before the legal rules for them were ready.
- **Courts and maths.** Few judges are comfortable with probability, and the book notes that the UK Court of Appeal has refused to accept Bayesian analysis of evidence (see [Prints in court]({{ site.baseurl }}{% link _sec/17-04-prints-in-court.md %}) for what that cost in fingerprint cases). A defendant against faulty or misrepresented computer evidence may have no practical way to prove innocence.
- **Systems built not to keep evidence.** Companies discard email after a fixed period, and since the mid-2010s many services use end-to-end encryption so they hold nothing to hand over. For the policy fight over that see the earlier half of this section.
- **Presumption of reliability.** Treat computer output as a witness: ask who built it, what it logs, and who can cross-examine it.

> **Key idea:** digital evidence needs lawful collection, a verifiable copy, trained examiners, and a defence that can inspect the system that produced it. Most failures, from Munden to Operation Ore and Horizon, come from skipping one of those because of cost, haste or trust in the machine.
