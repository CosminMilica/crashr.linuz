---
title: "Pumps & planes"
order: 2
level: assurance
summary: "Safety regulation in two industries: medical devices (Therac-25, infusion pumps, post-market surveillance, the EU MDR, FDA cybersecurity rules) and aviation (type ratings, the 737 MAX, the 2024 door-plug blowout)."
topics: ["medical devices", "infusion pumps", "737 MAX", "regulatory capture"]
takeaways:
  - "Therac-25 and infusion pumps show software bugs surfacing as usability failures that kill patients."
  - "Pre-market testing is not enough; watch devices after sale, as EU post-market rules and FDA 524B (with an SBOM) now require."
  - "Aviation has strong incentives, yet the 737 MAX shows a captured regulator and MCAS trusting a single angle-of-attack sensor."
  - "The 2024 door-plug blowout was a process failure: bolts missing after unrecorded work."
  - "Regulators get captured and checks become compliance exercises, so you need engineers who understand the whole system."
---

## Medical devices

Safety rules for medical devices are a complex ecosystem, imperfect on both sides of the Atlantic. Two stories show the problem.

- **Therac-25** (1980s): a radiation therapy machine killed three patients and injured three more. The cause was a software bug that surfaced as a **usability** failure: if the operator edited the settings too fast, the machine reached a state in which it delivered a massive overdose. It is still set reading in software engineering courses.
- **Infusion pumps** drip drugs and fluids into hospital patients. The book estimates they kill about as many people as road accidents do (low thousands a year in the UK, low tens of thousands in the USA). Most deaths are interface errors: a wrong key, or the dose for eight hours given in one go. Two pumps sold as the same model can have different keypads, and a ward may stock pumps from half a dozen vendors.

Why isn't this fixed by standards? There are standards (for instance, write litres as a capital `L` so it can't be read as a 1), but the book reports that US premarket review was little more than a paperwork check, with perhaps half a day of engineering effort per device, no real device handed over to test, and usability outside the regulator's scope. Selling two different devices under one product name is a known way to avoid repeat reviews. International guidance on usability engineering for medical devices exists (the IEC 62366 family), but it asks only that makers study how a device will be used and abused and reduce the hazards; it does not tell them how much is enough.

### Why the harm gets so little attention

A hospital might lose less than one patient a month to a pump error, and patients on pumps are often very ill anyway. When an error is noticed, the nurse gets the blame, not the medical director who bought six makes of pump after nice lunches with sales reps. Compare road deaths: visible, everyone drives, so everyone talks about the causes, and car controls have standardised (accelerator right, brake middle, clutch left). The exception is when a safety failure has a **security** angle: people react far more strongly to hostile intent. The later module on safety and security in this section returns to that.

### Pre-market is not enough

The fix the book argues for is to watch devices **after** they are sold. Europe started to introduce it in 2017 after a breast implant scandal, and a UK review in 2020 documented decades of indifference to patient safety. The loop looks like this:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="A cycle for medical device assurance. Pre-market review approves the device. It goes into use on wards. Something goes wrong and an incident report is filed. Investigation leads to a patch or recall, which updates the file and feeds back into the next review. Pre-market testing alone covers only the first box.">
    <defs><marker id="med-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M242 42H518" marker-end="url(#med-head)" />
    <path class="edge" d="M640 66V152" marker-end="url(#med-head)" />
    <path class="edge" d="M518 188H242" marker-end="url(#med-head)" />
    <path class="edge" d="M120 152V66" marker-end="url(#med-head)" />
    <text class="edge-label" x="380" y="30">approve</text>
    <text class="edge-label" x="700" y="114">harm</text>
    <text class="edge-label" x="380" y="176">investigate</text>
    <text class="edge-label" x="60" y="114">update</text>
    <g class="node node--proc"><rect x="0" y="20" width="240" height="46" rx="8" /><text x="120" y="43">pre-market review</text></g>
    <g class="node node--ok"><rect x="520" y="20" width="240" height="46" rx="8" /><text x="640" y="43">in use on wards</text></g>
    <g class="node node--call"><rect x="520" y="154" width="240" height="46" rx="8" /><text x="640" y="177">incident reports</text></g>
    <g class="node node--call"><rect x="0" y="154" width="240" height="46" rx="8" /><text x="120" y="177">patch or recall</text></g>
    <text class="edge-label" x="380" y="238">the cycle never ends: that is what post-market surveillance means</text>
  </svg>
  <figcaption>Safety assurance for a device is a loop, not a gate</figcaption>
</figure>

### Rules since the book

- **EU Medical Device Regulation (2017/745).** It applies since **May 2021** (after a one-year delay). It requires post-market surveillance systems, and a public database of incident reports. Legacy devices got extended transition periods, so the move is gradual.
- **FDA premarket cybersecurity (from 2023).** A 2022 law added **section 524B** to the US Federal Food, Drug and Cosmetic Act. Since 2023, makers of "cyber devices" (devices with software that can connect to a network and be attacked) must show in the premarket submission: a plan to monitor and fix vulnerabilities after sale, including coordinated disclosure; processes that give reasonable assurance the device is cybersecure, with regular and out-of-cycle updates; and a **software bill of materials** (SBOM) listing every component, so a new CVE can be matched to the devices that contain it.
- **UK.** A 2020 law lets ministers change the device rules after Brexit. The book worried that its mood was making Britain attractive to device makers, not safer for patients.

> **Note:** both laws turn a medical device into something closer to a phone: patched for years, with a list of ingredients. The vendor's *future* commitment becomes part of the product, which is the theme of this section. For the privacy side of health IT see [Medical privacy]({{ site.baseurl }}{% link _sec/10-04-medical-privacy.md %}) and [Health IT failures]({{ site.baseurl }}{% link _sec/10-05-health-it-failures.md %}).

## Aviation

Aviation has the strongest safety incentives of any industry: an airliner is worth hundreds of millions of dollars, crashes make the front page, pilots die with their passengers, and executives can lose bonuses. Pilots read accident reports and must train and be certified on every type they fly (a **type rating**). So vendors standardise: Boeing designed the 757 and 767 so alike that one type rating covers both. If nurses needed a type rating per infusion pump, hospital buyers would soon care about standard interfaces.

Yet aviation also shows regulatory failure. The book's account of the **737 MAX** runs like this:

- Boeing bought McDonnell Douglas in 1997 and, as the only US maker of large airliners, was treated by the FAA more as a customer to support than a firm to police. The FAA let company engineers do much of the safety evaluation work. The book argues that finance people displaced the engineering culture.
- To beat a rival's fuel-efficient jet, Boeing fitted larger engines on the existing 737 frame, farther forward. That changed the handling, so it added **MCAS**, software that pushes the nose down. Re-engineering the frame would have made it a "new" plane for certification and slowed the programme.
- The design error: MCAS trusted a **single** angle-of-attack sensor, a part that is often damaged by ground crews and birds. The analysis error: nobody foresaw it firing wrongly, so the failure was never analysed properly, left out of the pilot manual, and pilots weren't trained to switch it off. A warning light for sensor disagreement had been sold as an option.
- Two crashes followed (Indonesia, October 2018; Ethiopia, March 2019), killing 346 people. Other regulators grounded the fleet, and the FAA could not protect Boeing any more. Like Therac, it was a software error that appeared as a life-threatening usability failure.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="Timeline of the 737 MAX. 1997: Boeing buys McDonnell Douglas. October 2018: the Lion Air crash in Indonesia. March 2019: the Ethiopian Airlines crash and the grounding of the fleet. November 2020: the FAA clears the plane to return to service. January 2024: a door plug blows out of an Alaska Airlines 737 MAX 9 in flight.">
    <defs><marker id="avi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M140 22H155" marker-end="url(#avi-head)" />
    <path class="edge" d="M295 22H310" marker-end="url(#avi-head)" />
    <path class="edge" d="M450 22H465" marker-end="url(#avi-head)" />
    <path class="edge" d="M605 22H620" marker-end="url(#avi-head)" />
    <g class="node node--muted"><rect x="0" y="0" width="140" height="44" rx="8" /><text x="70" y="22">1997</text></g>
    <g class="node node--call"><rect x="155" y="0" width="140" height="44" rx="8" /><text x="225" y="22">Oct 2018</text></g>
    <g class="node node--call"><rect x="310" y="0" width="140" height="44" rx="8" /><text x="380" y="22">Mar 2019</text></g>
    <g class="node node--ok"><rect x="465" y="0" width="140" height="44" rx="8" /><text x="535" y="22">Nov 2020</text></g>
    <g class="node node--call"><rect x="620" y="0" width="140" height="44" rx="8" /><text x="690" y="22">Jan 2024</text></g>
    <text class="edge-label" x="70" y="76">Boeing buys</text><text class="edge-label" x="70" y="96">McDonnell Douglas</text>
    <text class="edge-label" x="225" y="76">Lion Air crash</text><text class="edge-label" x="225" y="96">(Indonesia)</text>
    <text class="edge-label" x="380" y="76">Ethiopian crash,</text><text class="edge-label" x="380" y="96">fleet grounded</text>
    <text class="edge-label" x="535" y="76">FAA clears the</text><text class="edge-label" x="535" y="96">MAX again</text>
    <text class="edge-label" x="690" y="76">door plug blows</text><text class="edge-label" x="690" y="96">out of a MAX 9</text>
    <text class="edge-label" x="380" y="150">oversight delegated to the maker, then a quality failure, then the same again</text>
  </svg>
  <figcaption>Fixing the software did not fix the oversight</figcaption>
</figure>

The book reports the fix: MCAS reads both sensors, fires once per flight with limited force; sensors are checked before flight, pilot training is updated, and the FAA, not Boeing, inspects each new plane.

### Since the book

- **November 2020:** the FAA cleared the 737 MAX to fly again, after about twenty months grounded. Other regulators followed with their own conditions.
- **5 January 2024:** a **door plug** (the panel that fills an unused emergency-exit opening) blew out of an Alaska Airlines 737 MAX 9 shortly after take-off. Nobody died. The US investigators' preliminary findings were that the plug's retaining bolts were missing after it had been removed for repair in the factory, with no record of the work. This was not an MCAS-type design flaw. It was a **process** failure: a job done without paperwork, then not inspected. The FAA froze any increase in 737 production and audited the firm.

The lesson is the one the book draws earlier: it is not enough to treat safety as a technical testing matter. Incentives, institutions and power count. Regulators get captured; checks designed to reduce risk become compliance exercises that firms pass at the minimum cost; and the cure is not "aerospace engineering versus software engineering" or "safety versus security", but engineers who understand the whole system.

> **Key idea:** pre-market testing can't carry medical or aviation safety on its own. You need standard interfaces, watchful post-market surveillance, and a regulator that has not been captured by the firm it checks. New rules such as the SBOM requirement bring the patching culture of software into hardware that used to be tested once and forgotten.
