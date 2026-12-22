---
title: "Grading HSMs"
order: 3
level: tamper-resistance
summary: "IBM's three classes of attacker, the four FIPS 140 security levels and the gap between 3 and 4, why critics wanted ISO 19790, and FIPS 140-3, Common Criteria and EUCC today."
topics: ["FIPS 140-3", "attacker classes", "certification", "EUCC"]
takeaways:
  - "IBM graded attackers as clever outsiders, knowledgeable insiders and funded organisations, but class 1 now rents class 3 gear."
  - "FIPS 140 levels: 1 no physical protection, 2 tamper evidence, 3 detection and response, 4 a full envelope; 3 to 4 is a huge jump."
  - "FIPS 140-3 points to ISO/IEC 19790, and FIPS 140-2 certificates went historical on 21 September 2026, so check version and status."
  - "A certificate covers a defined boundary only: the 4758 was level 4 yet leaked keys via its API, and ROCA hit certified chips."
---

## Three classes of attacker

When IBM launched the 4753 HSM in 1991, it sorted attackers into three classes. The scheme is still widely quoted:

| Class | Who | Knowledge | Tools | Typical behaviour |
|---|---|---|---|---|
| 1. **clever outsiders** | bright individuals | little about this system | moderately sophisticated | exploit an existing weakness rather than create one |
| 2. **knowledgeable insiders** | trained specialists | parts of the system, access to most of it | often highly sophisticated | analyse the design in depth |
| 3. **funded organisations** | teams of complementary specialists | in-depth analysis | the most advanced | design new attacks, may hire class 2 people |

A typical microcontroller aims to stop class 1, the 4753 aimed at class 2, and the 4758 was certified against class 3.

The book calls the scheme dated. Class 1 attackers now **rent** class 3 equipment by the hour, and class 3 is no longer just national labs: it includes commercial competitors and university teams. The author's own lab mixed maths, physics, software and banking skills, and manufacturers sometimes gave it rivals' products to break. Modern evaluation schemes replace fixed classes with a score of **attack potential**: points for the time, expertise, knowledge of the design, access to samples and equipment an attack needs.

## Four FIPS levels

**FIPS 140** is the US (and Canadian) standard for cryptographic modules. Licensed labs test products, and the government's Cryptographic Module Validation Program (CMVP) issues the certificates. The first version, FIPS 140-1 (1994), set four levels; FIPS 140-2 (2001) kept them. Physically they mean roughly:

| Level | Physical security | Example |
|---|---|---|
| 1 | production-grade parts, no physical protection | a software crypto library |
| 2 | **tamper evidence**: seals or coatings that show an attack | a basic token |
| 3 | **tamper detection and response**: opening the case or covers wipes the keys; stronger authentication of operators | most commercial HSMs |
| 4 | a complete **envelope**: penetration from any direction is detected and wipes the keys, plus protection against abnormal voltage and temperature | the IBM 4758 and few others |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="The FIPS levels in a row: level 1, level 2, level 3, then an unofficial level 3.5 in the gap, then level 4. Below, three bars show who is kept out: clever outsiders from level 3 upward, knowledgeable insiders only from level 3.5 upward, funded organisations only at level 4.">
    <text class="edge-label" x="71" y="85">no protection</text>
    <text class="edge-label" x="225" y="85">tamper evident</text>
    <text class="edge-label" x="379" y="85">wipe on opening</text>
    <text class="edge-label" x="533" y="85">unofficial</text>
    <text class="edge-label" x="688" y="85">full envelope</text>
    <text class="edge-label" x="150" y="128">who is kept out:</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="50" rx="8" /><text x="71" y="35">level 1</text></g>
    <g class="node node--muted"><rect x="155" y="10" width="140" height="50" rx="8" /><text x="225" y="35">level 2</text></g>
    <g class="node node--proc"><rect x="309" y="10" width="140" height="50" rx="8" /><text x="379" y="35">level 3</text></g>
    <g class="node node--call"><rect x="463" y="10" width="140" height="50" rx="8" stroke-dasharray="6 4" /><text x="533" y="35">"3.5"</text></g>
    <g class="node node--ok"><rect x="617" y="10" width="142" height="50" rx="8" /><text x="688" y="35">level 4</text></g>
    <g class="node node--proc"><rect x="309" y="105" width="450" height="36" rx="6" /><text x="534" y="123">class 1: clever outsiders</text></g>
    <g class="node node--call"><rect x="463" y="155" width="296" height="36" rx="6" /><text x="611" y="173">class 2: insiders</text></g>
    <g class="node node--ok"><rect x="617" y="205" width="142" height="36" rx="6" /><text x="688" y="223">class 3</text></g>
  </svg>
  <figcaption>A staircase with a missing step: much of the real engineering happens in the gap between levels 3 and 4</figcaption>
</figure>

### The gap

IBM's engineers had originally proposed **six** levels. FIPS adopted the first three as levels 1 to 3 and the sixth as level 4, so there is a huge jump between 3 and 4. Level 3 devices were often easy for experts to attack. The space in between, called **level 3.5** or **3+**, became the target for the stronger commercial products from the 1990s on: stop class 1 outright, slow class 2 down, and make class 3 pay a lot.

### What critics said

For about a decade vendors, especially outside the US, pushed to replace FIPS 140 with the international standard **ISO/IEC 19790**. The criticisms:

- it ignored **non-invasive** logical attacks such as buffer overflows and API attacks (see [Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %}));
- its idea of **roles** assumed human operators in a company, not other system components;
- it missed some side-channel methods and targeted outdated technology;
- it included the **Dual_EC_DRBG** random number generator, known to contain an NSA backdoor (NIST dropped it from its standard in 2015);
- NIST changed it too often through implementation guidance instead of revising the standard.

### FIPS 140-3

The US gave in. **FIPS 140-3** came into force in September 2019 and simply points to **ISO/IEC 19790:2012** (the requirements) and **ISO/IEC 24759:2017** (the test methods), with some US refinements. The four levels remain.

*Update:* the switch is complete. The CMVP stopped taking FIPS 140-2 submissions for new certificates in 2021 and has issued FIPS 140-3 certificates since then. On **21 September 2026** all remaining FIPS 140-2 certificates moved to the **historical** list: US federal agencies should no longer buy those modules for new systems. When a vendor says "FIPS validated", check which version, which level, and the certificate's status.

> **Note:** a certificate covers a defined boundary and nothing else. The 4758's level 4 certificate covered the hardware, yet the banking software it ran leaked keys through its API. How vendors and buyers play certification games is covered later in this section, under residual risk.

## Smartcards use Common Criteria

HSMs are usually certified under FIPS; smartcards and secure elements usually under the international **Common Criteria** (CC), with chip makers claiming a high assurance level plus resistance to attackers with "high attack potential" against a standard protection profile for security ICs.

*Update:* in the EU, the **EUCC** scheme (Common Criteria based European cybersecurity certification, under the EU Cybersecurity Act) has applied since **27 February 2025**. It turns the national CC schemes into one EU scheme, with two assurance levels, "substantial" and "high", and specialised lab accreditation for technical domains such as smartcards and hardware with security boxes. Within the EU it takes over the role of the SOG-IS agreement, through which European national schemes recognised each other's high-level certificates.

> **Note:** certification checks what it is told to check. In 2017 the **ROCA** flaw showed that an Infineon library generated RSA keys with a hidden structure that made them factorable. It affected TPMs, smartcards and hundreds of thousands of Estonian ID cards, on chips that carried Common Criteria and FIPS certificates. See [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %}).

> **Key idea:** certification levels measure physical protection against defined classes of attacker, with a big gap between FIPS levels 3 and 4. FIPS 140-3, built on ISO 19790, has now fully replaced 140-2, but a certificate still covers only its stated boundary, not the software and protocols around it.
