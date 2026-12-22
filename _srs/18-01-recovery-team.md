---
title: "Recovery team"
order: 1
level: recovery-aftermath
summary: "Why recovery is its own workstream, who staffs it, how it stays in step with the investigation, and where its notes live so the attacker cannot read them."
topics: ["remediation lead", "parallel teams", "out-of-band comms", "incident timeline"]
takeaways:
  - "Investigation asks what the attacker did; recovery removes them and repairs the damage, so give them different people."
  - "The best recovery engineers are the ones who run the system daily, because only they know what known good looks like."
  - "A remediation lead builds the plan, gathers skills, absorbs new findings and reports to the commander."
  - "Plan in a clean tenant or even on paper, because the attacker may read your mail, chat and tickets."
  - "Never act with no plan, and start the postmortem and long-term fixes as soon as recovery ends."
---

## Recovery is not investigation

A security incident has two jobs that look alike from far away. **Investigation** asks what the attacker did. **Recovery** removes the attacker, repairs the damage and makes the next attempt harder. Give them different people:

- Investigation is slow, detailed work. By the time recovery can start, those people are tired.
- Recovery often starts while the investigation is still running, so both must work at once and pass facts to each other.
- The skills differ. The best recovery engineers are not forensic experts. They are the people who build and run the system every day, because only they know what "known good" looks like for it.

Security specialists still join, for a specific job such as reading malware or judging whether a patch really closes a hole. The ordinary engineers do the restoring.

## The remediation lead

The incident commander (see the Crisis management section for the incident roles) names a **remediation lead** as soon as there is enough to plan. The lead:

1. builds the recovery plan and checklists with the incident commander, so recovery matches what the investigation has learned;
2. gathers people with the right skills: SRE, developers, sysadmins, help desk, plus security staff;
3. hears every new finding quickly and reshapes the plan;
4. reports progress back to the commander.

Size the team to the incident. For one infected laptop it is a single person. For a deep intrusion it is most of the company. A small organisation can borrow the roles: a contractor can rebuild a server, and one person can wear two hats if they write it down.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 230" role="img" aria-label="The incident commander sits on top. Below are two parallel teams: the investigation team and the recovery team led by the remediation lead. Arrows run both ways between them: findings go to recovery, and recovery plans go back to investigation to be confirmed. Both write into a shared notes store kept outside the attacker's reach.">
    <defs><marker id="team-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M310 62L180 108" marker-end="url(#team-head)" />
    <path class="edge" d="M410 62L540 108" marker-end="url(#team-head)" />
    <path class="edge" d="M242 130H478" marker-end="url(#team-head)" />
    <path class="edge" d="M478 152H242" marker-end="url(#team-head)" />
    <path class="edge" d="M140 172V190" />
    <path class="edge" d="M580 172V190" />
    <text class="edge-label" x="360" y="122">findings</text>
    <text class="edge-label" x="360" y="174">will it work?</text>
    <g class="node node--call"><rect x="260" y="22" width="200" height="40" rx="8" /><text x="360" y="42">incident commander</text></g>
    <g class="node node--proc"><rect x="40" y="110" width="200" height="60" rx="8" /><text x="140" y="130">investigation</text><text x="140" y="152">what happened?</text></g>
    <g class="node node--ok"><rect x="480" y="110" width="200" height="60" rx="8" /><text x="580" y="130">recovery</text><text x="580" y="152">remediation lead</text></g>
    <g class="node node--muted"><rect x="40" y="192" width="640" height="34" rx="8" /><text x="360" y="209">notes and checklists: outside attacker reach</text></g>
  </svg>
  <figcaption>Two teams run side by side, swap facts constantly, and keep one shared record the attacker cannot see</figcaption>
</figure>

## Keep the plan where the attacker cannot see it

A good attacker reads your email, chat, tickets, calendars and code reviews. If the recovery team plans in those tools, the attacker learns the plan and moves first. So for any serious intrusion:

- **Assume the usual tools are watched** until the investigation says otherwise. Use a fresh chat or mail tenant, set up from clean devices, for responders only.
- **Start low-tech** if you must: paper, whiteboards, a clean laptop with a plain document. Move to an independent hosted service once you trust the responders' machines.
- **Share the plan in real time** with the whole team. A checklist only the lead can read is a bottleneck.
- **Write down everything you do** during the recovery, with a dedicated note taker if possible. When a step goes wrong, the trail is how you undo it.
- Keep the raw incident notes, the recovery checklists and new runbooks together: they become the postmortem later.

> **Note:** the book was written when "out of the attacker's reach" often meant a separate set of cheap laptops. Today the same idea means a separate identity tenant or chat workspace plus fresh, managed devices. The principle is unchanged: your coordination tools must not depend on the thing that was compromised.

## When does recovery start?

It depends on the incident:

| Situation | Timing |
|---|---|
| a flood is taking the service down | recover at once; the attacker is not hiding |
| a single infected machine | recover after a quick look at how it got in |
| an attacker with deep, unknown access | plan early, but act only when you understand what they did |

Planning and execution overlap, because the plan changes as findings arrive. What you must not do is act with no plan. Equally, start the "after" work (postmortem, long-term fixes) straight away when the recovery ends. The longer you wait, the more details you forget and the more the big fixes slip.

> **Key idea:** treat recovery as a separate, parallel workstream run by the people who know the system, led by a remediation lead who trades findings with the investigation, and kept in tools the attacker cannot read.
