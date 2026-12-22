---
title: "Feeling safe"
order: 3
level: on-call
summary: "Why stress makes people worse at incidents, and how escalation paths, playbooks and a blameless culture bring the calm back."
topics: ["stress", "escalation", "playbooks", "psychological safety"]
takeaways:
  - "Under stress people grab the first familiar explanation, so check the data for this page before reusing an old theory."
  - "Make escalation a rule by time (say 30 minutes stuck) so nobody must decide it is bad enough."
  - "When an incident grows, use roles: one commander, one person who works, one who communicates."
  - "Every paging alert gets a playbook linked in `runbook_url`, updated after each incident that taught you something."
  - "Practise with game days and shadow shifts before taking the pager."
---

A frightened on-call makes fast, wrong moves. The goal is to build things that make the careful way the easy way.

## Intuition versus procedure

Under stress, people grab the first familiar explanation. The fourth page this week looks like the last three, so you assume the same cause and stop looking. Call it confirmation bias, and expect it from yourself.

| Reflex | Safer habit |
|---|---|
| "It is the same as Tuesday" | Check the data for this page before using the old theory |
| "I will just restart it" | Say what you expect the restart to prove or fix first |
| "I can handle it alone" | Escalate by time, not pride (below) |
| "Skip the runbook, I know it" | Read it anyway: it was written when you were calm |

The book argues for deliberate over automatic thinking; the Workbook adds that psychological safety is the base for that. Fast action is good when you have data. When you do not, slow down and ask what you know ([hypothesis loop]({{ site.baseurl }}{% link _obs/13-01-hypothesis-loop.md %})).

## Three things that make on-call safe

<figure class="flow" style="--w: 690px">
  <svg viewBox="-2 -2 690 145" role="img" aria-label="Escalation ladder: on-call alone, then secondary, then the service owner team, then an incident commander when several teams are involved or the end is unknown.">
    <defs><marker id="o1203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="150" height="40" rx="8" /><text x="76" y="22">on-call alone</text></g>
    <g class="node node--proc"><rect x="191" y="1" width="150" height="40" rx="8" /><text x="266" y="22">secondary</text></g>
    <g class="node node--proc"><rect x="381" y="1" width="150" height="40" rx="8" /><text x="456" y="22">service owners</text></g>
    <g class="node node--call"><rect x="571" y="1" width="114" height="40" rx="8" /><text x="628" y="22">IC</text></g>
    <g class="node node--muted"><rect x="1" y="101" width="684" height="40" rx="8" /><text x="343" y="122">escalate early: no end in sight, many teams, or data you cannot read</text></g>
    <path class="edge" d="M151 21H191" marker-end="url(#o1203-arrow)" />
    <path class="edge" d="M341 21H381" marker-end="url(#o1203-arrow)" />
    <path class="edge" d="M531 21H571" marker-end="url(#o1203-arrow)" />
  </svg>
  <figcaption>The ladder is short and known in advance; climbing it is normal, not failure</figcaption>
</figure>

1. **Escalation paths.** Everyone can name who to call, and the rotation of the owning team is reachable around the clock. Escalate if you cannot bound how long it will take, if more than one team is involved, or if you simply are stuck for a set time (say 30 minutes). Make escalation a rule so nobody has to decide it is "bad enough".
2. **A defined incident procedure.** When it grows, use roles: one incident commander, one person who works, one who communicates ([incident roles]({{ site.baseurl }}{% link _obs/14-03-incident-roles.md %}), [taking command]({{ site.baseurl }}{% link _srs/17-02-taking-command.md %})).
3. **Blameless follow-up.** Postmortems look at events and the systems that made a mistake easy, not at people ([blameless culture]({{ site.baseurl }}{% link _obs/14-07-blameless-culture.md %})). If people fear blame, they hide mistakes and the same ones come back.

## Playbooks (runbooks)

A playbook is a short page per alert, reachable from the alert itself. It answers, in this order:

- What does this alert mean and who is hurt?
- How urgent is it, and who to escalate to?
- First checks: which dashboard, which query.
- Known mitigations: roll back, fail over, shed load.
- How to know it is fixed.

Put the link into the alert (`runbook_url` annotation, see [notification templates]({{ site.baseurl }}{% link _obs/09-05-notification-templates.md %})). The Workbook's rule: every paging alert has a playbook entry. Update it as the last step of every incident that taught you something.

## Practise before it counts

- Run game days: role-play a recent incident with a trainee on the hot seat while someone plays the system.
- Shadow before taking the pager: a new engineer follows a shift, then is primary with a backup behind them.
- Read the handoff before every shift (see [paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %})).

> **Key idea:** safety comes from structure, not courage: a short escalation ladder, one playbook per page, and a blameless culture let on-call engineers think instead of panic.
