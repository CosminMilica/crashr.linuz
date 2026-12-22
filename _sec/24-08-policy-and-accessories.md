---
title: "Policy & accessories"
order: 8
level: copyright-drm
summary: "How the IP lobby built the DMCA and takedown regimes, what DRM did to ordinary rights, who actually benefited, and how the same technology moved into printers, tractors and cars: accessory control and right to repair."
topics: ["DMCA", "takedown", "accessory control", "right to repair"]
takeaways:
  - "DRM moved copyright rules into code, and the DMCA made circumventing it an offence, a right over access called paracopyright."
  - "Notice and takedown is cheap to abuse, and EU Article 17 pushes big platforms toward automatic upload filters."
  - "A rich lobby is stopped by another rich lobby, not by outrage."
  - "When two industries are tied together, the more concentrated one captures the gain, which turned out to be the platforms."
  - "Printer, tractor, phone and car lock-ins are the same control tech; repair law and competition law are the correction."
---

## From copyright to "paracopyright"

Copyright law once let you do ordinary things: lend a book, copy for personal use, quote. DRM moved the rules from statute into **code**. Laws then protected the code: the US **DMCA** (1998) made it an offence to circumvent a protection mechanism, and the EU Copyright Directive of 2001 did the same, as both countries' treaty obligations to WIPO required. Legal scholars call the resulting bundle of rights **paracopyright**: a right over **access** that is stronger than the copyright underneath, and doesn't care whether you were doing something the law allows.

The book argues that copyright rules are now made by programmers at the big platforms rather than by legislators. Typical examples:

- **ebooks are licences, not objects.** Amazon once removed two Orwell titles from customers' Kindles after a rights dispute.
- **fair use and fair dealing erode**, since a technical control can't tell a lawful private copy from an unlawful one. Even ripping your own CD is, in some countries, technically unlawful and tolerated.
- **everyone is now a potential infringer**: one academic calculated that a typical law professor commits dozens of infringements a day. Copyright was tolerable because it was rarely enforced against private people; technology makes enforcement possible.
- **privacy**: a book, a record or a film used to be bought for cash. Digital stores and ebook readers keep a record of what you read, watch and listen to, which can be subpoenaed and used for marketing.

## Takedown

The platforms' legal shelter in the USA is a **safe harbour** in the DMCA (section 512): a host is not liable for users' infringement if it removes material when notified (**notice and takedown**). The user can send a **counter-notice**, and the item is restored after a waiting period unless the rights holder sues. In practice many hosts simply remove the content or terminate the account.

> **Note:** the book credits section 230 of the Communications Decency Act for this. Section 230 does not cover copyright claims; the copyright safe harbour is the DMCA's own, so the reasoning is related but the law is different.

The book reports that a handful of rights holders account for most takedown requests to Google (over a billion a year from the top three), often for links that Google doesn't even host, and a large share of the requests lead to nothing being removed (Google's transparency report shows the figures). The same machinery censors legitimate speech when a complaint is false or hostile.

*Update:* the EU went further. **Article 17** of the **Directive on copyright in the Digital Single Market** (adopted 2019, to be applied by member states from mid-2021) makes large sharing platforms **directly responsible** for what users upload unless they obtained a licence or made best efforts to get one, made best efforts to block works the rights holders identified, and acted quickly on notices. In practice that means automatic **upload filters** like Content ID (see [Marks & watermarks]({{ site.baseurl }}{% link _sec/24-07-marks-and-watermarks.md %})), with safeguards for quotation and parody. Critics warned about over-blocking; supporters said the platforms had profited from works they never paid for. The EU's Court of Justice upheld the article in 2022 but required that the safeguards for lawful uses work in practice.

## The IP lobby

The book traces the modern "intellectual property" lobby to **pharmaceutical firms** in the 1970s that wanted their patents enforced in countries like Brazil and India. They allied with the film and music industry, luxury-goods makers and software firms and persuaded the US government to use **trade pressure**. The results were **TRIPS** (1995, at the WTO) and the two **WIPO** treaties (1996), which the DMCA and the EU directive implemented.

Opposition came when ordinary people felt the effects:

| Episode | What it showed |
|---|---|
| the arrest of a Russian programmer at a US conference at Adobe's request (2001) | selling a circumvention tool could be a crime even for a foreign visitor; this chilled security research |
| the RIAA's attempt to stop a paper on weaknesses in a marking scheme, after the industry had challenged the public to break it | researchers sued, and academic freedom won |
| a book on hacking the first Xbox, dropped by one publisher and printed by another | the "anti-circumvention" law reached speech |
| the 2003-04 EU enforcement directive | opponents formed a coalition (generic drug makers, supermarkets, consumer groups) and the criminalisation of patent infringement collapsed |

The book draws a plain lesson: **a rich lobby is stopped by another rich lobby**, not by outrage from professors and activists. The episode also created European digital-rights NGOs such as EDRi.

The terms of protection kept growing too: from a few decades to the author's life plus 70 years, with the cynics noting that extensions arrived whenever a famous character neared the public domain. The book doubts that expiry or Creative Commons solves everything, because preservation costs money, and digital archives cost more than a salt-mine of film cans. Mass-digitisation efforts (the Internet Archive, Google Books) ended in lawsuits. *Update:* publishers sued the Internet Archive over its controlled digital lending of scanned books; courts ruled against the Archive (first instance in 2023, upheld on appeal in 2024) that this was not fair use.

## Who benefits?

In 2005 an economist at Google asked a DRM conference: **who gains** when you tie two industries together technically? Economic theory says the **more concentrated** industry captures the gain, and the platform side (a few device and operating-system makers) was more concentrated than the music industry. Within a year the music companies were lobbying governments to make Apple open its DRM.

What followed matched the prediction: the majors lost market power to Apple, Amazon and Spotify, and Netflix became dominant in video. Artists lost the old gatekeeper, and live performance, which was always where most of the money came from, grew. Streaming itself raised a fairness issue: if pay-outs are **pro rata to total plays**, the subscriber who plays one megastar all day funds the megastar, and the listener of small artists funds them too. The book gives the example of a heavy pop listener and a light folk listener paying the same and the pop star receiving many times more. Some services have since tried per-user payments; the debate continues.

## Accessory control

The **razors-and-blades** model (subsidise the razor, profit on the blade) came to computing with game consoles, then to **printer cartridges** (from 1996). The electronics grew more intrusive: a printer detects a third-party or refilled cartridge and drops quality or refuses to print; cartridges expire or carry electronic ink counters; and there is **region coding**, so a US cartridge fails in a printer bought in the UK. Oscilloscopes sell memory as software unlock options.

Two US cases settled that **reverse-engineering authentication chips is not a DMCA violation** in itself: the printer maker Lexmark lost against a chip cloner (2004), and so did Chamberlain, a garage-door-opener maker, against a rival opener (2004). That left a free market in cryptography: the firm hires the best cryptographers to build the chip, and rivals hire cryptanalysts to clone it (compare [Smartcards]({{ site.baseurl }}{% link _sec/18-04-smartcards.md %}) and the tamper-resistance jobs in [Worth protecting]({{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %})).

### Is it a problem?

The book changed its mind between editions. Economics says it depends on competition: if the printer market is competitive, cheap printers compensate for dear ink. But as more industries become software industries, they develop the **monopoly tendencies** of [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %}) and [Links and lock-in]({{ site.baseurl }}{% link _sec/08-06-links-and-lock-in.md %}), and tying a product to a vendor-authorised part or service becomes anticompetitive. Two further arguments:

- **Sustainability**: tying mechanisms shorten product lives. A fridge that disables its water filter every six months, or a "smart" device that becomes a brick when the vendor shuts down its server, produces waste.
- **Safety**: in the pandemic, hospitals short of respirator batteries could not buy cheaper compatible ones from other makers because the original batteries carried authentication chips. The fix was competition: other makers and an open-design respirator.

| Domain | Example of control | Pushback |
|---|---|---|
| printers | third-party cartridges refused, sometimes after a **firmware update** | class actions and regulator interest in several countries, with mixed outcomes |
| tractors | repair software restricted to authorised dealers (a call-out fee plus an hourly rate to approve a spare part) | the US **FTC** sued the manufacturer **John Deere** in 2025 (with some state attorneys general), alleging it unlawfully restricted repair; the case is a test of how competition law treats repair locks |
| phones and laptops | **parts pairing**: a replaced screen or battery is rejected unless the vendor authorises it | state laws, including **Oregon's** 2024 law restricting it |
| cars | features built in but locked behind a **subscription** | **BMW** announced heated-seat subscriptions in 2022 and drew heavy criticism; it said in 2023 that it would stop offering them in new cars |

### Since 2020: right to repair

- **EU Right to Repair Directive (2024).** It obliges manufacturers to repair certain products outside warranty and not to use contract terms, hardware or software techniques that impede repair with independent parts (member states must transpose it by mid-2026). Separately, EU **ecodesign rules** for phones and tablets that apply from June 2025 require spare parts and software updates for years after sale.
- **US states.** **New York** passed a Digital Fair Repair Act (signed December 2022, in force from 2023-24), **California** a broad law covering electronics and appliances (signed 2023, in force from 2024), and **Oregon's** law limits parts pairing. Several states have farm-equipment laws.
- **DMCA section 1201 exemptions.** The Library of Congress reviews the circumvention ban every three years and has repeatedly renewed and widened exemptions that allow circumvention for **repair** of vehicles, consumer devices and medical devices.
- **Vendors have also shifted** by publishing manuals, selling parts and tools (Apple's self-service repair programme began in 2022).

The same pattern as everywhere in this section: first **code** replaces the rule, then the **law** is rewritten to put the rule back, and the technical control continues to exist for whoever the new rule still allows.

> **Key idea:** DRM moved copyright out of statute and into code, backed by anti-circumvention law, and the same control technology then reached printers, tractors and cars. It benefited platforms more than the content owners it was sold to, and the correction is coming from competition, consumer and repair law rather than from technical fixes.
