---
title: "The review loop"
order: 2
level: code-review
summary: "From pull request to merge: who does what, how to give and receive comments, and why speed matters more than perfection."
topics: ["pull request", "LGTM", "review etiquette", "latency"]
takeaways:
  - "The loop is self-review, open the PR, CI runs, reviewers comment, you fix and push, then approve and merge."
  - "Review the whole change in one pass, and label comments as blocking or not, such as `issue (blocking):` or `nitpick:`."
  - "Treat every comment as a to-do: fix it, or answer why not; never leave one silent."
  - "If a thread goes back and forth, talk for five minutes and write the outcome in the PR."
  - "Aim for a first response within about one working day; slow review pushes people toward big batches."
---

## The loop

Every hosting service has the same loop. Google calls the unit a *change* and the tool Critique (a custom tool; the idea outside Google is the **pull request** on GitHub or the **merge request** on GitLab, or a Gerrit change).

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="Review loop. The author opens a pull request, checks run automatically, then reviewers read it. If reviewers ask for changes the author pushes fixes and the checks run again. When reviewers approve and the checks are green, the change is merged.">
    <defs><marker id="loop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H231" marker-end="url(#loop-head)" />
    <path class="edge" d="M411 50H471" marker-end="url(#loop-head)" />
    <path class="edge" d="M511 70V115H351V150" marker-end="url(#loop-head)" />
    <path class="edge" d="M291 150V70" marker-end="url(#loop-head)" />
    <path class="edge" d="M591 70V150" marker-end="url(#loop-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="170" height="40" rx="8" /><text x="86" y="50">open PR</text></g>
    <g class="node node--call"><rect x="231" y="30" width="180" height="40" rx="8" /><text x="321" y="50">CI checks</text></g>
    <g class="node node--proc"><rect x="471" y="30" width="220" height="40" rx="8" /><text x="581" y="50">reviewers read</text></g>
    <g class="node node--proc"><rect x="231" y="150" width="180" height="40" rx="8" /><text x="321" y="170">push fixes</text></g>
    <g class="node node--ok"><rect x="471" y="150" width="220" height="40" rx="8" /><text x="581" y="170">merge</text></g>
    <text class="edge-label" x="425" y="103">changes asked</text>
    <text class="edge-label" x="250" y="115">re-run</text>
    <text class="edge-label" x="640" y="115">approved</text>
  </svg>
  <figcaption>Comment, fix, push, repeat, until approved and green</figcaption>
</figure>

1. The author **self-reviews** the diff first, in the tool, as a reviewer would see it. Many problems (debug prints, a forgotten file, a vague title) disappear here.
2. The author opens the PR with a good description (next module covers size and descriptions). A **draft** PR says "not ready for review yet, but CI can run".
3. CI runs the checks. A reviewer should not spend time on a red build.
4. Reviewers comment on lines. Some comments need a change, some are just information.
5. The author replies and pushes new commits. Repeat steps 3 to 5.
6. A reviewer approves (**LGTM**, "looks good to me", or GitHub's *Approve*). When the checks are green and the rules are met, the change merges.

## Giving a review

| Do | Why |
|---|---|
| Read the description and the tests first | you learn the intent before you judge the code |
| Review the whole change in **one pass** | drip-feeding new points after each round makes authors miserable |
| Say what you want, and mark how much you want it | "blocking" vs "take it or leave it" saves a round trip |
| Ask a question before you assume a mistake | there may be a reason you cannot see |
| Prefer the author's approach when two are equally good | the reviewer's taste is not a defect |
| Approve a change that makes the codebase better, even if not perfect | waiting for perfection stalls everyone |
| Treat "I do not understand this" as a finding | if you cannot follow it, the next reader cannot either |

A small convention helps: start the comment with a label. The *Conventional Comments* style uses words such as `question:`, `suggestion:`, `issue:` and `nitpick:`, with `(blocking)` or `(non-blocking)` as a decoration. A reviewer on GitHub can also post a ready-to-apply edit with a GitHub "suggestion" block (a code fence whose language is `suggestion`), and the author applies it with one click.

```
issue (blocking): this loop retries forever when the server returns 429.
Can we cap it at 5 attempts and add a test for the cap?

nitpick (non-blocking): `cnt` could be `retry_count`.
```

> **Note:** a nitpick is allowed, but a review that is nothing but nitpicks is a sign that a formatter or a linter is missing. Automate it (see "Checks and bots").

## Receiving a review

- Treat every comment as a to-do: **fix it, or answer why not.** Do not leave one silent.
- You may disagree. Say why, offer an alternative and ask for another look ("PTAL", please take another look).
- Do not mark a thread resolved until the reviewer is satisfied, or the reviewer resolves it.
- You are not your code. The change is the team's from the moment it merges.
- If a long thread goes back and forth, stop typing and talk for five minutes, then write the outcome in the PR for the record.
- Update the description when the plan changes during review. It is the record.

## Speed is a feature

A review is a queue, and the time an author waits for a first response is dead time. Waiting is expensive: the author switches to something else, loses context, stacks more work on the unmerged change and gets more merge conflicts.

| Habit | Target |
|---|---|
| First response | within about one working day; a short "seen it, will review tomorrow" counts |
| Small changes | reviewed in minutes, so they can be fixed and merged the same day |
| Review before new work | check your review queue before you start a new task, as part of the morning |
| Measure | *time to first review* and *time to merge* per team: if they grow, the process is the bottleneck |

The same logic is why a blocking review that takes days is more dangerous than a slightly imperfect change that merges today: slow review encourages big batches, and big batches are harder to review. Small changes break that circle (next module).

> **Key idea:** the review loop is comment, fix, push, repeat; keep it fast and civil, mark how serious each comment is, answer every one, and never let a change wait days for a first look.
