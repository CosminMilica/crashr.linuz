---
title: "Cheat sheet"
order: 7
level: distributed-systems
summary: "Section 7 on one page: races and revocation, deadlock and time, failure models, redundancy and DDoS, naming and identity."
topics: ["cheat sheet"]
---

## Distributed systems on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-01-stale-state.md %}">Stale state</a></h3>
    <dl>
      <dt>TOCTTOU</dt><dd>check, the world changes, then use: make check and use one atomic step</dd>
      <dt>Limit-overrun race</dt><dd>parallel requests all pass "unused" before any marks it used; use conditional updates, idempotency keys</dd>
      <dt>Revocation</dt><dd>spreading fresh state is costly; tier the checks or use short-lived credentials</dd>
      <dt>Callback</dt><dd>source notifies relying parties of changes; costs the issuer and leaks where you go</dd>
      <dt>Centralization</dt><dd>cheaper, but one breach (DigiNotar) hits all; Certificate Transparency makes misissuance visible</dd>
      <dt>Order of updates</dt><dd>no general fix: batch, real time, hybrid, or reconcile later</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}">Deadlock &amp; time</a></h3>
    <dl>
      <dt>Deadlock</dt><dd>a cycle of "holds" and "waits for"; fix with lock order, leases, fencing tokens</dd>
      <dt>Catch-22</dt><dd>a deadlock in a process; software leaves no human to fudge it</dd>
      <dt>ACID</dt><dd>atomic, consistent, isolated, durable</dd>
      <dt>Convergence</dt><dd>if updates stopped, all copies would agree; timestamps, versions, append-only</dd>
      <dt>Finality vs recovery</dt><dd>reversible payments heal fraud; final ones are fast and attract it</dd>
      <dt>Secure time</dt><dd>Kerberos, certificates and codes trust the clock; use several sources, NTS, Roughtime</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-03-failure-models.md %}">Failure models</a></h3>
    <dl>
      <dt>Fault → error → failure</dt><dd>defect, wrong state, wrong behaviour</dd>
      <dt>Availability</dt><dd>about MTBF / (MTBF + MTTR); most of the real security budget</dd>
      <dt>Crash faults</dt><dd>2f + 1 replicas (Paxos, Raft)</dd>
      <dt>Byzantine faults</dt><dd>parts lie: n ≥ 3t + 1, or sign every message</dd>
      <dt>Fail-stop</dt><dd>a part that stops beats one that answers wrongly</dd>
      <dt>Redundancy costs</dt><dd>complexity, more copies to steal, harder deletion</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %}">Redundancy &amp; DDoS</a></h3>
    <dl>
      <dt>Levels</dt><dd>hardware, process group, backup, fallback: each stops different things</dd>
      <dt>Backup ≠ fallback</dt><dd>restore the same system vs work a weaker way</dd>
      <dt>Ransomware</dt><dd>keep offline or immutable copies; test restores</dd>
      <dt>Common mode</dt><dd>one shared dependency fails every replica (CrowdStrike 2024)</dd>
      <dt>Amplification</dt><dd>spoofed small requests, big replies from open DNS, NTP, memcached</dd>
      <dt>Forced fallback</dt><dd>break the strong path to use the weak one; you're as strong as your weakest fallback</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-05-naming-rules.md %}">Naming rules</a></h3>
    <dl>
      <dt>Rendezvous</dt><dd>export a name somewhere, import it by looking it up (DNS)</dd>
      <dt>DNS defences</dt><dd>DNSSEC signs answers; DoT / DoH encrypt the client hop</dd>
      <dt>Link only what's shared</dt><dd>every link lets an attack on one system hit another</dd>
      <dt>SIM swap</dt><dd>SMS codes make the bank depend on the carrier; prefer passkeys</dd>
      <dt>Names become passwords</dt><dd>SSN, ID numbers, "anyone with the link"</dd>
      <dt>Bind late</dt><dd>but know who resolves the name and how it's updated</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/07-06-names-and-identity.md %}">Names &amp; identity</a></h3>
    <dl>
      <dt>Zooko's triangle</dt><dd>unique, decentralized, meaningful: pick two</dd>
      <dt>Identity</dt><dd>a claim that two names mean one principal; attackers hit the weakest link</dd>
      <dt>Pre-issue fraud</dt><dd>real documents in the names of people who never applied, or the dead</dd>
      <dt>Service ID ≠ legal ID</dt><dd>names change across cultures, laws and lifetimes</dd>
      <dt>Roles</dt><dd>Alice as admin and Alice as gamer are different principals</dd>
      <dt>Workload identity</dt><dd>short-lived SPIFFE or cloud IAM credentials instead of static keys</dd>
    </dl>
  </section>
</div>
