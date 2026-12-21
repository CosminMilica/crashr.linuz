---
title: "Cheat sheet"
order: 5
level: introduction
summary: "Section 1 on one page: the framework, the four example settings and the key definitions."
topics: ["cheat sheet"]
---

## Introduction on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-01-dependable-systems.md %}">Dependable under attack</a></h3>
    <dl>
      <dt>Security engineering</dt><dd>keeping systems dependable against malice, error and mischance</dd>
      <dt>Malice</dt><dd>an opponent adapts and seeks the weak spot; random-fault thinking isn't enough</dd>
      <dt>Adversarial thinking</dt><dd>study past attacks, think like the attacker</dd>
      <dt>Security vs software</dt><dd>making sure things <em>don't</em> happen, whatever anyone tries</dd>
      <dt>Classic failures</dt><dd>protecting the wrong thing, or the right thing the wrong way</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-02-framework.md %}">The framework</a></h3>
    <dl>
      <dt>Policy</dt><dd>what you are supposed to achieve</dd>
      <dt>Mechanism</dt><dd>crypto, access control, hardware that enforce it</dd>
      <dt>Assurance</dt><dd>how far you can rely on the mechanisms</dd>
      <dt>Incentives</dt><dd>who is motivated to guard, maintain or attack</dd>
      <dt>Security theatre</dt><dd>feels safe, isn't; driven by incentives to be seen acting</dd>
      <dt>9/11 knives</dt><dd>a policy failure, not a mechanism failure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-03-bank-to-home.md %}">Bank to home</a></h3>
    <dl>
      <dt>Bank</dt><dd>insiders and fraudsters; double-entry, two-person approval, crypto</dd>
      <dt>Online banking</dt><dd>phishing, then SIM swap, then scams that make you pay</dd>
      <dt>Military</dt><dd>secrets and comms; compartments, copy up never down</dd>
      <dt>Hospital</dt><dd>safety, privacy, availability; ransomware, no standby network</dd>
      <dt>Home</dt><dd>relay theft of keyless cars, SIM swaps, cloud-dependent gadgets</dd>
      <dt>First question</dt><dd>what is protected, and from whom?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-04-vocabulary.md %}">Players and trust</a></h3>
    <dl>
      <dt>System</dt><dd>product, plus OS, apps, IT staff, users, customers (use the widest)</dd>
      <dt>Principal</dt><dd>anything that takes part: person, role, device, key, channel</dd>
      <dt>Group vs role</dt><dd>a set of principals vs functions held in turn</dd>
      <dt>Identity</dt><dd>two names refer to the same principal</dd>
      <dt>Trusted</dt><dd>its failure can break the policy</dd>
      <dt>Trustworthy</dt><dd>it won't fail</dd>
      <dt>TCB</dt><dd>all trusted parts; keep it small</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-04-vocabulary.md %}">Secrecy and integrity</a></h3>
    <dl>
      <dt>Secrecy</dt><dd>a mechanism limits who can access the data</dd>
      <dt>Confidentiality</dt><dd>a duty to keep others' secrets</dd>
      <dt>Privacy</dt><dd>a person's right over their own data and space</dd>
      <dt>Metadata</dt><dd>who talked to whom leaks even when content is encrypted</dd>
      <dt>Authenticity</dt><dd>integrity plus freshness (not a replay)</dd>
      <dt>Integrity</dt><dd>not altered</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/01-04-vocabulary.md %}">Failures and policy</a></h3>
    <dl>
      <dt>Hack</dt><dd>allowed by the rules, unwanted by the designers</dd>
      <dt>Vulnerability</dt><dd>a weakness that, with a threat, can cause failure</dd>
      <dt>Exploit</dt><dd>the code or technique an attack uses</dd>
      <dt>Security failure</dt><dd>a breach of the security policy</dd>
      <dt>Security policy</dt><dd>short statement of the protection strategy</dd>
      <dt>Security target</dt><dd>how one product implements it; safety's twin: the safety case</dd>
    </dl>
  </section>
</div>
