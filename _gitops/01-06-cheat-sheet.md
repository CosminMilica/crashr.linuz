---
title: "Cheat sheet"
order: 6
level: introduction
summary: "Section 1 on one page: principles, push vs pull, the loop, and the repo layout."
topics: ["cheat sheet"]
---

## Introduction on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/01-01-what-is-gitops.md %}">What it is</a></h3>
    <dl>
      <dt>Declarative</dt><dd>describe the result, not the steps</dd>
      <dt>Versioned, immutable</dt><dd>full history, protected branches</dd>
      <dt>Pulled</dt><dd>an agent fetches the state itself</dd>
      <dt>Reconciled</dt><dd>the agent keeps comparing and fixing</dd>
      <dt>Tools</dt><dd>Argo CD and Flux, both CNCF graduated</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/01-02-why-gitops.md %}">Why use it</a></h3>
    <dl>
      <dt>Audit</dt><dd><code>git log</code> is the change record</dd>
      <dt>Rollback</dt><dd><code>git revert</code>, the agent applies it</dd>
      <dt>Drift</dt><dd>live state differs from Git: detect, then fix or report</dd>
      <dt>Cost</dt><dd>merges for every change, secrets need care</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/01-03-kubernetes-cicd.md %}">CI and CD</a></h3>
    <dl>
      <dt>CI</dt><dd>build, test, push image, update tag in Git</dd>
      <dt>CD</dt><dd>the in-cluster agent deploys from Git</dd>
      <dt>Push</dt><dd>CI holds cluster credentials, drift unseen</dd>
      <dt>Pull</dt><dd>credentials stay in the cluster, outbound only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/01-04-the-gitops-loop.md %}">The loop</a></h3>
    <dl>
      <dt>Steps</dt><dd>deploy, monitor, detect drift, take action</dd>
      <dt>Repos</dt><dd>app code and manifests kept apart</dd>
      <dt>Flow</dt><dd>app repo, CI, registry, manifests repo, engine, clusters</dd>
      <dt>Wake-up</dt><dd>interval polling, or a webhook for speed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/01-05-devops-and-agility.md %}">Culture</a></h3>
    <dl>
      <dt>Lead time</dt><dd>requirement to running, the number to shrink</dd>
      <dt>Rule</dt><dd>no manual cluster changes as the normal path</dd>
      <dt>Start</dt><dd>one service, one cluster</dd>
      <dt>Measure</dt><dd>merge-to-running time, rollbacks, reverted manual edits</dd>
    </dl>
  </section>
</div>
