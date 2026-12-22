---
title: "Tickets & tachographs"
order: 4
level: metering
summary: "Ticket fraud, the many black boxes in vehicles, and how drivers cheated the analogue tachograph: mostly by gaming procedures, not by hacking the device."
topics: ["ticketing fraud", "tachograph", "ghosting", "procedural fraud"]
takeaways:
  - "Revenue sharing invites cheating, so design out the incentive of parties who split the takings to cheat each other."
  - "Vehicle monitors are cheated for gain: clocking odometers, chipping engines, under-counting tachographs."
  - "About 70% of tachograph convictions were procedural, like ghosting, which swaps trucks and charts without any tampering."
  - "Do not aggregate targets: one tachograph guarding both speed and hours makes each fiddle pay twice."
  - "Before making the box smarter, ask how people will game the rules around it."
---

## Ticketing fraud

Transport ticketing is bigger than utility metering, yet its failures are little studied. Two patterns stand out:

- **Revenue sharing invites cheating.** After rail deregulation in Britain, train companies booked sales at stations where they got a bigger share of the takings. If several parties split the money, design out their incentive to cheat each other.
- **Broken cards force a scramble.** When the Mifare Classic transit card was broken (see the Locks & alarms section), London added fraud detection in a hurry. Since then, many networks let you tap a bank card or phone wallet instead of a closed transit card, which hands much of the risk to the payment system.

Airline tickets have the best fraud data. A whole ecosystem sells tickets bought with stolen cards, air miles or hacked booking accounts, or issued by crooked staff, through spam, affiliates and even people smugglers. Two things make it possible: a plane ticket is worth enough to organise around, and enough buyers are innocent that you can't simply arrest everyone who shows up with a bad ticket.

## Black boxes in vehicles

Vehicles carry many monitors, and their owners have different reasons to cheat them:

| Device | Typical cheat | Why |
|---|---|---|
| odometer | **clocking**: winding back the mileage | sell a used car for more; digital odometers made it a computer crime |
| engine controller | **chipping**: replacing or reprogramming it | steal a car without its key, or tune it for more power (and more warranty claims) |
| crash recorder | disable or dispute it | privacy; GM's hidden recorders in millions of cars caused protests when revealed in 1999 |
| taxi meter | over-count | more fare |
| pay-as-you-drive box | under-report night driving | cheaper insurance |
| tachograph | under-count | longer hours, higher speed |

> **Note:** update. Since July 2024 every new car and van sold in the EU must have an **event data recorder**, and new vehicles must meet UN rules R155 and R156 on cybersecurity management and secure software updates. eCall emergency phones have been required in new car and van models since 2018. Telematics insurance now often runs as a phone app rather than a fitted box.

## The tachograph

Tired drivers cause far more crashes than drunk ones (the book quotes 20% against 3% of UK accidents), and a truck's mass makes those crashes deadly. So drivers' hours are regulated. The USA relies on logbooks and weigh stations; Europe fits every truck with a **tachograph** that records speed and activity over the day.

The analogue version holds a waxed paper disc that turns once in 24 hours while a stylus draws the speed. The driver writes his name, start time and place on it, and must carry the last several days' charts to show he kept within the rules (roughly 9 hours of driving a day, with set breaks and weekly rest).

The tachograph also drives the **speed limiter** that holds trucks to about 90 km/h on motorways, and its charts help investigate illegal dumping and fuel theft. That is a design error the book highlights: **don't aggregate targets**. A driver who wants to speed must defeat the tachograph, and one who wants long hours must defeat the limiter, so each fiddle pays twice.

Taxi meters face the same attacks with the sign flipped: the cabbie wants more distance, the trucker less.

## How drivers cheat

A survey of about a thousand convictions, made before digital tachographs, sorted the offences like this:

| Share | Method | Examples |
|---|---|---|
| about 70% | **procedural**: no tampering at all | ghosting, wrong clock, a hitch-hiker passed off as a relief driver, a start place with a very common village name, records lost when the office "burns down" |
| about 20% | **tampering with the supply** | sensor unscrewed slightly so pulses stop, seal wire wound the wrong way so it loosens instead of breaking, cable shorted, fuse swapped for a blown one |
| about 6% | **tampering with the instrument** | miscalibration, usually with a bribed fitter |
| under 1% (convicted) | **high-tech** | a radio-controlled interruptor hidden in the cable: each press of a key fob drops the speed reading by 10%, then 20%, then to zero, then back to normal |

The classic procedural fiddle is **ghosting**. A firm runs one truck a day each way between Dundee and Southampton, about ten hours, too long for one driver. Legally that needs four drivers. Instead two drivers meet halfway, at Penrith, swap trucks and charts, and each goes home. Each one's charts suggest he slept every other night in Penrith.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Truck A travels from Dundee to Southampton and truck B from Southampton to Dundee. Driver 1 takes truck A from Dundee to Penrith and truck B back to Dundee. Driver 2 takes truck B from Southampton to Penrith and truck A back to Southampton. Each truck covers the whole route while each driver works only half of it, twice.">
    <defs><marker id="gh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 62H303" marker-end="url(#gh-head)" />
    <path class="edge" d="M457 62H607" marker-end="url(#gh-head)" />
    <path class="edge" d="M607 100H457" marker-end="url(#gh-head)" />
    <path class="edge" d="M303 100H153" marker-end="url(#gh-head)" />
    <text class="edge-label" x="228" y="52">A: driver 1</text>
    <text class="edge-label" x="532" y="52">A: driver 2</text>
    <text class="edge-label" x="532" y="122">B: driver 2</text>
    <text class="edge-label" x="228" y="122">B: driver 1</text>
    <g class="node node--proc"><rect x="1" y="40" width="150" height="80" rx="8" /><text x="76" y="80">Dundee</text></g>
    <g class="node node--call"><rect x="305" y="40" width="150" height="80" rx="8" /><text x="380" y="80">Penrith swap</text></g>
    <g class="node node--proc"><rect x="609" y="40" width="150" height="80" rx="8" /><text x="684" y="80">Southampton</text></g>
    <text class="edge-label" x="380" y="150">trucks go end to end; drivers swap and go home</text>
  </svg>
  <figcaption>Ghosting: two drivers do the work of four, and every chart looks legal</figcaption>
</figure>

Most of these tricks need the operator's help. The fiddles that are cheapest and most common involve no technology at all, and the high-tech ones, though rare in court, were thought to be far more common on the road: they are hard to find in a truck's wiring, and a sealed, calibrated tachograph contradicts the police radar.

> **Key idea:** most monitoring fraud beats the procedure, not the device. Before you make the box smarter, ask how people will game the rules around it, and never make one box guard two things a cheat wants.
