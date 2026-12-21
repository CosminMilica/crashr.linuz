---
title: "Cheat sheet"
order: 9
level: crypto-engineering
summary: "Section 20 on one page: disk encryption, Signal, Tor, HSM API attacks, enclaves, blockchains and the crypto dreams that failed."
topics: ["cheat sheet"]
---

## Crypto engineering on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-01-disk-encryption.md %}">Disk encryption</a></h3>
    <dl>
      <dt>Protects</dt><dd>a lost or stolen device, not a running one</dd>
      <dt>Key chain</dt><dd>password or TPM → disk key in RAM → XTS-AES sectors</dd>
      <dt>Attacks</dt><dd>offline guessing, cold boot, TPM bus sniffing, downgrades</dd>
      <dt>Lifecycle</dt><dd>recovery keys, swap, hibernation, upgrades, resale</dd>
      <dt>Fix</dt><dd>pre-boot PIN, slow KDF (Argon2id), platform integration</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-02-signal.md %}">Signal</a></h3>
    <dl>
      <dt>X3DH / PQXDH</dt><dd>start a session with someone offline via prekeys</dd>
      <dt>Double ratchet</dt><dd>fresh keys per message</dd>
      <dt>Properties</dt><dd>forward secrecy and post-compromise security</dd>
      <dt>Weak spot</dt><dd>is that really Bob? safety numbers, key transparency</dd>
      <dt>Metadata</dt><dd>sealed sender, private groups, usernames</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-03-tor.md %}">Tor</a></h3>
    <dl>
      <dt>Circuit</dt><dd>guard, middle, exit; no relay knows both ends</dd>
      <dt>Onion services</dt><dd>the server hides too, .onion addresses</dd>
      <dt>Limit</dt><dd>an observer at both ends can correlate traffic</dd>
      <dt>Real breaks</dt><dd>bad exits, browser exploits, Sybil relays, user mistakes</dd>
      <dt>Censorship</dt><dd>bridges and pluggable transports (Snowflake)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-04-hsm-api-attacks.md %}">HSM API attacks</a></h3>
    <dl>
      <dt>Setup</dt><dd>master keys inside, working keys outside, typed by master key</dd>
      <dt>Key-type confusion</dt><dd>xor-to-null-key turns one key type into another</dd>
      <dt>Other flaws</dt><dd>backward compatibility, check values, differential protocols</dd>
      <dt>Root cause</dt><dd>featuritis: each new transaction is a new oracle</dd>
      <dt>Fix</dt><dd>small APIs, key blocks binding keys to use, hostile host</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-05-building-on-enclaves.md %}">Building on enclaves</a></h3>
    <dl>
      <dt>Idea</dt><dd>a small HSM inside the CPU</dd>
      <dt>Attestation</dt><dd>the vendor's key vouches for the code that runs</dd>
      <dt>You inherit</dt><dd>vendor keys, microcode bugs, side channels</dd>
      <dt>Today</dt><dd>confidential VMs, Apple Private Cloud Compute</dd>
      <dt>Rule</dt><dd>name who you hide from; publish what runs inside</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-06-coins-and-contracts.md %}">Coins & contracts</a></h3>
    <dl>
      <dt>Bitcoin</dt><dd>UTXOs, proof of work, longest chain, ~6 blocks to settle</dd>
      <dt>Ethereum</dt><dd>proof of stake since the Merge (2022)</dd>
      <dt>Wallets</dt><dd>lost or stolen keys; seed phrases, multisig</dd>
      <dt>Miners and builders</dt><dd>51% attacks, MEV and reordering</dd>
      <dt>Smart contracts</dt><dd>bugs can't be patched (The DAO, bridges)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-07-channels-and-exchanges.md %}">Channels & exchanges</a></h3>
    <dl>
      <dt>Lightning</dt><dd>payment channels that drift into hubs</dd>
      <dt>Exchanges</dt><dd>became banks: FTX, hacks, Bybit</dd>
      <dt>Crime</dt><dd>ransomware, scams, laundering, North Korean theft</dd>
      <dt>Regulation</dt><dd>travel rule, MiCA, GENIUS Act</dd>
      <dt>Test</dt><dd>would a signed log run by a trusted party do?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/20-08-failed-dreams.md %}">Failed dreams</a></h3>
    <dl>
      <dt>Blockchain voting</dt><dd>Moscow 2019, Voatz: both broken</dd>
      <dt>Why</dt><dd>elections are stolen via rules, rolls, coercion, devices</dd>
      <dt>What works</dt><dd>paper ballots and risk-limiting audits</dd>
    </dl>
  </section>
</div>
