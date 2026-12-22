---
title: "Attacks on ML"
order: 3
level: new-directions
summary: "Machine learning as a security tool and a target: poisoning, adversarial examples, model and data extraction, membership inference, prompt injection, jailbreaks and agent risks, with a table of attacks and defences."
topics: ["adversarial examples", "poisoning", "prompt injection", "model extraction"]
takeaways:
  - "ML has three attack surfaces: what it learns from, what it reveals when queried, and what it is fed."
  - "Poisoning, adversarial examples, model and data extraction and membership inference each hit a different pipeline stage."
  - "Attacks transfer: a copy trained on similar data finds blind spots in the real model, so model secrecy is thin."
  - "Prompt injection works because an LLM gets instructions and data in one stream; no complete fix exists."
  - "Limit what a fooled model can do: least privilege, confirm side effects, drop one of data, untrusted input, outbound channel."
---

## From rules to learning

**Artificial intelligence** has meant different things in different decades: playing chess, text processing in Lisp, rule-based "expert systems" in the 1980s. Since the 1990s the emphasis has been on **machine learning** (ML): instead of writing rules you collect examples and let a program learn a classifier. Spam filters, payment fraud detectors and malware scanners were the first big security uses.

Two jumps changed the field:

1. **Deep learning** (2011 to 2012 onwards): deep neural networks matched or beat people at recognising images, and in 2016 AlphaGo beat the world Go champion.
2. **Large language models** (LLMs): since ChatGPT arrived in late 2022, models trained on huge amounts of text answer questions, write code and increasingly act as **agents** that call tools. They are now in search, email, coding assistants and customer service.

## ML as a defender, and its arms race

Defenders use ML because hand-written rules can't keep up with volume: see [Card fraud]({{ site.baseurl }}{% link _sec/12-07-card-fraud.md %}) and [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}). Every such system is an arms race, and the attackers' tricks are instructive:

- **Gaming the feedback.** Spam filters learn from users clicking "not spam", so spammers mail themselves from accounts at big webmail firms and mark it as good. The ground truth is attackable.
- **Evasion.** Since about 2004 spammers varied words to confuse the first linear spam filters, and malware writers did the same to scanners.
- **Weak links in the chain.** Airline fraud gangs buy a harmless ticket, pass the checks and change it to a high-risk destination just before departure, when the checks are lighter.
- **Poor fit for novelty.** ML does badly at network intrusion detection: little training data, high cost of errors and above all new attacks unlike the old ones. Capable human opponents adapt.

## Attacks on ML systems

The model itself has become a target. The pipeline below shows where each class of attack enters:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="The life of a machine-learning system and where it is attacked. Training data feeds training, which produces a model, which is queried through inputs and answers. Poisoning attacks the training data and training step. Extraction and membership inference attack the model by repeated queries. Evasion, prompt injection and jailbreaks attack the inputs.">
    <defs><marker id="ml-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 42H171" marker-end="url(#ml-head)" />
    <path class="edge" d="M301 42H331" marker-end="url(#ml-head)" />
    <path class="edge" d="M481 42H511" marker-end="url(#ml-head)" />
    <path class="edge" d="M236 140V66" marker-end="url(#ml-head)" />
    <path class="edge" d="M406 140V66" marker-end="url(#ml-head)" />
    <path class="edge" d="M635 140V66" marker-end="url(#ml-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="140" height="44" rx="8" /><text x="71" y="42">training data</text></g>
    <g class="node node--proc"><rect x="171" y="20" width="130" height="44" rx="8" /><text x="236" y="42">training</text></g>
    <g class="node node--proc"><rect x="331" y="20" width="150" height="44" rx="8" /><text x="406" y="42">model</text></g>
    <g class="node node--ok"><rect x="511" y="20" width="248" height="44" rx="8" /><text x="635" y="42">inputs / answers</text></g>
    <g class="node node--call"><rect x="151" y="142" width="170" height="44" rx="8" /><text x="236" y="164">poisoning</text></g>
    <g class="node node--call"><rect x="331" y="142" width="150" height="44" rx="8" /><text x="406" y="164">extraction</text></g>
    <g class="node node--call"><rect x="531" y="142" width="208" height="44" rx="8" /><text x="635" y="164">evasion, injection</text></g>
    <text class="edge-label" x="226" y="212">bad data, backdoors</text>
    <text class="edge-label" x="406" y="212">copy, leak data</text>
    <text class="edge-label" x="635" y="212">adversarial inputs, jailbreaks</text>
    <text class="edge-label" x="71" y="86">collected</text>
    <text class="edge-label" x="71" y="104">from the world</text>
  </svg>
  <figcaption>Three entry points: what the model learns from, what it reveals when queried, and what it is fed in use</figcaption>
</figure>

| Attack | What it targets | How it works | Defence |
|---|---|---|---|
| **Data poisoning** | integrity of what is learned | add or alter training examples, or plant a hidden **backdoor** (a trigger that flips the output); easy if the system keeps learning from users or scrapes the open web. Microsoft's Tay chatbot was taught abuse by trolls within 16 hours in 2016; a 2025 study found that a few hundred poisoned documents could backdoor language models of different sizes | vet and track data sources, limit who can teach the system, detect outliers, test for backdoors, retrain from clean data |
| **Adversarial examples** | integrity at inference | tiny, chosen changes to an input (an image, a sound, a file) make the model confidently wrong: stickers on a speed-limit sign, patterns on spectacles, a malware sample padded to look benign | train on adversarial examples, detune the classifier, add other sensors, input checks; a general cure does not exist |
| **Model extraction** | confidentiality of the model | send many probe queries, record the answers, train a copy; works on logistic regression and decision trees as well as networks, and the copy then helps craft attacks on the original | rate limits, return less detail (labels, not scores), watermark or fingerprint, monitor query patterns |
| **Training-data extraction** | confidentiality of data | large models memorise rare items; clever queries make them reproduce them. Researchers have pulled verbatim text from language models since 2021 | deduplicate and filter data, differential privacy ([Differential privacy]({{ site.baseurl }}{% link _sec/11-05-differential-privacy.md %})), do not train on secrets |
| **Membership inference** | privacy of individuals | models often behave a little differently on examples they were trained on, so an attacker can tell whether a person's record was in the training set (for a model trained on one clinic's patients, that alone reveals a person was a patient) | regularisation, differential privacy, limit output detail |
| **Prompt injection** | an LLM application | text in the model's input, from the user (**direct**) or from a web page, email or document the model reads (**indirect**), is taken as instructions | see below: least privilege, no fixes by wording alone |
| **Jailbreak** | the model's safety training | wording or framing that makes the model produce what its makers meant it to refuse | layered defences: training, input and output filters, monitoring and updates, plus the assumption that some will get through |
| **Resource exhaustion** | availability | inputs that make the model run long, a "sponge" example; in language-processing pipelines the slowdown can be hundreds of times | timeouts, quotas, cost-aware limits |

Most of these attacks are **transferable**. An attacker rarely needs the target model (**white box**): examples crafted on a model trained on similar data often work on the real one (**black box**), because blind spots come mostly from the data. Kerckhoffs's principle applies again: secrecy of the model is a thin defence. One research direction gives each deployment a secret key so blind spots appear in different places.

> **Note:** the blind spots are not bugs to patch. In a high-dimensional space with convoluted decision boundaries, they are close to inevitable.

## Prompt injection

**Prompt injection** is the defining security problem of LLM applications. A classic program keeps *code* and *data* apart (that is why SQL injection can be fixed with parameterised queries). An LLM gets its instructions and the material to work on in one stream of text, and has no reliable way to tell them apart. The result is the same confused-deputy shape you know from [Access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}): the model holds the user's authority and obeys whoever speaks to it.

The **indirect** form is the dangerous one. A mail assistant reads an inbound message, a browsing agent opens a page, a coding assistant reads a repository file. If any of that text contains instructions, the model may follow them, using whatever tools and data the *user* gave it.

Defences are mostly about design, not clever prompts:

- **Least privilege.** Give the assistant the narrowest tools and data that the task needs, and short-lived credentials.
- **Break the trio.** A useful rule of thumb: an agent that has access to private data, reads untrusted content *and* can send data out (web requests, email, links in output) can be made to leak. Remove at least one of the three.
- **Human confirmation** for actions with side effects: sending, paying, deleting, running code.
- **Treat model output as untrusted input** to the next system: escape it, validate it, do not run it.
- **Isolate and log.** Separate contexts for trusted and untrusted content, and record every tool call.
- **Filters and classifiers** reduce attacks but are another model that can be fooled. Keep them as one layer of several.

As of today there is no complete fix, so risk is managed by limiting what a fooled model can *do*.

## Agents and the supply chain

An **agent** is an LLM that can call tools, browse, run code and keep memory. That widens everything above:

| Risk | Example |
|---|---|
| **excessive agency** | the agent can delete files, spend money or send mail it did not need to |
| **memory and context poisoning** | a bad note stored today steers actions weeks later |
| **tool and plug-in supply chain** | a malicious or compromised tool description, package or model file; model files can carry code, like any download |
| **hallucinated packages** | a coding assistant names a library that does not exist, and an attacker registers that name |
| **data leaks across users** | one customer's data ends up in another's answers through shared caches or training |

There is also a side-channel flavour: the size of streamed, encrypted chunks can leak the length of each word (see [Sound & light]({{ site.baseurl }}{% link _sec/19-05-sound-and-light.md %})).

## Attackers use AI too

The other half of the story is AI as a weapon. It writes fluent, personalised phishing in any language at no cost (see [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %})), clones a voice from a short recording for "family emergency" and boss-impersonation calls, and produces convincing fake video: in 2024 a finance employee in Hong Kong was reported to have paid out about 25 million US dollars after a video call in which every other participant was fake. Deepfakes in politics are in [Votes & doctrine]({{ site.baseurl }}{% link _sec/23-08-votes-and-doctrine.md %}). The defence is old: don't trust a face or voice alone, but use a second channel and a rehearsed callback or code word for anything involving money.

## Making ML safer

1. **Take a systems view.** Treat an ML system like any other: input validation, penetration tests, a disclosure channel, updates and monitoring.
2. **Use the lessons of the last twenty years** from fraud, spam and intrusion detection: they have not gone away.
3. **Detune** the classifier so it is harder to spoof, and back it with other sensors.
4. **Build in alarms.** Make some components so fragile that an attack trips an alarm, then fall back to a limp-home mode or ask a human. Systems should keep asking "am I under attack?"
5. **Reduce the blast radius** with least privilege, as above.

Frameworks now exist to organise this work:

| Framework | What it gives you |
|---|---|
| **OWASP Top 10 for LLM Applications** | a ranked list of risks, with prompt injection first, covering leakage, poisoning, supply chain and excessive agency |
| **NIST AI Risk Management Framework** (2023) | a voluntary method to govern, map, measure and manage AI risk |
| **NIST adversarial machine learning taxonomy** (AI 100-2) | a shared vocabulary of the attacks in the table above and mitigations |
| **EU AI Act** (in force 2024, obligations phased in) | for "high-risk" systems, requires accuracy, robustness and cybersecurity, and bans some uses outright (see [Faces]({{ site.baseurl }}{% link _sec/17-02-faces.md %})) |

> **Key idea:** machine learning has three attack surfaces: what it learns from (poisoning), what it reveals when queried (extraction, membership inference) and what it is fed (adversarial inputs, prompt injection). Blind spots are inherent, and LLMs mix instructions with data, so defend by limiting what a fooled model is allowed to do.
