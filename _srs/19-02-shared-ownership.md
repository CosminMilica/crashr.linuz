---
title: "Shared ownership"
order: 2
level: chrome-security
summary: "Why the security team cannot own all security: make the safe way the easy way, give engineers tools and thanks, and design for the user who is not an expert."
topics: ["paved road", "fuzzing", "usable security", "incentives"]
takeaways:
  - "A security team cannot own security for everyone, so it builds it into the daily routines of the whole product team."
  - "Make the safe path the easy path with shared libraries and conventions."
  - "Give everyone a fuzzer, so bugs are reported fast, when they are cheap to fix."
  - "Reward visible security work, because it is often invisible to users and managers."
  - "Design for non-experts: update silently, default to safe, and add usable-security people, since experts miss what users find hard."
---

## Security is a team sport

A security team of a few dozen cannot review every change made by hundreds of developers. Chrome's team accepted that early. Its aim is not to **own** security but to build it into the daily habits and routines of everyone on the product.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 236" role="img" aria-label="The security team builds four things: fuzzing tools, safe base libraries, documentation and training, and recognition. They feed all engineers. The result is that the default way to write a change is the safe way.">
    <defs><marker id="own-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H298" marker-end="url(#own-head)" />
    <path class="edge" d="M171 90H298" marker-end="url(#own-head)" />
    <path class="edge" d="M171 150H298" marker-end="url(#own-head)" />
    <path class="edge" d="M491 60H538" marker-end="url(#own-head)" />
    <path class="edge" d="M491 120H538" marker-end="url(#own-head)" />
    <path class="edge" d="M631 160V190" marker-end="url(#own-head)" />
    <text class="edge-label" x="235" y="22">tools</text>
    <text class="edge-label" x="235" y="82">libraries</text>
    <text class="edge-label" x="235" y="142">thanks</text>
    <g class="node node--proc"><rect x="1" y="2" width="170" height="170" rx="8" /><text x="86" y="60">security</text><text x="86" y="84">team</text><text x="86" y="120">also fixes</text><text x="86" y="142">bugs</text></g>
    <g class="node node--call"><rect x="300" y="2" width="190" height="60" rx="8" /><text x="395" y="22">fuzzing infra</text><text x="395" y="44">and tutorials</text></g>
    <g class="node node--call"><rect x="300" y="72" width="190" height="60" rx="8" /><text x="395" y="92">safe base</text><text x="395" y="114">libraries</text></g>
    <g class="node node--call"><rect x="300" y="142" width="190" height="60" rx="8" /><text x="395" y="162">peer bonuses,</text><text x="395" y="184">contests</text></g>
    <g class="node node--muted"><rect x="540" y="30" width="198" height="120" rx="8" /><text x="639" y="80">every engineer</text><text x="639" y="104">writes safer code</text></g>
    <g class="node node--ok"><rect x="540" y="192" width="198" height="36" rx="8" /><text x="639" y="210">safe = default</text></g>
  </svg>
  <figcaption>The team's output is tools, libraries and goodwill that change what everyone does by default</figcaption>
</figure>

## The three levers

| Lever | In practice | Why it works |
|---|---|---|
| **Make the safe path the easy path** | shared base libraries (for example safe integer arithmetic), conventions that make the secure way also the fast, well-lit way | people take the shortest path; put safety on it. It costs work up front and pays back as partnership |
| **Give everyone a fuzzer** | the fuzzing setup began on one computer under a desk and grew into a service for the whole company and open source. Contests with prizes and tutorials teach any engineer to fuzz | a fast bug report is cheap to fix and reaches fewer users; "you do not need to be a security expert" removes the barrier |
| **Reward visible security work** | peer bonuses and thank-you notes to the engineer or their manager when someone models good practice | security work is often invisible to users and managers, so someone must make it count for careers |

Fuzzing itself is covered in the Testing code section, and the paved-road idea in the Writing code section.

Two habits keep the team credible:

1. **Security engineers write code and fix bugs too.** A team that only reports problems forgets what shipping correct code actually costs.
2. **Fix the incentives, not just the people.** If the organization does not yet treat security and reliability as shared core goals, no tactic will stick: that needs a deeper conversation with leadership.

> **Note:** the book says Google open sourced the fuzzing back end (ClusterFuzz) in 2019. Today you can run a smaller version of the same idea on your own CI with ClusterFuzzLite, or enroll an open source project in OSS-Fuzz. Both build on libFuzzer-style fuzz targets.

## Design for the user who is not an expert

Security that only works if the user is a security expert does not work. Chrome tries to make security nearly invisible:

- **update silently**, so users are never asked to patch;
- **bias to safe defaults** instead of asking;
- when a decision cannot be avoided, make the safe choice the **easy** choice.

By about 2012 the team saw a cluster of problems that came from people, not code: phishing, social engineering and warning pages that users clicked through. Writing a better parser would not help. So they decided to hire for **usable security**, even though it needed a profile the team had never hired (a research scientist, not a software engineer). They won the argument by showing that the academic view filled a real gap, and then partnered with the user experience team, which security had sometimes clashed with.

What they learned:

- security experts understand networks and systems so well that they are **blind to what users find hard**;
- user research and design belong in a security team as full members;
- the same discipline applies to your internal tools: if the secure way to deploy is awkward, people will skip it (see [Human error]({{ site.baseurl }}{% link _sec/03-02-human-error.md %}) and [Phishing]({{ site.baseurl }}{% link _sec/03-06-phishing.md %}) for the people side of attacks).

> **Key idea:** a product security team cannot own security for everyone, so it builds the tools, libraries and recognition that make the safe way the easy and rewarded way, keeps writing code itself, and designs for users who are not experts.
