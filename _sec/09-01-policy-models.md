---
title: "Policy models"
order: 1
level: multilevel-security
summary: "What a security policy really is, why most corporate policies are useless, and the three documents engineers use instead: policy model, security target, protection profile."
topics: ["security policy", "policy model", "security target", "protection profile"]
takeaways:
  - "Multilevel security (MLS) keeps data at different classifications from people without enough clearance; its ideas live on in MAC."
  - "A security policy says what protection must achieve, precisely enough to build and test against."
  - "\"Need-to-know\" without saying who decides is a platitude, not a policy."
  - "A policy model is a page of properties, a security target covers one product, a protection profile is product-independent."
---

## One big idea

This section is about **multilevel security** (MLS): the policy that military and intelligence systems use to keep information at different **classifications** (Confidential, Secret, Top Secret) away from people without a high enough **clearance**. Today the same idea is often called **information flow control** (IFC).

You may never build a system for a government. MLS is still worth learning:

| Reason | Why it matters to you |
|---|---|
| it was studied to death | the US Department of Defense funded MLS research from about 1980 to about 2005, so its side effects are well understood |
| its mechanisms are everywhere | the mandatory access control built for it now protects Android, iOS, Windows and SELinux systems against malware |
| integrity reuses it | safety-critical systems use **safety integrity levels**, the same ladder turned upside down |

The book borrows an old line: the fox knows many little things, the hedgehog one big thing. Most security engineering is fox work, many small specific problems. MLS is the hedgehog: one policy, pushed as far as it goes.

## Policy before mechanism

When you can design top-down, the chain is short:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 116" role="img" aria-label="A threat model, the bad outcomes to avoid, drives the security policy, what the protection must achieve. The policy drives the mechanisms, how the system achieves it. The policy is the step most often skipped.">
    <defs><marker id="polmod-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 40H268" marker-end="url(#polmod-head)" />
    <path class="edge" d="M491 40H548" marker-end="url(#polmod-head)" />
    <text class="edge-label" x="240" y="30">drives</text>
    <text class="edge-label" x="520" y="30">drives</text>
    <path class="edge" d="M380 72V88" />
    <text class="edge-label" x="380" y="106">the step most often skipped</text>
    <g class="node node--muted"><rect x="1" y="10" width="210" height="60" rx="8" /><text x="106" y="30">threat model</text><text x="106" y="52">bad outcomes</text></g>
    <g class="node node--call"><rect x="270" y="10" width="220" height="60" rx="8" /><text x="380" y="30">security policy</text><text x="380" y="52">what to achieve</text></g>
    <g class="node node--proc"><rect x="550" y="10" width="208" height="60" rx="8" /><text x="654" y="30">mechanisms</text><text x="654" y="52">how</text></g>
  </svg>
  <figcaption>The policy plays the role for protection that the specification plays for features</figcaption>
</figure>

A **security policy** is a short, clear document that says what the protection mechanisms must achieve, usually as statements about who may access which data. Like a specification, its main job is to **communicate**: designers build to it, and evaluators check against it.

## Platitudes are not a policy

Many companies call something like this a security policy:

```
1. This policy is approved by Management.
2. All staff shall obey this security policy.
3. Data shall be available only to those with a "need-to-know".
4. All breaches of this policy shall be reported at once to Security.
```

It sounds firm and tells an engineer nothing:

| Line | What is wrong |
|---|---|
| 3, "need-to-know" | dodges the real question: who decides who needs to know, and how? |
| 1, approval | a statement about the policy, mixed into the policy |
| 2, "shall obey" | an implied mechanism. Does the system enforce it, or are staff on their honour? |
| 4, reporting | who detects a breach, and whose duty is it to report? |

The book calls this political language: vague enough for every faction to read its own wishes into it.

## Three precise documents

Because "security policy" gets abused, engineers use sharper terms:

| Term | What it is | Used for |
|---|---|---|
| **security policy model** | the protection properties the system must have, in a page or less | agreeing goals with a whole community or a customer's top management; formal proofs |
| **security target** | the protection a specific product provides, mapped to control objectives | testing and evaluating that product |
| **protection profile** | a security target written independently of any product | comparing products under the **Common Criteria** |

The Common Criteria (ISO/IEC 15408, revised as CC:2022) is the international scheme for evaluating security products; many governments recognise each other's evaluations under it. The book covers it in a later chapter on assurance.

Usually you don't invent a policy model from scratch. You pick an existing one, such as MLS, and turn it into a security target. The next modules show the classic model and how it fared in real systems.

> **Key idea:** a security policy says what protection must achieve, precisely enough to build and test against. "Need-to-know" without saying who decides is not a policy; a one-page policy model, a product's security target and a reusable protection profile are.
