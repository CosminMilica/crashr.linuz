---
title: "Learning loop"
order: 8
level: disaster-planning
summary: "Turn every test and every real incident into fixes: measure, hold a blameless review, give action items owners, and feed the findings back into detection and plans. Plus three worked examples."
topics: ["postmortem", "action items", "purple team", "lessons"]
takeaways:
  - "A drill without follow-up is entertainment; review tests with the same template and tracker as real incidents."
  - "Time every stage (detect, triage, contain, restore), or you cannot say you got better."
  - "Reviews are blameless and every action item gets one owner and a date."
  - "Turn the artefacts of tests into detection rules, and prove each fix with a repeatable check."
  - "If it all feels large, start with one system: one tabletop, one restore drill, fix what you find, then widen."
---

## An exercise without follow-up is entertainment

Whether it was a real incident or a game, the value comes after. Treat a test with the same rigour as an outage: track it, record it, review it, and fix what you find.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 188" role="img" aria-label="A loop in five steps. A test or real incident produces measurements. A blameless review finds causes. Action items with owners are created and tracked. The plans, playbooks and detections are updated. The next test checks that the fix works. The arrow from the last step goes back to the first.">
    <defs><marker id="learn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H200" marker-end="url(#learn-head)" />
    <path class="edge" d="M361 40H390" marker-end="url(#learn-head)" />
    <path class="edge" d="M551 40H580" marker-end="url(#learn-head)" />
    <path class="edge" d="M670 62V142H461" marker-end="url(#learn-head)" />
    <path class="edge" d="M300 142H90V62" marker-end="url(#learn-head)" />
    <g class="node node--call"><rect x="1" y="18" width="170" height="44" rx="8" /><text x="86" y="40">test / incident</text></g>
    <g class="node node--proc"><rect x="201" y="18" width="160" height="44" rx="8" /><text x="281" y="40">measure</text></g>
    <g class="node node--proc"><rect x="391" y="18" width="160" height="44" rx="8" /><text x="471" y="40">review</text></g>
    <g class="node node--proc"><rect x="581" y="18" width="178" height="44" rx="8" /><text x="670" y="40">owned tasks</text></g>
    <g class="node node--ok"><rect x="300" y="120" width="160" height="44" rx="8" /><text x="380" y="142">update + retest</text></g>
  </svg>
  <figcaption>A loop, not a line: the retest is the next exercise, which brings you back to the start</figcaption>
</figure>

## Practices

| Practice | How |
|---|---|
| measure | time every stage: detect, triage, contain, restore. Without numbers you cannot say it got better |
| blameless review | write up what happened, why it made sense to the people at the time, and what to change in systems, processes and tools; never "who" |
| owned action items | each has one owner, a date and a place where progress is tracked; check them at the next review meeting |
| feed detection | take the artefacts (logs, indicators, the attacker's steps in a red-team test) and build detection rules from them; close the gaps you find |
| keep the evidence | save the logs and records of tests, especially security exercises, so you can analyse the gaps afterwards |
| judge "failed" tests too | a test that went badly is the most valuable one; ask what worked and what must change |
| prove the fix | add a repeatable check, often a purple-team test, so the same hole does not reopen |

> **Note:** keep the review for tests the same as for incidents: same template, same tracker, same follow-up. People then take the tests as seriously as the real thing.

## Three examples

| Example | What was prepared | Lesson |
|---|---|---|
| Emergency access under test | During an annual disaster exercise, engineers practised using break-glass credentials while the normal access-control service was "down". The detection team watched and confirmed the right alert fired and the access was legitimate | one drill checks reliability (can we get in?) and security (do we see it?) at once; see the Least privilege section for break-glass design |
| An industry-wide vulnerability | In 2018 two Linux kernel flaws (SegmentSmack and FragmentSmack) let a small stream of crafted packets burn a lot of CPU, which cut the traffic a service could take by roughly twentyfold. A team already had an incident-management process, a tested kernel roll-out path and a live-patching tool, so it could fix fast even in a code freeze | for a flaw that hits everyone, speed comes from rehearsed rollout paths and pre-agreed approval to break a freeze. A later case of the same kind is Log4Shell in December 2021, where the first question was "where do we use this library?" |
| A large regional disaster | A company ran a scenario of a major earthquake in its home region, covering injured staff, blocked roads, broken networks and buildings, and loss of the people who would normally take control | the hardest parts were not technical: how leadership and engineers elsewhere take over when the local team cannot, and how to reach staff when networks fail |

A fourth lesson comes from July 2024, when a faulty update from a security vendor crashed millions of Windows machines. Many organizations found that their recovery plan assumed machines could boot, and that fixing them needed hands on keyboards and recovery keys that were hard to reach. Add "our own tooling pushes a bad change to every machine" to your scenario list.

## Starting small

If this all feels large, begin with one system:

1. pick the most important system or piece of data;
2. write down how it could be lost and how you would respond to each;
3. decide how long you can do without it and who and what depends on it;
4. run one tabletop, one restore drill, fix what you found;
5. widen to the next system.

The path runs from preventing the sparks to being ready for the blaze that comes anyway.

> **Key idea:** a test is only worth what you change afterwards. Measure, review without blame, give every action an owner, update detection and plans, and retest, whether the trigger was a drill or a real incident.
