---
title: "Cheat sheet"
order: 9
level: recovery-aftermath
summary: "Recovery and aftermath on one page: the team, scoping questions, checklists and debt, quarantine and rebuild, clean data, secret rotation, postmortem and the three examples."
topics: ["cheat sheet"]
---

## Recovery and aftermath on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-01-recovery-team.md %}">Recovery team</a></h3>
    <dl>
      <dt>separate teams</dt><dd>investigation finds out, recovery fixes; they run in parallel</dd>
      <dt>remediation lead</dt><dd>named by the incident commander; owns the plan and the checklists</dd>
      <dt>who recovers</dt><dd>the people who run the system daily, plus specialists</dd>
      <dt>out of reach</dt><dd>plan and chat in tools the attacker cannot read</dd>
      <dt>notes</dt><dd>write down every step; the trail is your undo</dd>
      <dt>timing</dt><dd>plan early, act when you understand; start the follow-up the day it ends</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-02-scoping.md %}">Scoping</a></h3>
    <dl>
      <dt>scope</dt><dd>affected assets plus everything they trusted or configured</dd>
      <dt>attacker reaction</dt><dd>there is a human watching; know their access before ejecting</dd>
      <dt>early eject</dt><dd>only if they are stealing or destroying; plan the next moves</dd>
      <dt>tooling</dt><dd>is the config server, restore tool or build system itself tainted?</dd>
      <dt>variants</dt><dd>same flaw elsewhere, same class of bug, same category of risk</dd>
      <dt>reintroduction</dt><dd>old images, snapshots, repos and backups can bring the hole back</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-03-plan-and-debt.md %}">Plan &amp; debt</a></h3>
    <dl>
      <dt>checklist line</dt><dd>task, owner skill, exact command, done-when, undo</dd>
      <dt>parallel</dt><dd>mark dependencies; run independent lines together</dd>
      <dt>shortcut</dt><dd>bypassing review leaves live and source out of sync</dd>
      <dt>tag it</dt><dd>owner, date, comment or ticket link saying temporary</dd>
      <dt>removal proof</dt><dd>write the test that shows it is safe to delete</dd>
      <dt>forgotten risk</dt><dd>the two-week quarantine that lasts six months</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-04-quarantine-and-rebuild.md %}">Quarantine &amp; rebuild</a></h3>
    <dl>
      <dt>levels</dt><dd>file, host, network, cloud account, cluster node</dd>
      <dt>evidence</dt><dd>snapshot before you wipe</dd>
      <dt>mark them</dt><dd>sticker or tag, inventory list, alert if one reappears</dd>
      <dt>rebuild</dt><dd>reinstall from a known-good image instead of cleaning</dd>
      <dt>firmware</dt><dd>deep implants may need a reflash or new hardware</dd>
      <dt>make it routine</dt><dd>images and config as code, replaceable machines</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-05-clean-data.md %}">Clean data</a></h3>
    <dl>
      <dt>known good</dt><dd>fresh from the origin, checksum or signature checked</dd>
      <dt>risk window</dt><dd>find the start; trust only sources older than it</dd>
      <dt>provenance</dt><dd>which builds, where deployed: a query, not a hunt</dd>
      <dt>restore point</dt><dd>older than the compromise; look for an inflection in metrics</dd>
      <dt>immutable backup</dt><dd>one copy production credentials cannot touch</dd>
      <dt>defaults</dt><dd>leave restore tool safety flags alone mid-incident</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-06-rotating-secrets.md %}">Rotating secrets</a></h3>
    <dl>
      <dt>order</dt><dd>cut access, admins and known-bad, service secrets, everyone</dd>
      <dt>revoke</dt><dd>sessions, refresh tokens and API tokens, not only passwords</dd>
      <dt>keys</dt><dd>rotate TLS and data keys that lived on a reachable host</dd>
      <dt>hiding places</dt><dd>repos, CI variables, wikis, chat history</dd>
      <dt>watch</dt><dd>failed logins with retired credentials</dd>
      <dt>long term</dt><dd>passkeys or hardware keys, short-lived credentials</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-07-postmortem.md %}">Postmortem</a></h3>
    <dl>
      <dt>blameless</dt><dd>facts and system causes, not culprits</dd>
      <dt>ask</dt><dd>cause, prevention, detection time, data, tools, bypasses, debt</dd>
      <dt>items</dt><dd>owner, size and date on each one</dd>
      <dt>quick wins</dt><dd>MFA, faster patching, intake process, remove temp fixes</dd>
      <dt>long term</dt><dd>team, identity, build path, internal encryption</dd>
      <dt>quiet period</dt><dd>the time to prepare for the next incident</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/18-08-three-recoveries.md %}">Three recoveries</a></h3>
    <dl>
      <dt>exploited VMs</dt><dd>patch image, isolate, redeploy, rotate, hunt variants</dd>
      <dt>mass phishing</dt><dd>protect neighbours first, then cut email, then clean up</dd>
      <dt>deep intrusion</dt><dd>one team and checklist per problem, run in parallel</dd>
      <dt>common</dt><dd>scope, order, trade-off, long-term lesson</dd>
    </dl>
  </section>
</div>
