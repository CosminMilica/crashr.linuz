---
title: "Worked example"
order: 7
level: crisis-management
summary: "One incident from noon to the next afternoon: an unknown cloud service account, a handover to another office, a coin-mining finish and a clean closure."
topics: ["case walkthrough", "handover", "cloud credentials", "closure"]
takeaways:
  - "A small team can run the full process: assume the worst on triage, declare, and move to a clean room before telling executives."
  - "Stolen credentials were the intrusion here: saved cloud keys in a shell history opened the cloud without staying on the laptop."
  - "The commander handed over after 12 hours, and London analysed the backdoor overnight."
  - "Writing and cleanup ran in parallel: a writer drafted communications while a sysadmin listed the affected resources."
  - "Wipe and rebuild the workstation instead of hunting persistence, and decide on keeping attacker VMs as evidence before deleting."
---

## The story

An engineer notices a service account they do not recognise in a cloud project they have never seen. At noon they report it. The security team looks and decides that someone's account has probably been taken over. This is a small company with a small security team. The walkthrough shows each earlier module in action.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 179" role="img" aria-label="Timeline in eight steps. Noon: an odd account is reported. Triage assumes the worst. The IC declares an incident and moves to a clean channel. At 17:00 the team is given four more hours of analysis. At 21:00 the phishing entry point is found. The incident is handed to the London office for the night. At 09:00 it is handed back. In the afternoon the leads run out, the remediation plan is executed and the incident is closed.">
    <defs><marker id="one-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 38H197" marker-end="url(#one-head)" />
    <path class="edge" d="M367 38H393" marker-end="url(#one-head)" />
    <path class="edge" d="M563 38H589" marker-end="url(#one-head)" />
    <path class="edge" d="M674 66V104" marker-end="url(#one-head)" />
    <path class="edge" d="M589 132H563" marker-end="url(#one-head)" />
    <path class="edge" d="M393 132H367" marker-end="url(#one-head)" />
    <path class="edge" d="M197 132H171" marker-end="url(#one-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="56" rx="8" /><text x="86" y="29">noon</text><text x="86" y="49">odd account</text></g>
    <g class="node node--proc"><rect x="197" y="10" width="170" height="56" rx="8" /><text x="282" y="29">triage</text><text x="282" y="49">assume worst</text></g>
    <g class="node node--call"><rect x="393" y="10" width="170" height="56" rx="8" /><text x="478" y="29">declare</text><text x="478" y="49">IC, clean room</text></g>
    <g class="node node--proc"><rect x="589" y="10" width="170" height="56" rx="8" /><text x="674" y="29">17:00</text><text x="674" y="49">4 h to analyse</text></g>
    <g class="node node--proc"><rect x="589" y="104" width="170" height="56" rx="8" /><text x="674" y="123">21:00</text><text x="674" y="143">phish found</text></g>
    <g class="node node--call"><rect x="393" y="104" width="170" height="56" rx="8" /><text x="478" y="123">handover</text><text x="478" y="143">to London IC</text></g>
    <g class="node node--call"><rect x="197" y="104" width="170" height="56" rx="8" /><text x="282" y="123">09:00 next</text><text x="282" y="143">handback</text></g>
    <g class="node node--ok"><rect x="1" y="104" width="170" height="56" rx="8" /><text x="86" y="123">afternoon</text><text x="86" y="143">close, outbrief</text></g>
  </svg>
  <figcaption>Just over a day from first report to closure, with two ICs and one clean handover</figcaption>
</figure>

## Step by step

| Step | What happened | Lesson from |
|---|---|---|
| **Triage** | worst-case assumption: the account is compromised, and an attacker with privileged cloud access is serious, so declare | Triage |
| **Declare** | the responder tells the security team: incident, I am IC, I need more people | Taking command |
| **Clean room** | executives and legal must be told, but mail may be watched. The plan: use a company card to open a separate cloud workspace not tied to the company, new accounts for each person, freshly rebuilt laptops, and the first discussions in a meeting room | Quiet response |
| **Ops lead** | the IC picks the engineer with forensics experience. The OL collects cloud logs around the time the key was added, and finds it was created by the engineer's account while they were away | Investigating |
| **Widen** | the OL pulls system logs and the laptop and workstation images. With few analysts, system administrators who know their systems are briefed over a phone call (not mail) and asked for every log mentioning that account | Investigating |
| **Fatigue plan** | by 17:00 the IC knows the day will not be enough, gives the team four hours of focused analysis, and keeps leadership and legal updated in the meantime | Keeping control |
| **Finding** | at the 21:00 sync: the entry point was a well-crafted phishing mail that got the engineer to run a command which downloaded a backdoor | Investigating |
| **Handover** | after 12 hours at work, the IC hands to a senior engineer in the London office. Team documents for an hour, the outgoing IC briefs, ownership of documents transfers, the new IC acknowledges until 09:00 | Keeping control |
| **Handback** | overnight London analysed the backdoor. The attacker used shell history to find saved cloud credentials, added their own service account key, then went straight to the cloud APIs: uploaded an image, launched dozens of VMs in a new project. Only the known malicious credentials were unverifiable across all projects | Investigating |
| **Parallelize** | a good writer becomes the CL and drafts a blog post with legal; a sysadmin becomes the RL and lists every affected resource with a cleanup proposal | Keeping control, Communications |
| **Closure** | no production data touched; the VMs were coin miners. Leads run out of leads, legal and leadership approve closure, the team runs the plan at once and thoroughly, then writes postmortem notes and holds an outbrief | Investigating |

## Things worth noticing

- **Credentials and tokens were the intrusion.** The attacker never needed to stay on the laptop: saved cloud keys in a shell history opened the cloud. Today you would add short-lived federated credentials, no long-lived keys on laptops and detection for new service-account keys; see the container course's [workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}) for the mechanism.
- **Cleanup of the user is cheap and certain.** The RL copies the engineer's data and then rebuilds the workstation, even though nothing proves it is dirty. Wiping beats hunting for persistence you have not found.
- **The attacker's VMs can be evidence.** Delete them or snapshot and keep them if you may report the case later. Decide before deleting.
- **Closure needs sign-off.** Legal and leadership agree it is over, the outbrief lets everyone say what went wrong and what went right, and the last handover tells the other office it is finished.

How the actual cleanup is planned and carried out, and what the postmortem should contain, are covered in the Recovery & aftermath section.

> **Key idea:** a real incident is the earlier modules played together: triage and declare, move to a clean channel, investigate with an ops lead, hand over before people burn out, brief each audience through one writer, and close with explicit sign-off.
