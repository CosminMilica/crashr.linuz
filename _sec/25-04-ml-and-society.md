---
title: "ML & society"
order: 4
level: new-directions
summary: "Bias, redlining and AI snake oil; which tasks machine learning really does well; real algorithmic harms from exam grading to benefits fraud; and why existing law and ethics should come first."
topics: ["bias", "algorithmic harm", "snake oil", "EU AI Act"]
takeaways:
  - "A model learns the prejudice in its data, and proxies such as postcode let it rebuild attributes you removed."
  - "Predictive policing is a feedback loop: patrol where records show crime, find more crime there, repeat."
  - "Fluent generation is real progress, but a system that predicts social outcomes needs proof it beats a simple baseline."
  - "UK grading, Dutch childcare benefits and Robodebt show scoring systems trusted, scaled and left unchallenged."
  - "Before deploying, check the decision, the data, a baseline by group, a way to contest it, and an audit log."
---

## Technology is not the only problem

Debates about "AI ethics" often drift to far-off questions about conscious machines. Security engineers have nearer ones. Many companies already behave like immortal, intelligent entities that are not conscious, and the history of corporate wrongdoing shows how that can go. The most capable ML systems belong to a handful of large firms, and their models are becoming **platforms** on which thousands of start-ups depend, adding to the concerns about lock-in and monopoly in [Links & lock-in]({{ site.baseurl }}{% link _sec/08-06-links-and-lock-in.md %}). Since 2022 the cost of training the biggest language models, in chips and electricity, has made that concentration stronger.

## Prejudice and redlining

**Learned bias.** A model learns whatever patterns are in its training data, including prejudice. A well-known study found that machine translation from Turkish, a language without grammatical gender, into English made doctors "he" and nurses "she", and that essentially all systems in use carried both sexist and racist associations. If a few big platforms spread such bias into the firms that build on them, it ends up in decisions about billions of people. Language models inherit this by the same route, and face recognition has had uneven error rates (see [Faces]({{ site.baseurl }}{% link _sec/17-02-faces.md %})).

**Redlining.** Insurers once priced by postcode and so put minority areas at high premiums or excluded them, which broke anti-discrimination law. A model that never sees a protected attribute can still rebuild it from **proxies** such as postcode, first name, school or shopping habits. And if the model is an opaque neural network, you may be unable to say to a court or a regulator which rule produced a decision; European data protection law gives people rights over solely automated decisions with significant effects and to meaningful information about the logic involved.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="A feedback loop. Past data, which already contains bias, trains a model. The model drives decisions such as where police patrol or whom to audit. The decisions produce new records, which are fed back as the next round of past data, so the bias is confirmed and strengthened.">
    <defs><marker id="soc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 42H201" marker-end="url(#soc-head)" />
    <path class="edge" d="M351 42H401" marker-end="url(#soc-head)" />
    <path class="edge" d="M551 42H601" marker-end="url(#soc-head)" />
    <path class="edge" d="M676 64V112H76V68" marker-end="url(#soc-head)" />
    <text class="edge-label" x="376" y="134">"it works": the records confirm the model</text>
    <g class="node node--muted"><rect x="1" y="20" width="150" height="44" rx="8" /><text x="76" y="42">past data</text></g>
    <g class="node node--proc"><rect x="201" y="20" width="150" height="44" rx="8" /><text x="276" y="42">model</text></g>
    <g class="node node--call"><rect x="401" y="20" width="150" height="44" rx="8" /><text x="476" y="42">decisions</text></g>
    <g class="node node--muted"><rect x="601" y="20" width="158" height="44" rx="8" /><text x="680" y="42">new records</text></g>
  </svg>
  <figcaption>Predictive systems learn from records that their own decisions create, so a bias hardens into evidence</figcaption>
</figure>

This is the problem with **predictive policing**: patrol where past records show crime, find more crime there because you looked, and feed it back. The book suspects it is often a way to make a computer justify "round up the usual suspects". The same worry applies to systems advising judges on bail and sentencing: they spread existing bias and give lawmakers an excuse to avoid the real causes.

## Snake oil, and what ML is good at

The gold rush has produced many firms that are stronger on marketing than on product. A survey of automated **hiring tools** found dozens claiming to match applicants to jobs and to avoid discrimination, although few employers keep the performance data that such a system would need to be trained and checked. Applicants quickly learn to game them (for instance hiding keywords in white text). Today both sides use LLMs: candidates generate tailored CVs, employers screen them with models, and everyone is guessing.

Arvind Narayanan's useful sorting, which the book adopts, splits "AI" into three kinds of task:

<figure class="stack">
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Perception</span><span class="stack-mode">real progress</span></div>
    <ul><li>face and speech recognition, music identification, medical scans</li><li>at the level of skilled humans, and measurable</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Judgment</span><span class="stack-mode">some progress</span></div>
    <ul><li>spam, hate speech, recommendations</li><li>hard edge cases; depends on armies of human moderators and users clicking "report"</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Social prediction</span><span class="stack-mode">no real progress</span></div>
    <ul><li>job performance, school outcomes, who will reoffend</li><li>a large study with hundreds of teams found simple regressions on a few variables did about as well as anything</li></ul>
  </div>
  <figcaption>Be sceptical in proportion to how far a claim sits from perception and toward predicting people's futures</figcaption>
</figure>

*Update:* LLMs add a fourth kind of thing: they are fluent at *generation* (summaries, code, drafts), which is a real advance, but fluency is not accuracy. They make confident mistakes ("hallucinations"), so a human checking the output remains part of the system, and "AI washing" (calling ordinary software AI) continues. Where a system claims to predict social outcomes, ask for independent evidence that it beats a simple baseline.

## Harms already seen

None of these needed superintelligence. They show what happens when a scoring system is trusted, scaled and not challenged:

| Case | What happened | Lesson |
|---|---|---|
| **UK exam grading, 2020** | exams were cancelled in the pandemic, and a statistical model adjusted teachers' predicted grades using each school's past results; about four in ten A-level grades went down, and pupils at small or fee-paying schools were treated better. After public protests the government dropped the model within days | a fairness choice was hidden inside a "technical" model, and individuals who were right had no real way to appeal |
| **Dutch childcare benefits, from about 2013** | the tax authority's fraud-risk scoring and manual rules, including treating dual nationality as a signal, wrongly accused many thousands of parents of fraud and demanded repayment, driving families into debt; the government resigned in January 2021 and the data protection authority fined the tax office | proxies for ethnicity encode discrimination, and automated accusations need human review before money is taken |
| **Australia's Robodebt, 2016 to 2019** | an automated scheme averaged annual income to raise welfare debts, reversing the burden of proof; it was unlawful, and a 2023 royal commission found it harmful and badly handled | not even ML: plain automation at scale with no one accountable; the cheapest error to automate is the one that hurts the weakest |
| **Predictive policing and bail tools** | risk scores based on arrest data from biased past policing | the feedback loop above |

Responses so far are mixed. The **EU AI Act** bans some practices (such as social scoring, and assessing a person's risk of crime from profiling alone), and sets duties for "high-risk" areas such as employment, education, credit and benefits: data quality, documentation, human oversight, and logging. Some obligations were still phasing in as of late 2026, and there are proposals to delay some of them. Several US cities and states have passed rules for hiring tools and face recognition.

## Put old law and old ethics first

Most "AI ethics" questions already arose when statisticians mined personal databases. The right first stop is existing law and professional wisdom: data protection, anti-discrimination, consumer protection, research ethics (see [Consent & ethics]({{ site.baseurl }}{% link _sec/10-06-consent-and-ethics.md %})). Indicators of which children may offend are stigmatising: teachers who learn that a child had contact with social services expect less of that child. Buying software that promises prediction by "the magic that beat the Go champion" repeats old mistakes with a new label.

A practical checklist for anyone deploying or buying such a system:

1. **What decision does it feed, and who can be hurt?** The higher the stakes, the more human review.
2. **Where did the data come from?** Does it measure the thing you care about, or only what past decision-makers did?
3. **Test against a simple baseline** and by group, with independent metrics, before and after launch.
4. **Give people a way to see and contest** a decision, and let a real person overrule it.
5. **Log and audit**, and plan how you will stop it when it goes wrong.

## Power and surveillance

ML also shifts older balances. It gives already powerful actors better tools for **traffic analysis**, face recognition across city cameras and social-graph analysis (see [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %})), and it provides new excuses to revive old abuses. The book's "charge sheet" is that ML helps entrench the tech majors, pushes the privacy and surveillance balance toward surveillance and helps authoritarian governments. It notes that large firms fund "AI for good" programmes, and says time will tell whether that is substance or public relations.

> **Key idea:** most of the harm from "AI" comes from old problems in new clothes: biased data, opaque rules, hype and unaccountable automation. Be sceptical of any claim to predict people, insist on human review and a way to appeal, and start from existing law and ethics.
