---
title: "Handling secrets"
order: 6
level: configuration
summary: "Good practice for Secrets from both sides: what cluster administrators set up, what developers do in their manifests and code, and alternatives that avoid long-lived Secrets."
topics: ["least privilege", "encryption at rest", "external stores", "alternatives"]
takeaways:
  - "Secrets stay safe only if all three layers hold: careful manifests and code, tight RBAC, and encrypted storage."
  - "Permission to create Pods in a namespace is permission to read every Secret there."
  - "Grant `get` on named Secrets, not `list` or `watch`, since both return every value."
  - "Once a Secret reaches the API it is an ordinary Secret; external stores move the master copy, not the in-cluster exposure."
  - "Ask first whether a short-lived token or an outside secret service can replace a long-lived Secret."
---

## Three layers, three owners

A Secret is safe only if every layer around it holds. Each layer has a different owner, and a gap in any of them undoes the others.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Applications and manifests</span><span class="stack-mode">developers</span></div>
    <ul><li>Mount a Secret only into the container that needs it. Do not log it. Do not commit it. Prefer files over environment variables.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">API access</span><span class="stack-mode">platform team</span></div>
    <ul><li>RBAC with least privilege: few subjects may <code>get</code>, <code>list</code> or <code>watch</code> Secrets. Separate namespaces. Audit rules that alert on bulk reads.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Storage</span><span class="stack-mode">cluster administrators</span></div>
    <ul><li>Encryption at rest in etcd, tight access to etcd and its backups, and an external store when the data must never live in the cluster.</li></ul>
  </div>
  <figcaption>The Container &amp; Kubernetes Security course goes deep on the lower two; this lesson is the checklist</figcaption>
</figure>

## For developers

| Do | Why |
|---|---|
| mount a Secret into one container, not all | a flaw in the web container cannot read a key meant for the signer; the Pod spec decides this per container |
| split a risky program in two containers | a front end that has no key, plus a small signer container that does, makes a file-read bug much less useful |
| treat the value as sensitive after reading it | do not print it, log it, put it in an error message or send it to a service you do not trust |
| keep Secret manifests out of Git | base64 is not protection: whoever can read the repository can read the value |
| use one Secret per purpose | a database password and a webhook key then have separate owners and lifetimes |
| use `items` and `optional` deliberately | mount only the keys you need; decide what happens if one is missing |
| make a short-lived credential if you can | a token that expires in an hour is worth little to an attacker who finds it next week |

## For cluster administrators

| Do | Why |
|---|---|
| enable encryption at rest | by default etcd holds Secrets in clear text; see [Encryption at rest]({{ site.baseurl }}{% link _ctr/13-02-encryption-at-rest.md %}) |
| grant `get` on named Secrets, not `list` or `watch` | `list` on Secrets also returns every value; `watch` shows them too |
| keep humans away from Secrets | give people the right to run apps, and let the apps read their own Secrets |
| restrict etcd access, including read-only | etcd holds every Secret of the cluster; backups too |
| use namespaces as walls | a Role cannot reach another namespace's Secrets |
| watch the audit log | alert when one subject reads many Secrets in a short time |
| wipe disks that held etcd when you retire them | the data is still on them |
| use TLS between etcd members | Secrets travel between them |

The trap that surprises people: **permission to create Pods is permission to read Secrets.** A user who may not read `shop-db` directly can still start a Pod that mounts it and prints it, or create a Deployment that does the same. Treat "create Pods in this namespace" as "can read every Secret in this namespace". The Container & Kubernetes Security course lists these [paths]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}) in detail.

## Do you need a Secret at all?

Often a Secret is the first answer, not the best one. Consider these alternatives:

| Instead of a Secret | When |
|---|---|
| ServiceAccount token | a workload must prove who it is to another service in the same cluster; the token is short-lived and bound to the Pod |
| a secret service reached over HTTPS | a vault or similar tool hands out the value after the Pod authenticates, for example with its ServiceAccount token |
| certificates from a custom signer | Pods need X.509 identity; a signer issues them through CertificateSigningRequests |
| a device plugin for node-local crypto hardware | trusted Pods land on nodes with a Trusted Platform Module that you configured outside the cluster |

You can mix them. One combination: an operator in the cluster asks an outside service for tokens with a short life and stores each one in a normal Secret. The Pods only read a Secret and know nothing about how it was issued or refreshed.

The same idea works with an external secret store. Tools in the cluster sync from the store into Secrets, or mount the values directly into Pods through the Secrets Store CSI driver (a DaemonSet that lets the kubelet fetch values from outside). The Container & Kubernetes Security course compares the [external stores]({{ site.baseurl }}{% link _ctr/13-04-external-stores.md %}) and covers [rotation]({{ site.baseurl }}{% link _ctr/13-05-rotation.md %}), and the GitOps course shows how to keep Secrets in Git safely with [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}) and [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}).

> **Note:** Whatever the source, once a Secret reaches the API it is an ordinary Secret object again, with all the rules above. External stores move the master copy and the rotation, not the exposure inside the cluster.

> **Key idea:** Protect Secrets in three layers: careful manifests and code, tight RBAC, and encrypted storage. Remember that anyone who can create Pods in a namespace can read its Secrets, and consider an alternative that makes the credential short-lived or keeps it outside the cluster.
