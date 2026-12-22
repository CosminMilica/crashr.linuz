---
title: "Medical records"
order: 3
level: inference-control
summary: "Rich medical records stay identifiable without names: linkage on postcode and birth date, pseudonyms unlocked by one public fact, and the UK's care.data saga."
topics: ["linkage attack", "quasi-identifiers", "HIPAA", "pseudonymisation"]
takeaways:
  - "Linking episodes across a lifetime, which researchers want, makes a detailed portrait of one person."
  - "Sweeney matched postcode, birth date and sex in hospital data to the voter roll and found the governor's record."
  - "About 87% of Americans are unique on ZIP code, birth date and sex; in the UK postcode plus birth date singles out about 98%."
  - "HIPAA offers Safe Harbor (remove 18 identifier types) or Expert Determination, and side information still survives."
  - "With a stable pseudonym, one public episode unlocks a person's whole history, so control where and by whom data is used."
---

## Why medical data is hard

In the 1990s hospitals and doctors' surgeries went online, and researchers hoped to do epidemiology at their desks instead of reading paper files in hospital libraries. One prescription on its own is easy to de-identify. But researchers want to **link episodes across a lifetime** to see the long-term effects of treatments and habits, and a lifetime of linked episodes is a detailed portrait of one person.

Many countries hit the problem at once:

| Country | What they tried | What happened |
|---|---|---|
| New Zealand | encrypted names, no answer from fewer than six records | not enough; access limited to a few vetted statisticians |
| Germany | after reunification, East German cancer registries held excellent named data | de-identification plus strict usage controls, under West German privacy law |
| Switzerland | central research systems | some replaced at the regulators' insistence |
| United Kingdom | a central research database (1995–96) | doctors objected; an inquiry under Dame Fiona Caldicott found over sixty illegal information flows in the health service |

## Linkage attacks

In 1997 Latanya Sweeney showed how little names matter. A US state released "anonymous" hospital data on its employees: postcode, birth date, sex, diagnoses. She bought the voter roll for the governor's home town, which has names with the same three fields, and joined the two. Only one record matched Governor William Weld, and she sent him his own medical file.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 176" role="img" aria-label="Hospital records with ZIP code, date of birth, sex and diagnosis, and a voter roll with name, ZIP code, date of birth and sex, are joined on the shared fields. The result attaches a name to each diagnosis.">
    <defs><marker id="medical-join-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M301 38L358 72" marker-end="url(#medical-join-head)" />
    <path class="edge" d="M301 138L358 104" marker-end="url(#medical-join-head)" />
    <path class="edge" d="M550 88H598" marker-end="url(#medical-join-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="300" height="56" rx="8" /><text x="151" y="28">hospital records</text><text x="151" y="50">ZIP, DOB, sex, diagnosis</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="300" height="56" rx="8" /><text x="151" y="128">voter roll</text><text x="151" y="150">name, ZIP, DOB, sex</text></g>
    <g class="node node--muted"><rect x="360" y="60" width="190" height="56" rx="8" /><text x="455" y="78">join on</text><text x="455" y="100">ZIP, DOB, sex</text></g>
    <g class="node node--call"><rect x="600" y="60" width="158" height="56" rx="8" /><text x="679" y="78">name +</text><text x="679" y="100">diagnosis</text></g>
  </svg>
  <figcaption>A linkage attack: quasi-identifiers shared with a public list put the names back</figcaption>
</figure>

Sweeney later estimated that about 87% of Americans are unique on five-digit ZIP code, full date of birth and sex. In the UK, where a postcode covers only a handful of addresses, postcode plus date of birth singles out about 98% of residents. Free text in clinical notes is even harder to scrub: it mentions jobs, relatives, places and events.

US rules followed. The HIPAA privacy rule (2000, relaxed in 2002) still gives two routes to "de-identified" health data:

| Route | How | Catch |
|---|---|---|
| Safe Harbor | remove 18 listed identifier types: names, most of the ZIP code, all date parts except the year, phone numbers and so on | side information survives: in 2017 Sweeney's team re-identified about a quarter of the participants of a much-cited 2006 study of 50 California homes by name, using details like the type of housing |
| Expert Determination | a statistician certifies that the risk of re-identification is very small | only as good as the expert and the assumptions about what attackers know |

> **Note:** HIPAA covers health plans, clearing houses and providers. Data about your health held by an app, an employer or a data broker is mostly outside it.

## One public fact unlocks a pseudonym

England's Hospital Episode Statistics (HES) hold over a billion hospital treatments since 1998. Researchers get them with names and addresses replaced by an encrypted identifier, with a different key for each research organisation. That still fails against anyone who knows one episode:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 76" role="img" aria-label="A news report gives the date and hospital of a politician's treatment. That matches one episode in the data, which reveals his pseudonym, and the pseudonym links to every other record he has.">
    <defs><marker id="medical-pseud-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 38H229" marker-end="url(#medical-pseud-head)" />
    <path class="edge" d="M371 38H419" marker-end="url(#medical-pseud-head)" />
    <path class="edge" d="M551 38H599" marker-end="url(#medical-pseud-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="180" height="56" rx="8" /><text x="91" y="28">public news</text><text x="91" y="50">date + hospital</text></g>
    <g class="node node--proc"><rect x="231" y="10" width="140" height="56" rx="8" /><text x="301" y="28">one matching</text><text x="301" y="50">episode</text></g>
    <g class="node node--proc"><rect x="421" y="10" width="130" height="56" rx="8" /><text x="486" y="28">pseudonym</text><text x="486" y="50">7f3a91…</text></g>
    <g class="node node--call"><rect x="601" y="10" width="150" height="56" rx="8" /><text x="676" y="28">every other</text><text x="676" y="50">record</text></g>
  </svg>
  <figcaption>A stable pseudonym links everything, so finding one record finds them all</figcaption>
</figure>

A former prime minister's heart treatments were reported in the press with dates and hospital: enough to find his pseudonym and everything else he had done. For a celebrity that is news; for anyone it is intrusive. Even with only a birth year, rich linked records leak through research-style queries such as "men aged 52 with twin sons aged 19, where exactly one twin has type 1 diabetes". A size threshold would block that, but researchers legitimately want narrow queries that find disease clusters of a few dozen patients, and such queries can identify people, on purpose or by accident.

## The UK's care.data saga

| Year | Event |
|---|---|
| late 1990s–2000s | some research sets de-identified carelessly; others, including HIV data collected under a promise of anonymity, deliberately re-identified later |
| 2007 | a parliamentary committee recommends that patients may refuse research use of their records; the government refuses |
| 2013 | care.data announced: add GP records, test results and prescriptions to HES in one central research database |
| 2013–14 | HES found on sale online; copies had gone to about 1,200 organisations, including consultancies and insurers' actuaries pricing premiums; one consultancy uploaded it to Google's cloud, outside the UK, because it was "too big for Excel" |
| 2014 | a new law limits sharing to purposes that benefit health care; people who had opted out are asked to opt out again |
| 2016 | care.data is abandoned |
| 2018 | a single national data opt-out replaces the earlier schemes |
| 2021 | a new plan to collect GP data (GPDPR) is paused after more than a million people opt out |
| 2022 | the Goldacre review and NHS England's data strategy make **secure data environments** the default: researchers analyse data inside a controlled platform instead of receiving copies |

The last row is the lesson the book argues for: since de-identification of rich records is weak, control **where and by whom** the data are used (see [the anonymity gap]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %})).

> **Key idea:** a medical record is rich enough to identify its owner without a name. Quasi-identifiers link it to public lists, and a stable pseudonym turns one known episode into the whole history.
