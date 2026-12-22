---
title: "Awareness"
order: 2
level: culture
summary: "How to make people know their own risks and the right reflex: hands-on learning, short reference docs, campaigns and nudges at the moment of a decision."
topics: ["awareness", "training", "nudges", "documentation"]
takeaways:
  - "People act safely when they know which risks apply to their role and what to do about each."
  - "Teach by doing: labs and games for skills, talks for why, owned and current docs for lookup."
  - "A just-in-time nudge explains why in one line, offers the safe alternative, is rare, and logs overrides."
  - "Passkeys and hardware keys make the dangerous mistake impossible, which beats be careful what you click."
  - "Make reporting welcome, or you will hear about the next incident too late."
---

## Know your own risk

People behave safely when they know two things: **which risks apply to them** and **what to do about it**. The risks differ by role:

| Person | Typical exposure | Matching habit |
|---|---|---|
| engineer with production access | a stolen account opens the production door | phishing-resistant sign-in, extra care on workstations |
| sales, support, recruiting | many emails from strangers | phishing reporting, link and attachment caution |
| executive who travels | targeted attacks, device theft | travel rules, locked-down devices |
| on-call responder | alert fatigue, rushed changes | runbooks, a second pair of eyes on risky steps |

Awareness is not one yearly video. A mandatory baseline for everyone is fine, but add role-specific programs on top.

## Choose the channel by what you want remembered

People remember more from doing than from watching. Match the channel to the goal:

| Channel | Best for | Notes |
|---|---|---|
| hands-on labs and games | skills such as spotting an injection bug or a phishing mail | keep them fun, let people retake them; they scale to big teams |
| interactive talks | why you care: real root causes of recent incidents | audience questions surface suspicious things people noticed |
| reference documentation | lookup when a problem appears | nobody holds every nuance in their head; give each doc an owner and retire stale ones |
| awareness campaigns | news and weekly tips | a one-page tip in an unavoidable place: a chat channel, a build page, a poster |
| just-in-time prompts | the moment of a decision | see below |

Real examples: the open-source OWASP Juice Shop and similar deliberately vulnerable apps work as hands-on labs, and the OWASP Cheat Sheet Series is a good model of searchable reference. Phishing simulations are common, but keep them for learning, not for punishing people who click.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Four moments in a developer's work and the nudge shown at each: writing code gets a linter message that explains the risky pattern, committing gets a secret scan that blocks and says why, adding a dependency gets a pull request warning about a known advisory, and sharing data gets a prompt before upload to unapproved storage.">
    <defs><marker id="cul2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 32H328" marker-end="url(#cul2-head)" />
    <path class="edge" d="M201 92H328" marker-end="url(#cul2-head)" />
    <path class="edge" d="M201 152H328" marker-end="url(#cul2-head)" />
    <path class="edge" d="M201 212H328" marker-end="url(#cul2-head)" />
    <text class="edge-label" x="265" y="20">nudge</text>
    <text class="edge-label" x="265" y="80">nudge</text>
    <text class="edge-label" x="265" y="140">nudge</text>
    <text class="edge-label" x="265" y="200">nudge</text>
    <g class="node node--proc"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">write code</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="200" height="44" rx="8" /><text x="101" y="92">commit</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="200" height="44" rx="8" /><text x="101" y="152">add a dependency</text></g>
    <g class="node node--proc"><rect x="1" y="190" width="200" height="44" rx="8" /><text x="101" y="212">share data</text></g>
    <g class="node node--ok"><rect x="330" y="10" width="429" height="44" rx="8" /><text x="544" y="32">linter explains the risky pattern</text></g>
    <g class="node node--ok"><rect x="330" y="70" width="429" height="44" rx="8" /><text x="544" y="92">secret scan blocks and says why</text></g>
    <g class="node node--ok"><rect x="330" y="130" width="429" height="44" rx="8" /><text x="544" y="152">PR warns of a known advisory</text></g>
    <g class="node node--ok"><rect x="330" y="190" width="429" height="44" rx="8" /><text x="544" y="212">prompt before unapproved upload</text></g>
  </svg>
  <figcaption>Just-in-time nudges: the reminder arrives at the moment the person decides, not in a yearly course</figcaption>
</figure>

## Just in time beats yearly

A warning shown exactly when someone installs from an untrusted source or uploads to unapproved storage changes the decision in the moment. This is the idea of "nudging" from behavioral economics. In engineering, the same job is done by presubmit checks, pre-commit hooks and pull-request bots; see [Checks and bots]({{ site.baseurl }}{% link _cicd/03-06-checks-and-bots.md %}) and [Secrets and SAST]({{ site.baseurl }}{% link _cicd/10-05-sast-and-secrets.md %}).

A good nudge:

- explains **why**, in one line, and offers the safe alternative;
- is **rare enough** to be believed (a nudge that cries wolf is muted);
- records overrides so you can see where the safe path is too hard.

On the phishing side, awareness works best when paired with technology that makes the dangerous mistake impossible. Passkeys and hardware security keys are tied to the real site's domain, so a convincing fake page cannot collect a usable login. That is why current guidance favors phishing-resistant sign-in over "be careful what you click". See [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %}) and [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}).

> **Note:** make it easy and welcome to report. If people who report a suspicious email or a bug they caused are mocked, you will hear about the next one too late.

> **Key idea:** awareness means each person knows their own risks and the safe reflex. Teach by doing, keep reference docs owned and current, and put the reminder where the decision happens.
