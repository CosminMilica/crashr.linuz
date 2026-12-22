---
title: "Place & time"
order: 5
level: resilience
summary: "Two more ways to shrink the blast radius: keep trust and keys inside a location, and make stolen credentials expire."
topics: ["location separation", "key isolation", "rotation", "short-lived credentials"]
takeaways:
  - "Cut each identity three ways: by role, by location and by time."
  - "Location: separate identities per site, no single-homed backend, one certificate per site, tighter limits on control-plane APIs."
  - "Give each location its own root of trust and keep its key encryption keys local, so one break-in forges identities only there."
  - "Location is a useful input but no proof of trust; a device in your datacenter is not trusted for that reason."
  - "Short lifetimes make a stolen secret die on its own, but monitor credential age so a failing rotation does not take you down."
---

## Three cuts through one identity

Role is the first way to compartmentalize. Location and time are the other two. A well-cut workload identity answers all three questions:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>photos-api</code><small>role: who</small></span>
    <span class="part part--2"><code>eu-west-1</code><small>location: where</small></span>
    <span class="part part--3"><code>expires in 1h</code><small>time: until when</small></span>
  </div>
  <figcaption>A credential that is valid for one role, one place and a short time can be abused in only that one corner</figcaption>
</figure>

## Location separation

Many bad events have a place: a fire, a fibre cut, a flooded region, an intruder who walked into one building. An attacker with a foothold in one place should not be able to reach all the others. Practical rules:

| Rule | Example |
|---|---|
| run the same service as **separate identities** per location | `photos-api` in region A cannot read region B's store |
| no region depends on a **single-homed** backend elsewhere | a global service must not need a database that lives in one datacenter |
| split secrets by location | one TLS certificate per site, not one for the fleet; if a site is compromised, drain it, revoke only its certificate and keep the others serving |
| restrict **control-plane** APIs more than user-facing ones | user traffic may be global, while admin calls are accepted only from expected places; the limit is set per API call |
| line up physical and logical borders | separate networks for office space (visitors, conference rooms) and production, and ideally separate buildings |

### Isolation of trust and of keys

For location to mean something, each location needs its own **root of trust**: its own certificate authority, or its own signing service, that only certifies workloads running there. Each machine knows the list of location roots and what each root is allowed to vouch for, so it can spot an identity that claims to be from somewhere it is not. Compromising one root only forges identities in its location, and you can revoke that location by pushing an updated list. A single central authority would be a prize for the attacker.

Do the same for encryption. Keep each location's **key encryption keys** in that location, with access rules (ACLs) that check the caller's location. Then a stolen copy of the ciphertext is useless elsewhere. In cloud terms: separate keys per region or per account, with a key policy that names who may use them. Moving from one global key tree to local ones is gradual, and a branch is only isolated once every key above it is local too.

> **Note:** location is a useful input, but weak as proof of trust. A device on your office network, or in your datacenter, is not trusted for that reason. Zero-trust designs authenticate every device and workload and check its state, whatever network it sits on. The book tells of a red team that left a wireless device in a rack: a helpful technician later tidied its cables, assuming it was legitimate. Physical places are no proof.

## Time separation

An attacker who stole a key or token holds it for as long as it stays valid. **Short lifetimes** and **rotation** cap that window in three ways:

1. They force the intruder to keep coming back for new secrets, and every visit is a chance to be seen.
2. Even if nobody notices the theft, the hole that leaked the secret may well get patched in the meantime, and the old secret then stops working.
3. They keep rotation itself well-practised, so you can do it under pressure.

Today's tools make this easy to adopt: cloud and Kubernetes workload identities that issue tokens lasting minutes or hours, OIDC federation instead of stored cloud keys in CI (see [OIDC federation]({{ site.baseurl }}{% link _cicd/16-02-oidc-federation.md %})), automatic certificate renewal with ACME, and secret managers that hand out short-lived database passwords. Public web certificates have been getting steadily shorter-lived under browser and CA industry rules, which makes automated renewal a requirement.

The risk is the other side of the coin. If a credential expires by the wall clock and the rotation job has been failing quietly, the expiry takes your service down. So:

- monitor the **age** of every credential and alert long before expiry;
- keep a window where old and new keys both work, and shut the old one only after checking nobody uses it;
- balance the frequency of rotation against what happens when the mechanism fails.

The Recovery section returns to expiry, time and revocation.

> **Key idea:** cut each identity three ways: one role, one location, one short lifetime. Location-bound roots of trust and keys mean a local break-in stays local; short-lived credentials mean a stolen secret dies on its own, provided you watch rotation so it does not take you down first.
