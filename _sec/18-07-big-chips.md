---
title: "Big chips"
order: 7
level: tamper-resistance
summary: "Security inside FPGAs, systems-on-chip, TPMs, phone security processors and CPU enclaves, the attack paths into them, and how far tamper resistance really goes today."
topics: ["TPM", "secure enclave", "FPGA", "fault injection"]
takeaways:
  - "Clipper pattern: the chip held but the protocol failed, since a 16-bit LEAF check fell to about 65,000 tries."
  - "Big chips fail at the edges: upgrade paths that brick or roll back, bus sniffing, copied storage, a glitch that skips one check."
  - "The iPhone 5c attack copied the flash and reset the retry counter; the fix keeps the counter in a secure processor."
  - "A discrete TPM sends the disk key over a few wires in clear, so use a pre-boot PIN or a TPM inside the CPU."
  - "Design so one chip's secrets gain one device, not the fleet; a good single-chip product now falls to a determined attacker."
---

## Clipper: the protocol broke first

Security functions now sit inside much larger chips, used for manufacturing control, accessory control and secure boot. An early ancestor was the US government's **Clipper** chip (1993), a proposed DES replacement with **key escrow**. Every message carried a **Law Enforcement Access Field** (LEAF) so the FBI could recover the session key:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> chip ID </code><small>which chip</small></span>
    <span class="part part--2"><code> wrapped session key </code><small>readable with the escrowed key</small></span>
    <span class="part part--3"><code> 16-bit check </code><small>binds LEAF to session</small></span>
  </div>
  <figcaption>The whole field was protected with a "family key" shared by every Clipper chip, so the chip had to be tamper-resistant</figcaption>
</figure>

The tamper resistance was never broken in public. The protocol was: in 1994 Matt Blaze showed that a 16-bit check can be satisfied by trial and error, about 65,000 tries, so you could send a bogus LEAF that told the government nothing. This is a common pattern: **the chip holds, the protocol around it fails**.

## Fuses and FPGAs

Clipper stored its secrets in **antifuses**: a high-voltage pulse melts a conducting path between two metal layers. Fuses still hold keys today: every iPhone's chip, for example, carries its own AES key fused in at the factory. Attackers have three ways in:

| Approach | How | Limit |
|---|---|---|
| **revive the test circuit** | every fuse chip has a read-back circuit for programming, usually disabled by blowing one fuse; find it (optical probing helps) and repair or bridge it with a focused ion beam or probe needles | needs samples and a programmer; also works on flash and EEPROM parts |
| **read the fuses directly** | strip the chip layer by layer; a chemical stain makes blown fuses visible | destructive, so of little use when every device has its own key |
| **side channels and faults** | power analysis on the crypto engine; optical fault induction to get the key a bit at a time | larger chips often skipped the patented power-analysis defences smartcards use |

**Secure FPGAs** became big business when firms moved manufacturing to low-cost contractors but wanted to keep one critical part under control, against overbuilding and counterfeits. An SRAM FPGA loses its configuration at power-off, so it loads an encrypted **bitstream** and decrypts it with a key held in on-chip non-volatile memory; a flash FPGA keeps the whole bitstream on chip. Either way, fuses lock the key and the security settings.

Watch the **upgrade path**, which is also a denial-of-service path:

- a part with room for only one bitstream must read the upgrade twice (once to check it, once to program it); a bad second read leaves a **dead product**;
- allowing **rollback** lets customers escape upgrades by replaying old bitstreams;
- a random "bitstream" can create short circuits and **brick** the part, so an attacker who can push upgrades can destroy your installed base.

A secure bitstream loader, or a larger part that holds the old and new images at once, avoids these.

*Update:* in 2020 the **Starbleed** attack showed that the bitstream encryption of a whole family of Xilinx FPGAs (7-series and Virtex-6) could be defeated through the configuration interface. The flaw is in silicon, so it can't be patched in parts already deployed.

## Security logic in systems-on-chip

The second kind of big chip is a **system-on-chip** (SoC) with authentication logic built in. Sony's PlayStation 2 (2000) ran a challenge-response protocol, MagicGate, between its graphics chip and chips in genuine accessories. Consoles were sold cheaply and paid for by royalties on games and memory cards, so the aftermarket was worth attacking; the protocol was kept simple and randomised, and it took years and millions of dollars to beat. Logic that needs shields and obfuscation in a small chip can simply hide among billions of transistors in a big one.

The same logic spread to accessory control in other industries and to **feature locking**: one product sold at several performance levels. In 2017 Tesla remotely unlocked extra battery range for owners fleeing Hurricane Irma, showing the capacity had been there all along.

*Update:* paid feature unlocks are now common in cars. BMW's 2022 heated-seat subscription drew enough anger that it dropped the idea in 2023.

## Attack paths into big chips

| Path | Example | Why it works |
|---|---|---|
| **read the memory** | flash read-out with a scanning electron microscope (passive voltage contrast, described earlier in this section) on the OmniPod insulin pump, so patients could control their own dosing | memory cells are large and regular, even when the logic is a sea of gates |
| **abuse encrypted computing** | Markus Kuhn's **cipher instruction search** on the DS5002 (1995): it encrypted its memory bus, but by feeding guessed instruction bytes and watching the output port he tabulated the encryption, then ran a program that dumped all memory. A 2017 attack on a car SoC injected wrong opcodes the same way | encryption hides data, not the effects of executing it |
| **mirror the storage** | the 2016 iPhone 5c case (below) | the counter that limits guesses lives in memory you can copy |
| **watch it glow** | **optical emission analysis**: switching transistors emit faint infrared light. A photomultiplier sold to amateur astronomers, plus a raised supply voltage to make the chip brighter, read AES round keys off the bus of an FPGA designed with the author's help | light leaks from the back of the chip; it also shows where to aim a laser or a probe |
| **glitch it** | brief dips in the supply voltage make the CPU skip a check, such as the one that locks the debug port | the check is one branch that a fault can skip |

*Update:* voltage glitching has become cheap and routine. In 2020 researchers bypassed the debug-port lock of Nordic's widely used nRF52 microcontrollers, and in 2021 the same kind of glitch dumped and modified the firmware of Apple's AirTag, which uses one. Also in 2020, Kraken's lab pulled the seed out of Trezor hardware wallets, which had no secure element, in minutes with physical access. Defences are glitch detectors and checks repeated in hardware, which newer silicon adds.

### The iPhone 5c

In 2016 the FBI demanded that Apple write a special iOS to unlock the San Bernardino shooter's iPhone 5c, saying there was no other way. Sergei Skorobogatov showed one within months. The fused AES key in the SoC could be read only by destroying the chip, but there was no need:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="NAND mirroring: desolder the phone's flash chip and copy its image, try about six passcodes until the phone starts slowing down, restore the saved image, which resets the failed-attempt counter, and go back to guessing.">
    <defs><marker id="nandmirror-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 35H253" marker-end="url(#nandmirror-head)" />
    <path class="edge" d="M465 35H507" marker-end="url(#nandmirror-head)" />
    <path class="edge" d="M613 57V95H360V59" marker-end="url(#nandmirror-head)" />
    <text class="edge-label" x="486" y="88">counter reset</text>
    <g class="node node--muted"><rect x="1" y="13" width="210" height="44" rx="8" /><text x="106" y="35">copy NAND image</text></g>
    <g class="node node--call"><rect x="255" y="13" width="210" height="44" rx="8" /><text x="360" y="35">try ~6 passcodes</text></g>
    <g class="node node--proc"><rect x="509" y="13" width="210" height="44" rx="8" /><text x="614" y="35">restore image</text></g>
  </svg>
  <figcaption>The flash is encrypted with the phone's own key, but nothing stops you putting old ciphertext back</figcaption>
</figure>

With a socketed or emulated flash chip the loop gets fast. Phones since then keep the retry counter inside a secure processor with its own protected storage, precisely so it can't be rolled back (see [Apple & Android]({{ site.baseurl }}{% link _sec/06-04-apple-and-android.md %})).

*Update:* the book says the FBI finally used Cellebrite with the **checkm8** boot ROM bug, but checkm8 was only published in 2019. Reporting in 2021 named a small Australian firm, Azimuth Security, which used a chain of software exploits.

## Security chips in today's computers

Since the book, the root of trust in most computers and phones has moved closer to, or into, the main processor. [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}) covers how TrustZone, SGX and confidential VMs work; here the question is how well each resists someone holding the hardware.

| Kind | Examples | Where the secret sits | Notable breaks |
|---|---|---|---|
| **secure element** | SIM and eSIM, EMV chip, payment chip in phones, hardware wallet chip | a separate smartcard-grade chip, the best physical protection on this list | mostly through the interface or the software around it (next module) |
| **discrete TPM** | TPM 2.0 chips from Infineon, ST, Nuvoton; required by Windows 11 (2021) | a smartcard-class chip on the motherboard bus | **bus sniffing** of BitLocker keys when no PIN is set (shown in 2019, and in 2024 with a board costing about $10); ROCA (2017) weak RSA keys; TPM-Fail (2019) timing leak of ECDSA nonces in an ST chip |
| **firmware TPM** | Intel PTT, AMD fTPM | the CPU's built-in security processor | TPM-Fail also hit Intel's fTPM; **faulTPM** (2023) glitched AMD's security processor and extracted the fTPM's secrets |
| **on-die security processor** | Microsoft **Pluton** (AMD Ryzen from 2022, Snapdragon X, some Intel Core Ultra) | inside the CPU, firmware updated by Microsoft | no bus to sniff; criticism is about who controls its firmware |
| **phone security processor** | Apple **Secure Enclave** (2013), Google **Titan M2** (Pixel 6, 2021), Android **StrongBox** (2018) for keys in a separate chip | own core or chip with its own boot ROM, memory and fused key | forensic firms sell unlocking tools that exploit software bugs; checkm8 (2019) gives a permanent foothold in older iPhones' main boot ROM |
| **TrustZone TEE** | Qualcomm QSEE, Trustonic, OP-TEE | a "secure world" on the main CPU, sharing its caches | bugs in trusted apps; **CLKSCREW** (2017) faulted the secure world from software by abusing clock and voltage controls |
| **SGX enclave** | Intel Xeon; dropped from client CPUs from 2021 | encrypted memory, CPU package as the boundary | Foreshadow (2018), **Plundervolt** (2019, undervolting from software), SGAxe (2020, stole attestation keys), ÆPIC Leak (2022) |
| **confidential VM** | AMD SEV-SNP, Intel TDX, Arm CCA | a whole VM in encrypted memory | **BadRAM** (2024) and memory-bus interposers (2025); physical attacks are declared out of scope |

Three lessons stand out:

- **The bus is the weak spot of a separate chip.** A discrete TPM hands the disk key to the CPU in clear over a few wires. Use a pre-boot PIN, or a TPM inside the CPU.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="The discrete TPM checks the boot measurements and sends the disk encryption key to the CPU over the motherboard bus. A cheap probe clipped to the bus reads the key in clear. With a pre-boot PIN the key is not released without the PIN.">
    <defs><marker id="tpmbus-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M509 35H213" marker-end="url(#tpmbus-head)" />
    <path class="edge" d="M360 37V87" marker-end="url(#tpmbus-head)" />
    <text class="edge-label" x="360" y="22">disk key, in clear</text>
    <text class="edge-label" x="433" y="68">LPC or SPI bus</text>
    <g class="node node--proc"><rect x="1" y="13" width="210" height="44" rx="8" /><text x="106" y="35">CPU, boot loader</text></g>
    <g class="node node--ok"><rect x="511" y="13" width="208" height="44" rx="8" /><text x="615" y="35">discrete TPM</text></g>
    <g class="node node--call"><rect x="255" y="89" width="210" height="44" rx="8" /><text x="360" y="111">$10 bus probe</text></g>
  </svg>
  <figcaption>The TPM did its job, checking what booted; the key then crossed open wires</figcaption>
</figure>

- **Software can now do hardware attacks.** Plundervolt and CLKSCREW induced faults by abusing power-management controls, with no physical access at all.
- **Attestation is only as strong as the weakest chip.** **Remote attestation** has a chip sign a report of the code it runs with a key its vendor certified ([Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})). Extract one chip's attestation key, as SGAxe did, and you can vouch for fake enclaves until the vendor revokes it.

## Where things stand

The book tracks how hard it is to break a good single-chip product:

| Edition | The author's verdict |
|---|---|
| 2001 | no technology he knew of could stop a skilled, determined attacker |
| 2008 | still nearly true, but you might face a year's delay, over a million dollars and no certainty of success |
| 2020 | attackers are catching up again |

Why the reversal: security chips were stuck at around 100 nm while chip-testing tools kept improving; secure boot spread to routers and even the Raspberry Pi, giving students many medium-grade chips to learn on; and demand, especially in China, for compatible products feeds commercial reversing labs and a market in specialist tools. The book predicts the cost of cloning a smartcard will fall through the tens of thousands of dollars, perhaps into the thousands.

Does it matter? Less than it seems:

- **HSMs are moving to the cloud** (AWS, Azure and Google all rent them), so a few providers will run thousands each. The book expects prices and vendor expertise to fall and HSMs to be replaced by crypto chips in guarded data centres.
- **Volume cards need only moderate protection.** Breaking one EMV card or SIM loots one account; the industry already knows how to limit that kind of damage.
- **Pay-TV learned that chips aren't the only lever.** Lawsuits against pirates and the move to broadband did as much as better cards, and gadget makers now lock products in with cloud services and apps rather than tamper-proof parts.

So the book expects more crypto chips with indifferent physical protection, built to pass certification and no further. You will build systems from **grey-box components**: chips whose keys and algorithms can be extracted with some effort. Accessory control (printers, but now also cars and medical devices) stays the hardest battlefield, though a device that goes online now and then is far easier to protect than an offline satellite TV card. The real question is how to stop one break from **scaling**.

> **Key idea:** a security function inside a big chip usually fails at its edges: the protocol, the upgrade path, the bus, the memory it trusts, or a voltage glitch, rather than through the silicon itself. Design so that extracting one chip's secrets gains the attacker one device, not the whole fleet.
