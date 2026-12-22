---
title: "Build or buy"
order: 1
level: trusted-ca
summary: "What a publicly trusted CA is, why almost nobody should run one, and how the build-or-buy call is made."
topics: ["certificate authority", "public trust", "build or buy", "ACME"]
takeaways:
  - "A public CA is a system where one mistake is public, permanent and hard to undo, so the rules around it are heavy."
  - "Most organizations should never build a public CA; private CAs are common and much simpler."
  - "The team built because of trust in a third party, weak vendor automation and cost at millions of certificates."
  - "Build reasons were auditability, integration with your own systems and adopting new ecosystem rules early."
  - "Today, use an ACME client or `cert-manager`, because lifetimes shrink toward 47 days and manual renewal ends."
---

## What a public CA is

A **certificate authority** (CA) signs statements of the form "this public key belongs to this name". A **publicly trusted** CA is one whose root certificate ships in the trust stores of browsers, operating systems and devices. A site that holds a certificate from such a CA is trusted by strangers' software without any setup. That is a large amount of power, so the rules around it are heavy:

| Requirement | What it means in practice |
|---|---|
| root programs | each browser and OS vendor runs its own program with its own rules; you apply to each one, and the wait is long |
| Baseline Requirements | the CA/Browser Forum rulebook: how names are validated, how keys are kept, what a certificate may contain |
| audits | independent audits of controls, procedures and physical security, repeated every year; they eat a large part of the calendar |
| transparency | every issued certificate goes into public logs (see the Keys and validation module) |
| incident reports | a mis-issued certificate must be reported in public, with a root cause and a fix |

The main lesson of the case study: **a CA is a system where one mistake is public, permanent and hard to undo.** That makes it a good example of designing for security and reliability together.

> **Note:** most organizations should never build a public CA. Private CAs (for internal services, VPNs, devices) are common and far simpler; the same design ideas apply to them, but nobody outside your company has to trust them.

## Why a big company would still build one

The book's team started by buying certificates from other CAs. Three problems made them change course:

| Problem | Why it hurt |
|---|---|
| trust in a third party | a customer-facing cloud needs strong control over how certificates are issued. CAs have been compromised before (DigiNotar, 2011, was driven out of business after its CA was abused), so "the vendor is audited" was not enough |
| automation | thousands of domains, frequent rotation, and an easy way for customers to get certificates. Vendors then had weak APIs and slow support, so requests were manual and error-prone |
| cost | at millions of certificates, running their own CA was cheaper than buying |

## Build or buy

The deciding factors were not only cost:

- **auditability**: commercial CA products rarely let you inspect the code and the supply chain of something this critical. Writing the core yourself means you know what it does
- **integration**: your own CA can use your own storage, backups, identity and access control directly
- **flexibility**: new ecosystem rules (log every certificate, new ways to prove domain control) can be adopted early instead of waiting for a vendor

They built the core and kept the option to plug in open-source and commercial parts (for example the hardware key vault).

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 194" role="img" aria-label="Decision flow. First question: must browsers and strangers trust the certificate? If no, run a private CA. If yes, second question: do you have extreme scale, control or audit needs that no vendor meets? If no, buy certificates from a public CA and automate them with ACME. If yes, build your own CA, as the case study did.">
    <defs><marker id="build-buy-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 85H215V30H260" marker-end="url(#build-buy-head)" />
    <path class="edge" d="M181 85H260" marker-end="url(#build-buy-head)" />
    <path class="edge" d="M490 85H540" marker-end="url(#build-buy-head)" />
    <path class="edge" d="M375 105V148" marker-end="url(#build-buy-head)" />
    <text class="edge-label" x="236" y="22">no</text>
    <text class="edge-label" x="240" y="77">yes</text>
    <text class="edge-label" x="515" y="77">no</text>
    <text class="edge-label" x="391" y="133">yes</text>
    <g class="node node--proc"><rect x="1" y="65" width="180" height="40" rx="8" /><text x="91" y="85">public trust?</text></g>
    <g class="node node--ok"><rect x="260" y="10" width="230" height="40" rx="8" /><text x="375" y="30">run a private CA</text></g>
    <g class="node node--proc"><rect x="260" y="65" width="230" height="40" rx="8" /><text x="375" y="85">vendors fall short?</text></g>
    <g class="node node--ok"><rect x="540" y="65" width="178" height="40" rx="8" /><text x="629" y="85">buy + ACME</text></g>
    <g class="node node--call"><rect x="260" y="150" width="230" height="36" rx="8" /><text x="375" y="168">build your own CA</text></g>
  </svg>
  <figcaption>The build branch is rare: it needs huge scale and a team that can pass the audits</figcaption>
</figure>

## What changed since 2020

- **Buying got much easier.** Let's Encrypt (free, automated, since 2015) is now the largest CA, and the **ACME** protocol (RFC 8555) is supported by many other CAs. The automation problem that pushed the book's team to build is mostly solved for everyone else: use an ACME client or `cert-manager` in Kubernetes.
- **Lifetimes are shrinking.** The CA/Browser Forum agreed in 2025 on a schedule that steps the maximum lifetime of public TLS certificates down, to 47 days by 2029. Manual renewal stops being an option; see [Certificates and TLS]({{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}) for the dates.
- **Private CAs are a product.** Cloud providers sell managed private CAs, and open-source tools such as step-ca, HashiCorp Vault's PKI engine and `cert-manager` cover internal needs. Use one of these before writing anything.

> **Key idea:** a public CA is a heavily audited, public-facing system, so buy unless you have a real reason not to; if you build, the reasons are auditability, integration and the freedom to adopt new rules early.
