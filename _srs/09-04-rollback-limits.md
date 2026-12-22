---
title: "Rollback limits"
order: 4
level: recovery
summary: "Going back is the first reliability fix and a security risk. Deny lists, minimum security versions, key rotation and the limits of hardware fuses."
topics: ["rollback", "deny list", "MASVN", "key rotation"]
takeaways:
  - "Reliability wants rollback to the last good version; security forbids rolling back to a known vulnerable one."
  - "A deny list blocks bad versions in minutes, but it grows forever and an attacker can unzip back past it."
  - "A minimum security version (MASVN) is a floor that only ratchets up, stored in the component, not the deploy tool."
  - "Raise the floor in a later release, once the patch has run and proven stable, so a buggy patch is still reversible."
  - "Rotate signing keys with overlap and on a schedule; a key rotation never practised will not work on the day you need it."
---

## The rollback dilemma

Most incidents are self-inflicted: a change shipped and broke something. Reliability says: go back to the last good version, fast. Security says the opposite after a patch: do not let anyone, least of all an attacker, go back to the vulnerable version.

| Policy | Good | Bad |
|---|---|---|
| allow any rollback | can always recover | an old, well-known vulnerability can be put back, and old holes have working public exploits |
| never allow rollback | no downgrade attacks | if the new version is broken, you cannot go back, and must build a fix first |

For ordinary application software this is easy: your deploy system knows which versions are allowed and can restart anything. It is hard for **self-updating components**: a package manager that replaces itself, a bootloader, a BIOS or a network card's firmware. They accept their own updates, so a rollback rule must live inside them, and must survive the update itself. Assume below that updates are signed, and the signature covers the version.

## Tool 1: a deny list

Keep a list of versions that must never run again, and refuse any update that is on it. Adding one entry is quick and affects nothing else, which is ideal in the middle of an incident.

```python
def update_allowed(release, state):
    return release.version not in state.deny_list
```

Weaknesses:

- If the list ships *inside* each release, a later release can forget an entry. Keep it in persistent state outside the release and merge each release's list into it.
- To keep an escape route, you leave at least one older version allowed, so an attacker **unzips**: they step back through versions until they reach a vulnerable one.
- The list grows forever, and removing an entry (to fix a mistake) is exactly the capability an unzipping attacker wants.

Treat the deny list as the fast, temporary tool for accidents.

## Tool 2: a minimum security version

Give every release a **security version number** (SVN), a plain integer that is raised only when a release contains a security-relevant fix. The component stores a **minimum acceptable security version** (MASVN): a floor below which it never runs.

```python
def update_allowed(release, state):
    return release.svn >= state.masvn

def on_first_start(self, state):          # runs every time the component starts
    state.masvn = max(state.masvn, self.masvn)   # ratchet, never lowers
```

The trick is when you raise the floor. Releasing the patch and raising the floor in the same release would be "never roll back": if the patch is buggy, you are stuck. So you do it in two steps:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Three releases in a row. Version 1.0 has the bug and security version 1. Version 1.1 has the patch and security version 2 but leaves the floor at 1, so rollback to 1.0 is still possible while 1.1 proves itself. Version 1.2 raises the floor to 2, so 1.0 is blocked for good while 1.1 remains allowed.">
    <defs><marker id="rbl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 45H263" marker-end="url(#rbl-head)" />
    <path class="edge" d="M475 45H527" marker-end="url(#rbl-head)" />
    <path class="edge" d="M106 82V138" marker-end="url(#rbl-head)" />
    <path class="edge" d="M370 82V138" marker-end="url(#rbl-head)" />
    <path class="edge" d="M634 82V138" marker-end="url(#rbl-head)" />
    <text class="edge-label" x="237" y="32">ship</text>
    <text class="edge-label" x="501" y="32">ship</text>
    <g class="node node--call"><rect x="1" y="15" width="210" height="64" rx="8" /><text x="106" y="37">1.0  (svn 1)</text><text x="106" y="59">has the bug</text></g>
    <g class="node node--proc"><rect x="265" y="15" width="210" height="64" rx="8" /><text x="370" y="37">1.1  (svn 2)</text><text x="370" y="59">patch, floor stays 1</text></g>
    <g class="node node--proc"><rect x="529" y="15" width="210" height="64" rx="8" /><text x="634" y="37">1.2  (svn 2)</text><text x="634" y="59">raises floor to 2</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="210" height="64" rx="8" /><text x="106" y="162">floor 1</text><text x="106" y="184">any version runs</text></g>
    <g class="node node--muted"><rect x="265" y="140" width="210" height="64" rx="8" /><text x="370" y="162">floor 1</text><text x="370" y="184">1.0 still allowed</text></g>
    <g class="node node--ok"><rect x="529" y="140" width="210" height="64" rx="8" /><text x="634" y="162">floor 2</text><text x="634" y="184">1.0 blocked for good</text></g>
  </svg>
  <figcaption>The patch ships first and proves itself while rollback stays possible. The next release raises the floor and makes the patch mandatory</figcaption>
</figure>

Walk through it: until 1.2 has started once, rolling back from 1.1 to 1.0 is allowed. After 1.2 has run, 1.0 is refused. Going from 1.2 back to 1.1 stays allowed, because both have SVN 2.

The floor is state held in the component, not in the deployment system. That separates two jobs: deploy tools move versions around, and policy (the floor) decides which are acceptable. Use both tools together: deny-list in a hurry during the incident, and later raise the floor to garbage-collect the deny list for good.

Real-world versions of this are everywhere in boot chains: Android's verified boot keeps a rollback index in tamper-evident storage, Linux boot loaders under Secure Boot use generation numbers in a scheme called SBAT (introduced in 2021 after the BootHole bug), and CPU vendors use SVNs for microcode.

## Tool 3: rotating signing keys

If a release only verifies against certain public keys, removing a key invalidates every release signed by it. That makes key rotation a rollback control too.

- **Overlap the keys.** Ship a release that trusts both key *k* and key *k+1*, then sign new releases with *k+1*, then drop *k*. A sudden swap strands devices that never saw the overlap.
- **Rotate on a schedule.** A rotation you do every quarter works on the day you must do it at speed. A rotation never tried does not.
- **Recover from a hostile floor.** An attacker who briefly controls signing could set the floor to its maximum, so that all future honest releases are "too old". Key rotation is the way out: revoke the compromised key, ship releases signed by a new one, with special, carefully removed logic that resets the floor. This is dangerous code, so remove it as soon as it has done its job.

For the signing side (Sigstore, TUF), see [Sigstore, in-toto, TUF]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}).

## When the floor is burned into silicon

Some devices keep the floor in one-time-programmable fuses, which only go forward. That is the strictest "never roll back", with real reliability risk. A common design keeps the fuse for a tiny first-stage bootloader, which has its own, more flexible floor logic for the layers above it.

Spare parts raise a second problem. A board that sat in a warehouse for years has very old firmware that trusts only old keys, while new releases are signed with new ones, so the update will not verify. Two answers:

- walk each device through every release that trusts both keys;
- let newer releases carry an extra signature by the old key. Only the old firmware can check it, which is just what is needed.

Also check how many keys and rotations the device has room for over its whole life.

> **Key idea:** allow rollbacks by default so you can recover, forbid them selectively with a deny list in an emergency, and make that permanent with a security version floor that you raise only after the patch has proven stable.
