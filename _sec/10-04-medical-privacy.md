---
title: "Medical privacy"
order: 4
level: boundaries
summary: "Health records as the hardest lateral-security case: the legal frame, a threat model where privacy loss is a safety hazard, and the BMA policy of nine principles."
topics: ["health records", "HIPAA", "GDPR", "BMA policy"]
takeaways:
  - "Privacy is part of safety: fear of exposure keeps patients away from care, and unsafe systems kill."
  - "The chance of abuse grows with a resource's value and the number of people who can reach it, and aggregation raises both."
  - "A lifetime record and a multilevel scheme both failed; sensitivity is the patient's call, not the government's."
  - "BMA rule: a record is the largest set of facts the same people may see, each with its own ACL and a responsible clinician."
  - "Information-flow rule 7: data from record A may go into record B only if B's ACL is contained in A's."
---

## Why medicine

Clinical systems are the richest case of access control serving privacy. Healthcare costs far more than defence in every developed country, it is now heavily computerised, and it forces trade-offs between **safety** and **privacy** at every step.

## The legal frame

| Where | Law | What it does |
|---|---|---|
| USA | **HIPAA** (1996) and its Privacy Rule (2000, relaxed in 2002) and Security Rule | "covered entities" (providers, insurers) must protect **protected health information**; disclosure for treatment and payment is allowed, other uses need consent; patients may get copies of their records |
| USA | HITECH Act (2009), Omnibus Rule (2013) | money for electronic records, breach notification, higher penalties; rules extended to **business associates** (contractors) |
| EU | **GDPR** (2018) | health and genetic data are **special category** data: processing needs an explicit legal basis; fines up to 4% of global turnover |
| UK | **UK GDPR** and the **Data Protection Act 2018**, plus the common-law duty of confidence | the GDPR model kept after Brexit; amended by the Data (Use and Access) Act 2025 |
| Europe | **I v Finland** (European Court of Human Rights, 2008) | a nurse's HIV status spread among colleagues; the hospital could neither stop nor trace the access. Staff not involved in a patient's care must be **unable** to open the record, not just forbidden to |

The book's verdict on HIPAA: it gives much less privacy than European law, lets data holders aggregate and broker health data quietly, and is often used as an excuse to be unhelpful, yet it is still the main driver of security spending in US healthcare. Europe gives patients a right to restrict their data to the clinicians treating them; enforcing it is another matter.

## The threat model

Safety comes first; privacy is part of safety.

- **Unsafe systems kill.** Usability failures in medical devices and software are estimated to cause roughly as many deaths as traffic accidents. Security bugs trigger device recalls (infusion pumps, for example), and the public tolerates hostile harm much less than accidents.
- **Poor privacy keeps people away from care.** Before the HIPAA rules, the US health department estimated that privacy worries made about 586,000 Americans delay cancer treatment and over 2 million delay mental-health treatment. Many soldiers back from Iraq and Afghanistan avoided PTSD treatment for want of confidentiality; anonymous HIV testing more than doubled testing among gay men.

| Privacy threat | Example | Harm |
|---|---|---|
| **targeted** | a doctor looks up a date's record; a journalist chases a celebrity's | direct harm to one person |
| **bulk** | a government or hospital sells millions of "anonymised" records to drug companies | breaks autonomy and trust in the whole system |
| **accidental** | a laptop left on a train; a misconfigured cloud server | most reported breaches; can invite opportunists |
| **criminal** (grown since 2020) | ransomware gangs steal data and stop hospitals; the 2024 attack on **Change Healthcare**, a US claims processor, exposed data on about 190 million people, the largest US health breach so far | privacy loss and safety loss together |

Health providers must report breaches, so their breaches are reported several times more often than those at private firms.

### The scaling problem

The chance that a resource is abused grows with **its value** and **the number of people who can reach it**. Aggregating records raises both at once. A practice receptionist once saw maybe 5,000 patients' records; now thousands of practices sit on shared platforms, and a large hospital holds over a million records. Insurers and research bodies hold some of the largest collections. Abuse only stays small if there are **lateral** flow controls.

## The BMA policy

In 1995 the UK government wanted to centralise all medical records, and refused even to discuss encrypting them on networks. The British Medical Association (BMA) asked Ross Anderson to write a security policy. Two first attempts failed:

| Attempt | Why it failed |
|---|---|
| one **lifetime record** per patient, "from conception to autopsy" | access changes over a life: your birth record is part of your mother's, records from the army or prison may belong to the state, a sexual-health clinic must stay private. Encoding existing ethics took over 60 rules |
| **multilevel**: sexually transmitted diseases Secret, normal records Confidential, prescriptions Restricted | is a prescription for HIV drugs Restricted (a prescription) or Secret (it reveals HIV)? And some people are open about HIV while others are very sensitive about minor conditions. **Sensitivity is the patient's call**, not the government's |

The fix was to let law and practice set the granularity: **a record is the largest set of facts that the same people may see**. Patient + GP is one record; patient + GP + practice staff another; mother + baby + GP another. Most patients have several records. The policy then had two goals: enforce **consent**, and stop **too many people seeing too many records**.

| # | Principle | In short |
|---|---|---|
| 1 | access control | every identifiable record has an ACL of who may read and append |
| 2 | record opening | a clinician may open a record with herself and the patient on the ACL (plus the referring clinician after a referral) |
| 3 | control | one clinician on the ACL is responsible; only she may change it, and only to add health professionals |
| 4 | consent and notification | the patient is told who is on the ACL, of every addition and every change of responsibility, and must consent, except in emergencies or by law |
| 5 | persistence | nobody may delete clinical information before its retention period ends |
| 6 | attribution | every access is logged on the record with name, date and time; deletions are logged too |
| 7 | information flow | data from record A may go into record B only if B's ACL is contained in A's |
| 8 | aggregation control | stop people collecting data on many patients; warn a patient before anyone with such access is added to their ACL |
| 9 | trusted computing base | a subsystem enforces all this, evaluated by independent experts |

Principle 7 is the heart of it:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="Copying from record A, readable by the patient, Dr Jones and a nurse, into record B, readable by the patient and Dr Jones, is allowed because B's readers are a subset of A's. Copying from B into A is blocked because the nurse would gain access.">
    <defs><marker id="medpriv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M261 38H497" marker-end="url(#medpriv-head)" />
    <path class="edge" d="M261 138H497" marker-end="url(#medpriv-head)" />
    <text class="edge-label" x="380" y="28">may copy</text>
    <text class="edge-label" x="380" y="58">B's readers ⊆ A's</text>
    <text class="edge-label" x="380" y="128">blocked</text>
    <text class="edge-label" x="380" y="158">nurse would see it</text>
    <g class="node node--proc"><rect x="1" y="10" width="260" height="56" rx="8" /><text x="131" y="28">record A</text><text x="131" y="50">patient, Dr Jones, nurse</text></g>
    <g class="node node--ok"><rect x="499" y="10" width="260" height="56" rx="8" /><text x="629" y="28">record B</text><text x="629" y="50">patient, Dr Jones</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="260" height="56" rx="8" /><text x="131" y="128">record B</text><text x="131" y="150">patient, Dr Jones</text></g>
    <g class="node node--call"><rect x="499" y="110" width="260" height="56" rx="8" /><text x="629" y="128">record A</text><text x="629" y="150">patient, Dr Jones, nurse</text></g>
  </svg>
  <figcaption>Information may only flow to a record with the same or fewer readers</figcaption>
</figure>

Technically the policy is **strictly more expressive than Bell-LaPadula**: it has an information-flow rule (7) but also state (who is responsible, who was notified). It takes compartmentation to the limit: there are more compartments than patients. It only codified existing good practice, on about a page that doctors, engineers and administrators could all read. Swedish, German and Canadian medical bodies wrote similar policies, and the European doctors' association UEMO adopted the BMA model in 1996.

> **Key idea:** in health IT, privacy is a safety issue, insiders and now ransomware gangs are the threat, and aggregation multiplies both. The BMA policy answers with one ACL per record, a responsible clinician, patient consent and notification, audit, and a flow rule: data may only move to records with fewer readers.
