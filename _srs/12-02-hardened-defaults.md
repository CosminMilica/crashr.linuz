---
title: "Hardened defaults"
order: 2
level: writing-code
summary: "How a framework can take the common web vulnerability classes out of the developer's hands, risk by risk, and what stays your job."
topics: ["OWASP", "secure by default", "misconfiguration", "frameworks"]
takeaways:
  - "A few vulnerability classes cause most bugs, and a framework can remove part or all of each one."
  - "Make unsafe things impossible by construction: parameterized queries, schema formats instead of `pickle`, XML entities off."
  - "Broken access control is hardest to automate; the framework can only ensure a rule was written for every handler."
  - "Deny by default and refuse to register a handler that has no access rule."
  - "Use one debug flag and fail the deploy if it is on in production, instead of failing the customer."
---

## A handful of classes, most of the bugs

In large codebases a small set of vulnerability classes causes most security bugs, year after year, despite training and review. The OWASP Top 10 is the usual list (the 2021 edition merged and renamed several older entries; the table keeps the classic names, so each one stays easy to find). For each entry, a framework can remove some or all of the risk, so developers have to do the right thing less often.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Your code</span><span class="stack-mode">business rules</span></div>
    <ul><li>who may see an invoice</li><li>what a discount is</li><li>which fields to log</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Framework</span><span class="stack-mode">enforced for every call</span></div>
    <ul><li>authentication</li><li>access-check hook</li><li>logging</li><li>rate limits</li><li>safe error pages</li><li>HTTPS</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Safe libraries</span><span class="stack-mode">hard to misuse</span></div>
    <ul><li>query builders</li><li>escaping templates</li><li>crypto APIs</li><li>untrusted-input parsers</li></ul>
  </div>
  <figcaption>The less your code has to remember, the fewer chances to forget. Each layer below takes a class of bugs off the layer above</figcaption>
</figure>

## Risk by risk

| Risk class | What the framework can do | Where you see it today |
|---|---|---|
| Injection | make mixing user input and code impossible by construction (next module) | parameterized queries, ORMs, query builders |
| Broken authentication | require a proven mechanism (OAuth 2.0 / OpenID Connect, passkeys) before the request reaches your code | an identity-aware proxy or middleware in front of every route |
| Cryptographic failures (sensitive data exposure) | use distinct types for secrets and card numbers that refuse to print or serialize; add transport security and key storage by default | secrets types with a redacting `String()`, ACME-issued certificates, keys in a cloud key manager rather than a config file |
| Broken access control | refuse to register a handler that has no access rule; pass the end user's identity to the backend and check there | deny-by-default routers, policy engines |
| Security misconfiguration | secure defaults, few risky switches, one flag for all debug features that your deployment checks is off in production | `DEBUG = False` in Django, `RAILS_ENV`, hardened container defaults |
| Vulnerable and outdated components | pick popular, maintained libraries; update continuously | dependency bots and software composition analysis |
| Insecure deserialization | accept untrusted data only through formats and libraries built for it | Protocol Buffers or JSON with a schema; never `pickle` or native object streams on untrusted input |
| XML external entities | parser with external entities off | most modern parsers default to off; Python `defusedxml` |
| Cross-site scripting | escape by context, enforced by types | see the next module |
| Insufficient logging and monitoring | log in the low-level library, not by hand | the logging interceptor from the last module |

Newer lists also name **server-side request forgery** (your service fetches a URL an attacker chose and reaches internal systems) and **insecure design**. Both are about design: the Design trade-offs and Resilience sections cover them better than a library can.

> **Note:** a framework does not guarantee security. It moves the effort to a small, expert-owned place and makes the rest of the code easy to review. Broken access control is the hardest to automate, because "who may do what" is specific to your application. The framework can only make sure that someone *wrote* a rule for each handler.

## One flag for debug

A single switch that turns on all debug features, with a deployment check that it is off for public users, is a small pattern with a big payoff. Stack traces, admin consoles and verbose errors help attackers if they leak. Make the safe value the default and the unsafe one a loud, single decision.

```
# fail the deploy, not the customer
if os.environ["APP_ENV"] == "production" and settings.DEBUG:
    raise SystemExit("refusing to start: DEBUG is on in production")
```

> **Key idea:** pick frameworks and libraries whose defaults are safe, and let them handle each vulnerability class they can. What is left for your code is the application-specific logic, mainly who may do what.
