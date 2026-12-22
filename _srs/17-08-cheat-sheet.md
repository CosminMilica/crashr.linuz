---
title: "Cheat sheet"
order: 8
level: crisis-management
summary: "Crisis management on one page: triage, command, OpSec, investigation, control, communications and a full incident."
topics: ["cheat sheet"]
---

## Crisis management on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-01-triage.md %}">Triage</a></h3>
    <dl>
      <dt>three outcomes</dt><dd>false alarm, playbook job, crisis</dd>
      <dt>four questions</dt><dd>data, trust links, intact controls, commodity or targeted</dd>
      <dt>rule</dt><dd>assume the worse plausible case; stand down later</dd>
      <dt>severity</dt><dd>depends on your defences, so write thresholds down in advance</dd>
      <dt>bugs</dt><dd>run as an incident if secret (CVD), public and exploited, or extreme</dd>
      <dt>inputs</dt><dd>CISA KEV and EPSS help rank public bugs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-02-taking-command.md %}">Taking command</a></h3>
    <dl>
      <dt>first five minutes</dt><dd>breathe, list knowns and unknowns, plan</dd>
      <dt>outage vs breach</dt><dd>fix first vs investigate first</dd>
      <dt>declare</dt><dd>say "incident", name the IC, IC accepts aloud</dd>
      <dt>IC / OL</dt><dd>strategy and control / tactics and technical work</dd>
      <dt>other leads</dt><dd>comms, remediation, legal, management liaison</dd>
      <dt>small teams</dt><dd>one person, several hats, still named</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-03-quiet-response.md %}">Quiet response</a></h3>
    <dl>
      <dt>assume</dt><dd>SSO, mail, chat and managed laptops may be watched</dd>
      <dt>clean room</dt><dd>new tenant and accounts, rebuilt laptops, in person</dd>
      <dt>never</dt><dd>log in to suspect hosts, touch attacker servers, reset early</dd>
      <dt>evidence</dt><dd>agents, snapshots and read-only responder roles</dd>
      <dt>defang</dt><dd><code>hxxp://evil[dot]example[dot]com</code></dd>
      <dt>break silence</dt><dd>only for an imminent, identified risk, decided by leadership</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-04-investigating.md %}">Investigating</a></h3>
    <dl>
      <dt>evidence</dt><dd>disk, memory, carved files, logs, malware</dd>
      <dt>timeline</dt><dd>all events in UTC, relations matter</dd>
      <dt>pivot points</dt><dd>each answer opens new questions per system</dd>
      <dt>three tracks</dt><dd>forensics, reversing, hunting in a loop</dd>
      <dt>IOC</dt><dd>hash, domain, IP; prefer behaviours (ATT&amp;CK)</dd>
      <dt>stop when</dt><dd>leads dry up and you can evict in one move</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-05-keeping-control.md %}">Keeping control</a></h3>
    <dl>
      <dt>IC rule</dt><dd>steer, do not operate</dd>
      <dt>loop</dt><dd>status, blockers, fatigue, stakeholders, parallel work</dd>
      <dt>start early</dt><dd>shareable IOCs, remediation plan, comms draft, postmortem</dd>
      <dt>shifts</dt><dd>12 hours at most, including the IC</dd>
      <dt>handover</dt><dd>note-taker, status, "what would I do next 12 hours", next sync</dd>
      <dt>morale</dt><dd>eat, sleep, destress, watch burnout, lead by example</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-06-communications.md %}">Communications</a></h3>
    <dl>
      <dt>explicit</dt><dd>define "contained" and "all clear"; ask for read-back</dd>
      <dt>no hedging</dt><dd>say what is confirmed and what is not, per area</dd>
      <dt>meetings</dt><dd>leads only, agenda, note-taker, every 2 to 4 hours</dd>
      <dt>audiences</dt><dd>execs short, team full, staff need-to-know</dd>
      <dt>comms lead</dt><dd>one voice; draft with blanks, approved by legal</dd>
      <dt>clocks</dt><dd>GDPR 72 h, NIS2 24 h warning, SEC four business days</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/17-07-one-incident.md %}">Worked example</a></h3>
    <dl>
      <dt>trigger</dt><dd>unknown service account in a cloud project</dd>
      <dt>day 1</dt><dd>declare, clean room, forensics, phish found at 21:00</dd>
      <dt>night</dt><dd>handover to a second office, backdoor analysed</dd>
      <dt>day 2</dt><dd>handback, CL and RL named, miners found, no data lost</dd>
      <dt>close</dt><dd>sign-off, cleanup done at once, notes, outbrief</dd>
    </dl>
  </section>
</div>
