---
title: "Cheat sheet"
order: 5
level: trusted-ca
summary: "Section 11 on one page: build or buy, zones, hardening, keys and validation."
topics: ["cheat sheet"]
---

## A trusted CA on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/11-01-build-or-buy.md %}">Build or buy</a></h3>
    <dl>
      <dt>public CA</dt><dd>root in browser and OS trust stores; audited yearly</dd>
      <dt>default</dt><dd>buy certificates; automate with ACME or <code>cert-manager</code></dd>
      <dt>private CA</dt><dd>managed cloud CA, step-ca or Vault PKI, not custom code</dd>
      <dt>build only if</dt><dd>vendors fail on scale, auditability or control</dd>
      <dt>lifetimes</dt><dd>shrinking toward 47 days: manual renewal will not survive</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/11-02-two-zones.md %}">Two zones</a></h3>
    <dl>
      <dt>layers</dt><dd>parse, registration policy, sign: small services each</dd>
      <dt>zones</dt><dd>untrusted input apart from critical operations</dd>
      <dt>language</dt><dd>memory-safe for parsers of hostile input</dd>
      <dt>differential</dt><dd>parse twice with two implementations; stop on mismatch</dd>
      <dt>small profile</dt><dd>support only the certificates you really need</dd>
      <dt>central ACLs</dt><dd>one place, so no endpoint ships without one</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/11-03-hardening.md %}">Hardening</a></h3>
    <dl>
      <dt>dependencies</dt><dd>review, patch upstream, report to vendors</dd>
      <dt>sandbox</dt><dd>box third-party code in, validate its output again</dd>
      <dt>negative tests</dt><dd>bad requests must fail, and alarms must fire</dd>
      <dt>probes</dt><dd>run good and bad cases against production every few minutes</dd>
      <dt>fuzz</dt><dd>aim at parsers; new libraries have had less scrutiny</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/11-04-keys-and-validation.md %}">Keys &amp; validation</a></h3>
    <dl>
      <dt>offline root</dt><dd>vault, two-person ceremony, rare use</dd>
      <dt>intermediates</dt><dd>online, replaceable, do the daily signing</dd>
      <dt>spare roots</dt><dd>distribute years ahead: recovery is slow</dd>
      <dt>no human in issuance</dt><dd>automate, then test the automation</dd>
      <dt>lint twice</dt><dd>before and after signing</dd>
      <dt>CT and logs</dt><dd>public log plus an independent internal log</dd>
    </dl>
  </section>
</div>
