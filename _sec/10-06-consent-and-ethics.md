---
title: "Consent & ethics"
order: 6
level: boundaries
summary: "Where health confidentiality is heading: FHIR apps, the UK's data platforms and research environments, the EU health data space, and the ethics that research on people's data must respect."
topics: ["FHIR", "trusted research environment", "opt-out", "research ethics"]
takeaways:
  - "Once health data reaches an app via FHIR, HIPAA no longer covers it, and sharing is all or nothing."
  - "Bring the query to the data: a trusted research environment lets only statistics out, as OpenSAFELY did for Covid."
  - "Campaigners want one stable opt-out, safe-by-default data handling, and transparency about who accessed your record."
  - "Research ethics grew from Nuremberg and Tuskegee: voluntary informed consent and independent ethics committees."
  - "Four principles: respect for persons, human rights, participation and accountability; beware ethics washing."
---

## What changes, what doesn't

Technology has moved fast; the health-privacy ecosystem hardly at all. Two trends are hard to resist: **cloud records**, which spare each provider its own servers and backups, and ever more **outsourcing** of imaging, lab tests and specialist care. Each adds parties that patients, and often doctors, can't see.

## Apps and FHIR

**FHIR** (Fast Healthcare Interoperability Resources) is the HL7 standard for how two health systems exchange data once they are allowed to; it has been mature since its 2019 release (R4) and is used across the NHS and the US. Security is outside the standard: apps typically use OAuth 2.0 for authorisation.

In the US, rules under the 21st Century Cures Act (2020) require providers to let patients send their records to third-party apps through FHIR APIs. Once the data reaches an app, **HIPAA no longer covers it**; the app is regulated only by consumer-protection law (the FTC's Health Breach Notification Rule, extended to health apps in 2024, and cases such as GoodRx and BetterHelp, penalised in 2023 for sharing health data with advertisers). And sharing is all or nothing: there is no finer grain than your whole lifetime record, the same single-context problem as in NPfIT.

## The UK since care.data

| When | What | Boundary question |
|---|---|---|
| 2018 | **national data opt-out**: one switch to keep your confidential data out of research and planning (alongside the older opt-out held at your GP) | close to the single, stable opt-out campaigners asked for |
| 2021 | **GP Data for Planning and Research**: a new plan to copy all GP records centrally, announced with a few weeks' notice | over a million people opted out within weeks; the plan was paused indefinitely |
| 2022 | the Goldacre review and the "Data saves lives" strategy | access for research to move to **secure data environments** (trusted research environments) by default |
| 2023 | NHS Digital merged into NHS England; contract for the **Federated Data Platform** awarded to a consortium led by Palantir (about £330m) | each trust runs its own instance for planning and operations; criticised by privacy campaigners and some doctors over trust in the supplier and the scope of opt-outs |

## Bring the query to the data

The research model that works is old: before computers, an epidemiologist sat in the hospital library going through paper records and left with **statistics**, not personal data. A **trusted research environment** (TRE) does that electronically.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="Copy-out model: GP records are exported as a pseudonymised extract, which is resold and copied to many places. Trusted research environment model: GP records stay in a secure environment; the researcher sends code in and gets only statistics out.">
    <defs><marker id="consent-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="90" rx="10" />
    <rect class="band" x="0" y="114" width="760" height="90" rx="10" />
    <text class="band-label" x="16" y="51">Copy out</text>
    <text class="band-label" x="16" y="159">TRE</text>
    <path class="edge" d="M270 51H338" marker-end="url(#consent-head)" />
    <path class="edge" d="M490 51H558" marker-end="url(#consent-head)" />
    <path class="edge" d="M270 159H328" marker-end="url(#consent-head)" />
    <path class="edge" d="M598 150H522" marker-end="url(#consent-head)" />
    <path class="edge" d="M522 170H598" marker-end="url(#consent-head)" />
    <text class="edge-label" x="304" y="41">export</text>
    <text class="edge-label" x="524" y="41">resold</text>
    <text class="edge-label" x="299" y="149">stays</text>
    <text class="edge-label" x="560" y="141">code in</text>
    <text class="edge-label" x="560" y="190">stats out</text>
    <g class="node node--proc"><rect x="120" y="31" width="150" height="40" rx="8" /><text x="195" y="51">GP records</text></g>
    <g class="node node--call"><rect x="340" y="31" width="150" height="40" rx="8" /><text x="415" y="51">extract</text></g>
    <g class="node node--call"><rect x="560" y="31" width="190" height="40" rx="8" /><text x="655" y="51">copies elsewhere</text></g>
    <g class="node node--proc"><rect x="120" y="139" width="150" height="40" rx="8" /><text x="195" y="159">GP records</text></g>
    <g class="node node--ok"><rect x="330" y="139" width="190" height="40" rx="8" /><text x="425" y="159">secure env.</text></g>
    <g class="node node--muted"><rect x="600" y="139" width="150" height="40" rx="8" /><text x="675" y="159">researcher</text></g>
  </svg>
  <figcaption>Fewer copies, enforceable opt-outs and an audit trail of every query</figcaption>
</figure>

The book's example is **OpenSAFELY** (2020): researchers ran approved code inside the live GP records hosted by TPP and, within weeks, analysed Covid deaths among over 17 million patients by deprivation, ethnicity, smoking, weight and other illnesses. They were first to show that higher mortality among Black and Asian patients was not explained by deprivation alone. It was later extended to EMIS, the other large GP system.

Consent also works when you actually ask: hospitals that seek consent for research get it 70 to 80% of the time, and **UK Biobank** recruited 500,000 volunteers in 2006–10 who agreed to lifelong follow-up and gave blood for DNA sequencing. Trust depends on who gets the data: in a survey the book cites, about 80% trust doctors, about 40% researchers, 20% drug companies and only 10% tech firms.

## What campaigners ask for

The UK group medConfidential's three demands:

1. **Real consent**: one opt-out from secondary uses that stays put, not a mechanism changed every year or two so everyone must opt out again.
2. **Safe by default**: defending data is not the patient's job; no quiet opt-ins to uses that are hidden or misdescribed, and honesty when security fails.
3. **Transparency**: your GP can see who accessed your record; you should too. If tens of millions *can* check, even a few hundred thousand who *do* will deter most abuse.

## The EU: European Health Data Space

The **European Health Data Space** regulation (adopted 2025, applying in stages from 2027) sets an EU-wide frame:

- **primary use**: patients get electronic access to their own records and can share them with providers across borders;
- **secondary use**: researchers and others apply to national **health data access bodies** and work only inside **secure processing environments**, getting anonymised results;
- patients get a right to **opt out** of secondary use, with limited national exceptions.

## Ethics

Research ethics was born from medical abuses:

| Case | What happened | What it led to |
|---|---|---|
| Nazi doctors (1939–45) | lethal experiments on prisoners without consent | the **Nuremberg Code** (1947): voluntary, informed consent; freedom to withdraw at any time |
| Tuskegee study (1932–72) | US doctors watched untreated syphilis in Black men, withholding penicillin even after it became standard | the 1975 revision of the **Declaration of Helsinki** required independent ethics committees |
| Alder Hey (UK, revealed around 1999) | pathologists kept organs of dead children without consent | lasting damage to public trust and to UK pathology research |

The Declaration of Helsinki (1964), kept by the World Medical Association and binding on physicians, has been revised many times, most recently in 2013 and 2024. Since the 1990s the hard questions are about **data**: may whole populations be studied without a right to opt out? What follows from cheap genome sequencing, when your DNA also describes your relatives?

A Nuffield Council on Bioethics working group (2014–15), which included Ross Anderson, concluded that following the law and this year's guidelines is not enough. Expectations for any data initiative should rest on four principles:

| Principle | In practice |
|---|---|
| **respect for persons** | treat people as ends, not their data as raw material; respect their interest in controlling confidential information |
| **human rights** | obey the law, including the hard parts limiting state intrusion into privacy |
| **participation** | decide the rules with the people affected; if you can't ask everyone, ask a fair sample, not friends on your ethics committee |
| **accountability** | answer to courts, politics and the public; tell people afterwards what was done, including breaches |

> **Note:** watch for **ethics washing**: firms that abuse data routinely set up ethics boards to excuse what they do. The Inference control section returns to it.

The book uses the same principles for its own cybercrime research, which uses data of doubtful origin about people who never consented, and suggests them as a starting point for AI ethics, since many AI controversies so far have involved health data.

> **Key idea:** take the query to the data and let only statistics out, give people one stable opt-out, and let them see who looked. Treat people as ends, involve them, obey the law and report what you did, including failures.
