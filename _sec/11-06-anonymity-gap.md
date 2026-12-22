---
title: "The anonymity gap"
order: 6
level: inference-control
summary: "The gap between what anonymisation can do and what people want from it: privacy and anonymity sets, tactical anonymity, machine learning leaks, the law, alternatives and abuses."
topics: ["anonymity set", "tactical anonymity", "membership inference", "GDPR"]
takeaways:
  - "Distinguish the privacy set (who must not learn a fact) from the anonymity set (who you could be confused with)."
  - "Pseudonymised data stays personal data under GDPR; anonymous data must resist all reasonably likely means of identification."
  - "Trained models can leak through membership inference and training-data extraction, so a model is not automatically anonymous."
  - "When de-identification is weak, rely on access control, trusted research environments, consent and honest governance."
  - "Self-regulated anonymisation suffers adverse selection: the least careful provider promises most and wins."
---

## Wishful thinking meets the evidence

For decades researchers, marketers and governments have wanted lightly de-identified data to count as non-personal, and privacy advocates have fought them. The book argues that regulators usually side with the data users except right after a scandal, and that big data interests are good at capturing regulators.

| Year | Milestone |
|---|---|
| 2009 | Paul Ohm, a US law professor, publishes "Broken Promises of Privacy": computer scientists had known for thirty years that anonymisation fails, and law and policy had ignored them; the "personal or not" split is false |
| 2012 | the Royal Society says anonymisation cannot guarantee privacy against someone actively looking for identities |
| 2012 | the UK privacy regulator (ICO) publishes an anonymisation code after heavy lobbying: firms may describe their methods in general terms, and objectors must prove the risk |

## Privacy set and anonymity set

Two different questions protect you against two different threats:

| Concept | Meaning | Size |
|---|---|---|
| **privacy set** | the people you don't want to learn a fact about you | family, friends, colleagues: perhaps 100 to 200 people; for a celebrity, everyone |
| **anonymity set** | the people you could be confused with | shrinks with every attribute an attacker learns, like a detective's list of suspects |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 176" role="img" aria-label="If the threat is embarrassment, ask whether anyone in your privacy set can see the data; that is tactical anonymity, managed by access and context. If the threat is fraud, stalking or a state, ask whether your anonymity set is large enough; that needs strategic anonymity such as differential privacy.">
    <defs><marker id="gap-sets-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 38H238" marker-end="url(#gap-sets-head)" />
    <path class="edge" d="M520 38H578" marker-end="url(#gap-sets-head)" />
    <path class="edge" d="M181 138H238" marker-end="url(#gap-sets-head)" />
    <path class="edge" d="M520 138H578" marker-end="url(#gap-sets-head)" />
    <g class="node node--call"><rect x="1" y="10" width="180" height="56" rx="8" /><text x="91" y="28">threat:</text><text x="91" y="50">embarrassment</text></g>
    <g class="node node--proc"><rect x="240" y="10" width="280" height="56" rx="8" /><text x="380" y="28">privacy set:</text><text x="380" y="50">can people I know see it?</text></g>
    <g class="node node--muted"><rect x="580" y="10" width="178" height="56" rx="8" /><text x="669" y="28">tactical</text><text x="669" y="50">access, context</text></g>
    <g class="node node--call"><rect x="1" y="110" width="180" height="56" rx="8" /><text x="91" y="128">threat: fraud,</text><text x="91" y="150">stalking, state</text></g>
    <g class="node node--proc"><rect x="240" y="110" width="280" height="56" rx="8" /><text x="380" y="128">anonymity set:</text><text x="380" y="150">how many look like me?</text></g>
    <g class="node node--ok"><rect x="580" y="110" width="178" height="56" rx="8" /><text x="669" y="128">strategic</text><text x="669" y="150">e.g. DP</text></g>
  </svg>
  <figcaption>Pick the question from the threat model, not from what is convenient</figcaption>
</figure>

[Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}) shows why the second matters: anyone who can tie your identity to some context (your bank, your recent order, your boss's name) can impersonate you or impersonate a service to you, and they need not be anyone you know.

## Tactical anonymity

In 2016 the UK Anonymisation Network (UKAN), backed by the ICO, published a decision-making framework for firms. Its approach:

- confidentiality is about **risk**, not duty; model plausible intruders in their social and institutional context;
- anonymisation is a **process**; avoid "success words" like "anonymised"; "de-identified" means "can't be re-identified from the data directly";
- measures should be proportionate, and may expire as other datasets appear;
- differential privacy is dismissed as "extreme".

The book calls this **tactical anonymity**, as opposed to the **strategic anonymity** engineered into the US census. It is still the yardstick the UK regulator uses, so if you rely on anonymisation there you must follow it, and it has sensible advice where data and environment are well understood. It also works as a liability shield for data users and the regulator.

Example: a mobile operator sells "location insight": journeys with origin, destination and transport mode, sold to councils and transport firms. Protection: an opt-out, and phone IDs encrypted into per-device pseudonyms under a slowly changing key. The risk looks low, until you live in a hamlet of four houses (anonymity set too small), or work for a firm that activists target and recruit someone at the council to find staff in isolated homes. Anyone can suddenly become a target.

## Scale and self-regulation

- **Data lakes.** Cheap storage means firms keep everything, often without a schema, mixing data from many subsidiaries. Nobody knows the linkage risks, so neither DP nor anything else can be analysed cleanly. Tokenising names on ingest helps a little; noise does not work on trajectories.
- **Test and partner data.** Developers, testers, academics and startups all want "realistic" data, and get copies.
- **Self-regulation.** With a weak regulator, firms mark their own homework. That causes **adverse selection**: the least careful provider promises the most and wins the contract. Firms often seek expert advice only after they hit trouble, because the more they know, the more expensive the fix becomes. The book calls the security economics of anonymisation "truly dreadful".
- **Targeting is disclosure.** "We don't sell your data, we only target ads" fails when the advertiser is hostile: a secret police force can target ads at gay Farsi speakers and see who clicks on a free pizza offer.

## Machine learning remembers

The book warned that a model trained on personal data may recognise those people later, so a trained model is not automatically anonymous. Research since then has made this concrete:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 76" role="img" aria-label="An attacker gives a candidate record to the trained model. If the model is unusually confident on it, the attacker concludes the record was a member of the training set.">
    <defs><marker id="gap-mia-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 38H218" marker-end="url(#gap-mia-head)" />
    <path class="edge" d="M380 38H428" marker-end="url(#gap-mia-head)" />
    <path class="edge" d="M590 38H628" marker-end="url(#gap-mia-head)" />
    <text class="edge-label" x="609" y="26">yes</text>
    <g class="node node--muted"><rect x="1" y="10" width="170" height="56" rx="8" /><text x="86" y="28">candidate</text><text x="86" y="50">record</text></g>
    <g class="node node--proc"><rect x="220" y="10" width="160" height="56" rx="8" /><text x="300" y="28">trained</text><text x="300" y="50">model</text></g>
    <g class="node node--proc"><rect x="430" y="10" width="160" height="56" rx="8" /><text x="510" y="28">unusually</text><text x="510" y="50">confident?</text></g>
    <g class="node node--call"><rect x="630" y="10" width="128" height="56" rx="8" /><text x="694" y="28">was in</text><text x="694" y="50">training</text></g>
  </svg>
  <figcaption>Membership inference: models behave differently on data they were trained on</figcaption>
</figure>

| Attack | What leaks | Example |
|---|---|---|
| **membership inference** (2017 on) | whether your record was in the training set, which can itself be sensitive (a model trained on cancer patients) | compare the model's confidence on your record with its behaviour on similar outsiders |
| **training data extraction** | verbatim training text or images | in 2021 researchers pulled names, phone numbers and email addresses out of GPT-2; in 2023 others extracted near-copies of training images from image generators, and got ChatGPT to spill memorised text by asking it to repeat one word forever |
| **attribute inference** | sensitive traits the model learned to predict | likes, photos or text that reveal health, politics or sexuality |

Defences reduce the risk without removing it: remove duplicates from training data (repeated text is memorised more), train with DP (DP-SGD), filter outputs, and test with planted canaries. In December 2024 the European Data Protection Board's Opinion 28/2024 said that an AI model trained on personal data cannot be assumed anonymous: that has to be shown case by case, with personal data neither extractable from the model nor obtainable through queries, except with insignificant likelihood.

## The law: pseudonymised is not anonymised

The book notes that the UK and Ireland long let firms call clearly personal data "anonymous", which helped push the EU to the GDPR (in force since 2018). Under it:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>identified</code><small>personal data</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>pseudonymised</code><small>still personal data</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>anonymous</code><small>outside the GDPR</small></span>
  </div>
  <figcaption>Only data nobody can reasonably link back to a person leaves the GDPR</figcaption>
</figure>

- **Pseudonymised** data (identifiers replaced, with the key kept separately) remain personal data. Pseudonymisation counts as a security safeguard, not an exit.
- **Anonymous** data are out of scope, judged by all means "reasonably likely to be used" to identify someone, by the controller *or anyone else*: cost, time and available technology included.
- In 2025 the EU Court of Justice (EDPS v SRB) accepted that pseudonymised data passed to a recipient with no reasonable means of re-identifying anyone may not be personal data *for that recipient*, while they stay personal data for whoever holds the key.
- The UK kept the same rules as the "UK GDPR" after Brexit.

## Incentives

Imperfect de-identification still stops casual browsing and some predatory uses. But it also lets rascals feel entitled to do rascally things. The deeper issue is who pays. If you pay a therapist in cash, the incentives line up and your notes stay locked away. When an employer or insurer (as in the US) or the state (as in the UK) pays, they want central control for management, which puts them in conflict with doctors and patients. The book argues no privacy technology resolves that conflict; claims of anonymity only hide it for a while.

## Alternatives

| Approach | How | Holds up if |
|---|---|---|
| weak anonymity + access control | researchers work in a secure room or a **trusted research environment**, or under licence with a non-disclosure agreement and a ban on re-identification | done competently, honestly (no claim that the data are no longer personal) and lawfully (opt-outs respected) |
| explicit consent | volunteers give full access: an international research network on motor neurone disease shares identifiable data across a dozen countries; UK Biobank has about half a million volunteers with records, questionnaires and blood samples | the security matches what volunteers were promised |
| ethics review | an Institutional Review Board (US) or ethics committee (Europe) approves the aims and methods | its members are truly independent of the researchers |
| synthetic data | a model trained on the real data generates fake records with similar statistics | it is generated with DP; without DP it can copy outliers and leak membership, and with DP small groups lose accuracy, so it is a release mechanism, not a magic anonymiser |

## The dark side

Ethics review shields researchers more than subjects. If you are sued for negligence, following the same approved process as everyone else shows you met "industry standards"; if you are prosecuted, approval is evidence that you had no wrongful intent. Ethics boards are now common in AI, and the book warns of **ethics washing**: a board of philosophers on show while the business sells intimate data.

Advertised privacy mechanisms can also distract from abuse of the underlying data:

| Advertised protection | What happened |
|---|---|
| census confidentiality, US | in 1942–43 the Census Bureau gave block-level data and microdata on Japanese Americans to officials for internment; it later apologised |
| census confidentiality, elsewhere | Britain used census data against foreign nationals in 1914 and brought a population register forward to 1939 for conscription and rationing; Nazi Germany used census data to round up Jews at home and in occupied countries |
| smart meter "aggregation" by feeder cable | about 1% of feeders serve a single house and nearly 3% serve three or fewer |
| HIPAA | covers health plans, clearing houses and providers; lawyers, employers, universities and many tech firms handling health data fall outside |

> **Key idea:** anonymisation promises more than it delivers, and the incentives reward overclaiming. Match the question (privacy set or anonymity set) to the threat, treat pseudonymised data and trained models as personal data, and when de-identification is weak, rely on access control, consent and honest governance instead.
