---
title: "Health IT failures"
order: 5
level: boundaries
summary: "From a working pilot to England's NPfIT: roles plus relationships, single records that leak, emergency databases, fragile central systems and the sale of hospital data."
topics: ["RBAC", "NPfIT", "secondary use", "re-identification"]
takeaways:
  - "Roles at hospital scale worked: nurses see their ward, juniors their department, and break-the-glass access is logged and flagged."
  - "RBAC plus a legitimate relationship fails when one context per patient lets a whole reception wing see everything."
  - "Centralised health systems fail rarer but bigger, as with WannaCry, Synnovis and Change Healthcare."
  - "\"Anonymised\" secondary-use data with postcode and birth date is easy to re-identify; care.data was scrapped in 2016."
  - "Opt-outs, small trusted cores and honest anonymisation matter more than the technology."
---

## What worked: roles at hospital scale

A pilot of the BMA policy in a GP practice went well. A hospital system in Hastings, designed independently, reached similar results with **roles and capabilities** instead of per-record ACLs. Its rules looked like this:

| Who | May see |
|---|---|
| ward nurse | patients who were on her ward in the last 90 days |
| junior doctor | patients treated in her department |
| senior doctor | any patient; but opening the record of someone never treated in her department **notifies** the senior doctor responsible for that patient |

The last rule is an early form of **break-the-glass** access: allowed, but logged and flagged to someone who will ask why. The book sums it up: the BMA model was a lossless compression of what doctors *said* they did; [role-based access control]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}) was a slightly lossy version of what hospitals *actually* do, and worked well.

The weak spot in both was principle 9, a small **trusted computing base**:

- GPs had to trust all the application code from their supplier; there was no small trusted core.
- The hospital system relied on the **patient administration system** (PAS) to say which patients and nurses were on which ward. The PAS was flaky and often down, which is unacceptable for a safety-critical system. The next version gave staff smartcards holding their ward and department credentials.

## The policy response

The government's inquiry under Dame Fiona Caldicott found about 60 established flows of NHS data that were unlawful, and recommended a responsible privacy officer, the **Caldicott Guardian**, in every NHS organisation. A start, but a **moral hazard**: the guardian, often a senior nurse, took the blame for failures while ministers set the policy (the "Bob guards, Alice pays" problem from the Economics section). The next government then chose a legal fix over a technical one: a data-protection law that let a data holder call data anonymous if *it* couldn't re-identify people, even if others could. Why that fails is the subject of the Inference control section.

## NPfIT: RBAC plus relationship

In 2002 the government launched the **National Programme for IT** (NPfIT) to give every patient in England one electronic care record. Planned at about £6bn, it cost about £10bn; only broadband and digital X-ray imaging delivered value, and it was wound up from 2011, holding health IT back for a decade. It is often called the most expensive civilian IT failure in the world.

Its security model had three parts:

1. roles, as at Hastings;
2. a **legitimate relationship** between staff member and patient, a generalisation of "her department";
3. **sealed envelopes**: patients could hide parts of their record from all but one care team. Never built, because it clashed with the ministers' doctrine of one record per patient.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="The receptionist role plus a legitimate relationship, from working in Dr Jones's wing, give access to the single record each patient has. Reception needs the appointments in it, but the same access exposes the psychiatric notes.">
    <defs><marker id="hitf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 30L268 66" marker-end="url(#hitf-head)" />
    <path class="edge" d="M231 130L268 102" marker-end="url(#hitf-head)" />
    <path class="edge" d="M470 74L578 32" marker-end="url(#hitf-head)" />
    <path class="edge" d="M470 94L578 138" marker-end="url(#hitf-head)" />
    <text class="edge-label" x="503" y="38">needs</text>
    <text class="edge-label" x="507" y="134">leaks</text>
    <g class="node node--proc"><rect x="1" y="10" width="210" height="40" rx="8" /><text x="106" y="30">role: reception</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="230" height="40" rx="8" /><text x="116" y="130">legitimate relation</text></g>
    <g class="node node--call"><rect x="270" y="60" width="200" height="48" rx="8" /><text x="370" y="84">one record/patient</text></g>
    <g class="node node--ok"><rect x="580" y="10" width="178" height="40" rx="8" /><text x="669" y="30">appointments</text></g>
    <g class="node node--call"><rect x="580" y="120" width="178" height="40" rx="8" /><text x="669" y="140">psychiatric notes</text></g>
  </svg>
  <figcaption>With one security context per patient, access for one task is access to everything</figcaption>
</figure>

On paper, a psychiatric outpatient's notes lived in the psychiatrist's cabinet; reception only knew that Mrs Smith saw Dr Jones monthly. Under NPfIT, receptionists needed the record to manage appointments, and everyone at reception in Dr Jones's wing had a legitimate relationship. So they all saw everything. Fewer than 10% of English hospitals installed these systems, but "RBAC + relationship" spread. The book warned the same gap (one context per patient) would return with US health apps.

## Emergency records

The politicians' story was "you fall ill in Aberdeen and the hospital needs your London records". The book calls this bogus: paramedics and emergency doctors treat what they see, and won't trust a computer for an unconscious patient's blood group.

| System | What happened |
|---|---|
| Scotland's emergency care record | prescriptions and allergies of millions, open to tens of thousands of staff; a doctor was charged with browsing the records of the Prime Minister, Scotland's First Minister and celebrities (the case was dropped). "Opting out" only hid your data from the ambulance crew; it was still collected centrally |
| England's **Summary Care Record** | "consent to view": collect everything, let staff look if they *say* the patient agreed. Widely accessible, little used; during Covid it was enriched with much more GP data, opt-out by default |
| Netherlands insurance database | reachable by doctors and pharmacists, but also by alternative healers and taxi firms |

## Resilience

Centralising makes failures **rarer but bigger**:

- **2005**, Buncefield oil depot explosion: a nearby hospital lost X-rays, because both its primary and backup links to the cloud imaging service ran past the site.
- **2017**, WannaCry: a hospital shut its own network to stop the worm, then found it had no X-rays and no lab results and had to close its emergency department.
- **2024**, ransomware at **Synnovis**, a pathology provider, crippled blood testing at several London hospital trusts for weeks; thousands of operations and appointments were postponed. The same year the **Change Healthcare** attack stalled US insurance claims and pharmacy payments nationwide for weeks.

## Secondary uses

Payment databases rarely allow a real opt-out. England's **Hospital Episode Statistics** (HES) holds every state-funded hospital episode since 1998, about a billion records. "Anonymised" meant name removed but postcode and birth date kept, which is easy to re-identify.

In 2013 the government announced **care.data**, adding uploads from every GP system with eight weeks' notice. Patients who tried to opt out were ignored. In 2014 it emerged that HES had already been sold, on a cost-recovery basis, to over 1,000 drug companies, universities and others, sometimes as DVDs; one consultancy loaded it into Google's cloud abroad because it was too big for Excel. The campaign group medConfidential formed; the scandal went mainstream. **care.data was scrapped in 2016**, after a review by the National Data Guardian.

Scandals kept coming, roughly one a year:

| Year | Case | Pattern |
|---|---|---|
| 2015 | a London hospital gave Google DeepMind 1.6 million patients' records to build a kidney-injury app | all records taken for a narrow purpose, no consent; ruled unlawful by the regulator in 2017 |
| 2015 | online pharmacy Pharmacy2U sold patients' details to marketers, including lottery scammers targeting elderly men | fined £130,000 |
| 2017 | GP software supplier TPP switched on "enhanced data sharing" | records visible at every other TPP customer: practices, care homes, prisons, immigration centres; GPs didn't know |
| 2018 | Public Health England gave data on lung cancer patients to a tobacco company | "medical purposes only" was not enforced |
| 2019 | Google processed about 50 million US patients' records for the hospital chain Ascension | staff at both firms had full access to identifiable data; federal inquiry |

Central systems do have real benefits: after Hurricane Katrina, displaced US veterans could walk into any Veterans Affairs hospital and find their notes. But regulators struggle against lobbying from researchers, marketers and police; the book notes that the GDPR's research exemption, pushed by the drug industry, does not exclude market research.

> **Key idea:** roles plus relationships work at hospital scale, but a single security context per patient means access for one task exposes everything. Central health systems fail big, leak through "anonymised" secondary uses, and keep being sold off, so opt-outs, small trusted cores and honest anonymisation matter more than the technology.
