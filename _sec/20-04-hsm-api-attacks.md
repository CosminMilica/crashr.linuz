---
title: "HSM API attacks"
order: 4
level: crypto-engineering
summary: "How sequences of perfectly valid commands broke payment HSMs: key-type confusion, backward compatibility, error oracles, decimalisation tables and an EMV-mandated command, plus firmware bugs, and how to manage the risk."
topics: ["HSM", "API attacks", "key blocks", "featuritis"]
takeaways:
  - "An API attack needs no physical access, only valid commands in an order the designers did not foresee; treat the host as hostile."
  - "Key-type confusion: XOR a key component with itself to get an all-zero key typed as a trusted working key."
  - "Backward compatibility broke the 4758: unbound Triple DES halves and check values made a key search cheap."
  - "Differential protocol attacks (PIN block error oracle, decimalisation table) rerun a command with small input changes."
  - "The root cause is featuritis; key blocks bind each key to its use, but an HSM only protects keys you put in it."
---

## The split is the attack surface

Banks use hardware security modules to enforce separation of duty: nobody at the bank should be able to get a customer's card details and PIN ([PINs and HSMs]({{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %})). HSMs also hold TLS keys that shouldn't sit on a developer's laptop or be readable in a cloud provider's memory dump, signing keys for certificate authorities, and keys that can move large sums of cryptocurrency.

[Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %}) showed how the box resists drills, probes and freezing. That isn't enough. Whenever a trusted device talks to a less trusted one, expect the less trusted side to lie, cheat and try unexpected combinations of commands. An **API attack** needs no physical access, only legitimate commands sent in an order the designers didn't foresee.

How an HSM manages keys:

| Concept | Meaning |
|---|---|
| **master keys** | a few keys kept inside the box, in memory that is wiped if the box is opened |
| **working keys** | all other keys, stored outside (in the bank's databases) encrypted under a master key |
| **key type** | which master key (or variant) encrypts a working key marks what it may be used for: PIN key, MAC key, terminal master key, and so on |
| **transaction** | a command from the host: "verify this PIN", "generate a key component", "re-encrypt this key" |

By 2000 payment HSMs had hundreds of transactions supporting dozens of payment protocol variants. Mike Bond, Jolyon Clulow and the author asked: how can you be sure there isn't some chain of 17 transactions that leaks a clear key? After studying the manuals, they found many.

## Key-type confusion: the xor-to-null-key attack

An ATM's terminal master key is loaded under **dual control**: the HSM generates two components, prints each for a different custodian, and returns each encrypted to the host. A second transaction takes two encrypted components, XORs them inside the box and returns the result, typed as a non-exportable **working key**. A third transaction encrypts any such working key under any other, so keys can travel between systems.

The attack combines a component **with itself**. Anything XORed with itself is zero, so the HSM now holds a known key, all zeros, typed as a trusted working key.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 172" role="img" aria-label="The xor-to-null-key attack: take one key component and ask the HSM to combine it with itself. The XOR gives the all-zero key, which the HSM marks as a trusted working key. Then ask the HSM to export the PIN key encrypted under the zero key, and decrypt it offline to get the PIN key in clear.">
    <defs><marker id="xornull-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M231 38H263" marker-end="url(#xornull-head)" />
    <path class="edge" d="M495 38H527" marker-end="url(#xornull-head)" />
    <path class="edge" d="M644 66V88H116V108" marker-end="url(#xornull-head)" />
    <path class="edge" d="M231 138H263" marker-end="url(#xornull-head)" />
    <path class="edge" d="M495 138H527" marker-end="url(#xornull-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="230" height="56" rx="8" /><text x="116" y="28">key component</text><text x="116" y="49">C1, encrypted</text></g>
    <g class="node node--call"><rect x="265" y="10" width="230" height="56" rx="8" /><text x="380" y="28">combine C1</text><text x="380" y="49">with C1</text></g>
    <g class="node node--call"><rect x="529" y="10" width="230" height="56" rx="8" /><text x="644" y="28">all-zero key,</text><text x="644" y="49">typed as trusted</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="230" height="56" rx="8" /><text x="116" y="128">export PIN key</text><text x="116" y="149">under zero key</text></g>
    <g class="node node--proc"><rect x="265" y="110" width="230" height="56" rx="8" /><text x="380" y="138">decrypt offline</text></g>
    <g class="node node--call"><rect x="529" y="110" width="230" height="56" rx="8" /><text x="644" y="128">PIN key in clear:</text><text x="644" y="149">every PIN</text></g>
  </svg>
  <figcaption>Three legitimate transactions, no tampering: the HSM is defeated</figcaption>
</figure>

With the PIN derivation key, you can compute the PIN for any account. The flaw went unnoticed for years because the manuals described key types only by which master key encrypted them, never by what they were for, and the devices had grown feature by feature as banks asked to connect ever more networks. When Mike Bond built a **formal model** of the key types, another flaw appeared at once: an account number could be passed in as if it were a MAC key and encrypted under the PIN verification key, which yields the customer's PIN directly.

## Backward compatibility and check values

The top target in the early 2000s was the IBM 4758, then the only device certified to FIPS 140-1 level 4, in effect declared unbreakable. Its weakness was **backward compatibility**:

- As DES became too weak, banks moved to two-key Triple DES (encrypt with the left key, decrypt with the right, encrypt with the left again). If both halves are equal, this is plain single DES, which kept old systems working.
- The 4758 typed left and right halves separately but didn't **bind** the two halves of one key together. You could assemble a "Triple DES" key from halves of different single-DES keys and use it to export other keys, so one single-DES key search broke the box.
- That search was still costly in 2002, but a **time-memory trade-off** made it cheap. The HSM printed a **check value** for each key (a short value made by encrypting zeros). Precompute check values for a large table of keys, ask the HSM to generate keys of the wanted type until one's check value is in your table, and you know that key. The book puts it at about an hour.

These attack the HSM platform itself, not the payment application on top.

## Differential protocol attacks

The 4758 bugs were fixed, but legacy key and PIN management persists in the payment application layer, because nobody can quickly re-architect a system shared by hundreds of vendors and thousands of banks. From 2003, Jolyon Clulow and others found a new class of attacks that manipulate the application logic itself:

- **Error oracle.** To stop a customer moving their encrypted PIN to someone else's account, a PIN block format XORs the PIN with the account number before encryption. If the host sends the wrong account number, the HSM decrypts, XORs, finds a result that isn't a valid decimal digit, and returns an error. Whether you get the error depends on the PIN, so a few dozen transactions with chosen wrong account numbers reveal it. PCI now has special rules for PIN translation in HSMs.
- **Decimalisation table.** The PIN verify command lets the caller supply the table that turns hexadecimal digits into decimal ones; changing entries and watching whether the result changes reveals the PIN digits in a few dozen queries ([Round 7: the software]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %})). One vendor's fix demanded tables with at least eight different values and no value more than four times; that doesn't help, because the attacker can change one entry at a time from the default table. The only real fix was to hard-code the bank's own table, which complicates moving to shared cloud HSMs.

The book calls this **differential protocol analysis**: run the same protocol repeatedly with slightly changed inputs and compare the results. The deeper lesson is that even this tiny **secure multiparty computation** (a secret from one party, inputs from a hostile one) is very hard to get right, so hard that you end up abandoning the flexible PIN method or nailing its parameters down until the flexibility is gone.

## The EMV attack

After the first wave of API attacks was published in the early 2000s, you might expect HSM designers to add commands more carefully. But the banking industry kept mandating new ones.

EMVCo specified a command so that a bank could tell a card it had issued to change a setting, such as a key, during its next online transaction. **Secure messaging for keys** encrypts a text message followed by a key for the card, in CBC or ECB mode, and the caller chooses the message length. Choose the length so that exactly one byte of the key falls into a block whose other bytes you know, then try all 256 values for that byte until the ciphertext matches; repeat for each byte. Every EMV-compliant HSM had the flaw, because the standard required it.

## HSMs in CAs and clouds

In 2019 two researchers from Ledger, Jean-Baptiste Bédrune and Gabriel Campana, broke a Gemalto HSM that implemented PKCS#11, the notoriously complex standard API used by certificate authorities and TLS accelerators. They fuzzed the device emulator that came with the vendor's software development kit, found several bugs, patched the authentication check to log in as administrator, and installed code that read out the keys (more in [Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %})). Sophisticated cryptography was undone by ordinary careless software engineering.

## Attacks at a glance

| Attack | API flaw it uses | Fix |
|---|---|---|
| xor to null key | a key can be combined with itself; any working key can export any other | strong key typing checked by a formal model; keys bound to their permitted use |
| account number as MAC key | data and keys of different types are not kept apart | type checking on every input |
| Triple DES halves (4758) | the two halves of one key are not bound together | integrity protection over the whole key and its attributes |
| check value trade-off | key generation on demand plus a public value computed from each key | longer keys, rate limits, check values that don't help a key search |
| PIN block error oracle | the error message depends on the secret | uniform errors; PCI rules on PIN translation |
| decimalisation table | the caller controls a parameter of a secret computation | fixed, hard-coded parameters |
| EMV secure messaging | the caller controls length and mode around a secret key | fixed formats; authenticated key wrapping |
| PKCS#11 firmware bugs | memory-safety bugs behind a huge, complex standard | vendor fuzzing and secure coding, minimal attack surface, prompt patching |

## Managing HSM risks

Over the years, every HSM on the market has had at least one version that fell to such an attack. The root cause is **featuritis**: APIs grow more complex, to please more customers, until they break. Each fix adds complexity that can open the next hole.

Banks must still use HSMs to comply with PCI rules, but the keys inside are not protected by the tamper-responding case alone:

- configuration management must be tight, and vendor patches applied promptly, as for any other system;
- most banks have software security staff but few people with real HSM expertise, so specialist firms sell HSM management;
- moving to the cloud changes the operator, not the API. An intrinsically flawed PIN application is just as vulnerable on an on-premises HSM, a cloud HSM or an enclave. The book notes that one cloud key-management service was sold as removing the need for in-house HSM knowledge, which is exactly the knowledge you need to spot an API attack.

## Since 2020

[Inside an HSM]({{ site.baseurl }}{% link _sec/18-02-inside-an-hsm.md %}) covers cloud HSMs and key management services, PCI PTS HSM certification and post-quantum algorithms in HSMs. For API attacks in particular:

- **Key blocks.** Payment keys now travel in **key blocks** (TR-31, now ANSI X9.143, and ISO 20038 for AES) that bind each key to its type, permitted use and exportability under a MAC. Change the attributes, or mix halves of different keys, and the block fails to verify, which blunts the key-type confusion attacks above. PCI's PIN security rules have phased key blocks in over several years.
- **AES and fewer legacy modes.** NIST no longer allows Triple DES for new encryption (since the end of 2023), and ISO 9564 format 4 PIN blocks use AES, so the single-DES backward-compatibility tricks are fading. Legacy commands remain wherever old partners still need them.
- **FIPS 140-3** replaced FIPS 140-2 as the US certification for crypto modules; the last FIPS 140-2 certificates moved to the historical list in September 2026. Like its predecessor, it tests the module, not whether the application's API can be abused.
- **Keys that never reached an HSM.** In 2023 the Storm-0558 group forged access tokens for Microsoft cloud email with a stolen consumer-account signing key; Microsoft's investigation pointed to a key that had leaked into a crash dump. Afterwards Microsoft moved its identity signing keys into HSMs. An HSM only protects the keys you actually put in it.
- **Crypto custody.** Many cryptocurrency custodians now split signing keys with threshold signatures across several machines, instead of or as well as HSMs ([Threshold crypto]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})); the API question becomes what the signing policy lets a compromised server request.

> **Key idea:** a tamper-proof box is only as secure as its command set. Every transaction added for one customer's convenience is a new way to combine valid commands into a leak, so keep APIs small, bind every key to its purpose, and treat the host as hostile.
