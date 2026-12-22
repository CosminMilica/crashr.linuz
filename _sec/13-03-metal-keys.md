---
title: "Metal keys"
order: 3
level: locks-and-alarms
summary: "How pin-tumbler locks work, the classes of attack on them (picking, bumping, bypass, copying, master-key derivation), and why revoking metal keys is so hard."
topics: ["pin tumbler", "bumping", "master keys", "revocation"]
takeaways:
  - "A pin-tumbler key lifts every pin stack to the shear line; picking and bumping exploit manufacturing tolerances."
  - "Bypass attacks go around the cylinder to the cam, tailpiece or bolt, so evaluate the lock as installed."
  - "A key's cuts are visible, so a photo is enough to file or 3D-print a copy."
  - "Master keying lets each pin position be tested alone, so one ordinary key and blanks can reveal the master in about a dozen tries."
  - "Metal keys are nearly impossible to revoke, so treat locks as delay and deterrence, never proof nobody got in."
---

## How a pin-tumbler lock works

Most door locks are **pin-tumbler** locks, patented by Linus Yale in the 1860s (the idea goes back to ancient Egypt). A cylindrical **plug** turns inside a **shell**, but a row of spring-loaded **pin stacks** blocks it. Each stack has a key pin touching the key and a driver pin pushed down by a spring. The right key lifts every stack so the gap between its pins sits exactly at the edge of the plug, the **shear line**, and the plug can turn.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Two pin stacks. A normal stack has a spring, a driver pin and a key pin, with one gap, so one key height lines it up with the shear line. A master-keyed stack adds a master pin, giving two gaps, so two different keys can open it.">
    <text class="edge-label" x="190" y="14">normal stack: one key fits</text>
    <text class="edge-label" x="570" y="14">master-keyed: two keys fit</text>
    <g class="node node--muted"><rect x="100" y="26" width="180" height="30" rx="6" /><text x="190" y="41">spring</text></g>
    <g class="node node--proc"><rect x="100" y="60" width="180" height="50" rx="6" /><text x="190" y="85">driver pin</text></g>
    <g class="node node--proc"><rect x="100" y="118" width="180" height="50" rx="6" /><text x="190" y="143">key pin</text></g>
    <g class="node node--ok"><rect x="100" y="186" width="180" height="34" rx="6" /><text x="190" y="203">key</text></g>
    <path class="edge" d="M84 114H296" stroke-dasharray="6 4" />
    <text class="edge-label" x="304" y="118" style="text-anchor: start">gap</text>
    <g class="node node--muted"><rect x="480" y="26" width="180" height="30" rx="6" /><text x="570" y="41">spring</text></g>
    <g class="node node--proc"><rect x="480" y="60" width="180" height="34" rx="6" /><text x="570" y="77">driver pin</text></g>
    <g class="node node--call"><rect x="480" y="102" width="180" height="30" rx="6" /><text x="570" y="117">master pin</text></g>
    <g class="node node--proc"><rect x="480" y="140" width="180" height="28" rx="6" /><text x="570" y="154">key pin</text></g>
    <g class="node node--ok"><rect x="480" y="186" width="180" height="34" rx="6" /><text x="570" y="203">key</text></g>
    <path class="edge" d="M464 98H676" stroke-dasharray="6 4" />
    <path class="edge" d="M464 136H676" stroke-dasharray="6 4" />
    <text class="edge-label" x="682" y="102" style="text-anchor: start">gap 1</text>
    <text class="edge-label" x="682" y="140" style="text-anchor: start">gap 2</text>
  </svg>
  <figcaption>A lock opens when a gap in every stack sits at the shear line; extra pins mean extra keys that work</figcaption>
</figure>

A house lock has five or six stacks, each with up to ten cut depths, so in theory 10<sup>5</sup> to 10<sup>6</sup> different keys. In practice there are far fewer, because of manufacturing tolerances and rules about which cuts can sit next to each other.

## Classes of attack

Locksmiths have long known how to open these locks. What changed since the mid-2000s is that the techniques were **deskilled** and published, and that cheap cameras and 3D printers arrived. At the level of principle:

| Attack | Weakness it exploits | Defence |
|---|---|---|
| **picking** | manufacturing tolerances let pins be set one at a time under slight turning force | security pins, tighter tolerances, a second locking system (sidebar, rotating pins); needs skill and practice, and the tools are restricted in many places |
| **bumping** | a specially cut key and a sharp knock make the pins jump past the shear line for an instant; deskills picking | bump-resistant designs; ask for test results, since the main US high-security standards (UL 437, ANSI/BHMA A156.30) tested picking and drilling but, as the book notes, not bumping |
| **bypass** | the cylinder is strong, but the cam, tailpiece or bolt behind it is not | evaluate the lock as installed, not the cylinder on a datasheet |
| **key copying** | a key's cuts are visible: a photo, even from a distance, is enough to file or 3D-print a copy | keep keys out of sight; restricted key blanks (a legal control, not a technical one); keys with extra elements such as embedded magnets |
| **master-key derivation** | in a master-keyed system each pin position can be tested on its own | systems designed to resist it; electronic locks for important doors |
| **destruction** | drilling, or snapping a protruding euro-profile cylinder at its weak middle (a common UK burglary method) | hardened inserts; anti-snap cylinders tested to a standard (in the UK, TS 007 three-star or Sold Secure Diamond) |

Bumping is an old trick that became effective with better tools. A 2005 paper by Barry Wels and Rop Gonggrijp of TOOOL, a Dutch "lock sports" group, and the TV coverage that followed made it widely known. It was found to open the locks on US mailboxes and many common domestic locks, and it started an arms race of new designs and new bumping attacks on them. Today lockpicking is a hobby with clubs and competitions; the book's author kept picking kits for schoolchildren on open days.

> **Note:** this module stays at the level of principles. The point for a security engineer is which weakness each attack uses and which control removes it, not how to perform it.

## "High security" often isn't

Just about every metal lock has been broken. Medeco locks were once certified as unpickable and guarded the hardware security modules holding banks' master keys. They use angled cuts that rotate the pins, and the 2005 m3 added a sidebar slider. In 2007 Marc Weber Tobias showed a combined attack that opened both designs with simple tools. Other findings:

- a popular high-security deadbolt could be opened by reaching the bolt **through the keyway**, without defeating any of its pin security; the flaw had existed for over 20 years, unknown to the maker;
- a Medeco lock on a crypto processor turned a cam made of soft white metal, which bent easily under a lever;
- builders and equipment makers often install good locks badly.

Buyers face a **market for lemons** (see [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %})): they can't test locks, so glossy brochures without technical content win. The knowledge of which designs resist which attacks exists, but you have to go looking for it.

For a house, the book's author ran an experiment: a "high-security" lock cost ten times a standard one, jammed on installation, took the family a week to learn, could fail open if used carelessly, and wore out in a few years. Meanwhile a burglar can always break a window. A survey of burglaries in Greenwich, Connecticut, found that locks and deadbolts had essentially no effect; **alarms and signs of occupancy**, such as cars in the drive, were what deterred.

## Master keys

Large buildings use **master keying**: each door has its own key, and higher-level keys open groups of doors or all of them (cleaners, facilities, security patrols). In pin-tumbler locks this is done with extra pins that create a second gap in some stacks, as in the diagram above.

The weakness, published by Matt Blaze in 2003 (to angry letters from locksmiths saying both that everyone knew and that it was too dangerous to publish), is that each pin position can be tested independently. Someone who holds one ordinary key and a few blanks can find the master depths one position at a time, in about a dozen tries for a typical system, and then cut a key that opens every door. It is the same flaw as a password check that reveals whether each character is right: the search becomes a sum, not a product (compare [Guessing and lockout]({{ site.baseurl }}{% link _sec/03-09-guessing-and-lockout.md %})). Most fielded master-key systems appear vulnerable, and 3D printing makes it easier.

## Revocation

The deepest problem with metal keys is **revocation**. Key holders leave, and some are careless or dishonest: they may have copied a key, sold it, or let it be photographed. With master keying it gets worse:

| Problem | Consequence |
|---|---|
| one user key leaks | an attacker can derive the master key from it |
| sidebar locks share the same sidebar across a building (master keying needs it) | a photo of any one staff key may yield a key for every door |
| suspected leak at a bank, bullion dealer or jeweller | the prudent fix is to replace every lock in the building |
| hundreds of proprietary locks in one system | the owner is locked in to the lock vendor more than the burglar is locked out |

The combined effect of bumping, weak deadbolts, master-key attacks and 3D printing: Charlie can open almost any house lock quickly and without forensic trace, and Bruno and Abdurrahman can open the locks of most commercial premises. House locks matter less (windows exist). Commercial locks on server rooms and vaults matter a lot, which is why electronic locks and alarms carry more of the weight.

> **Key idea:** a mechanical lock is a shared secret cut in metal: visible, copyable, often testable piece by piece, and nearly impossible to revoke. Treat it as delay and deterrence, never as proof that nobody got in.
