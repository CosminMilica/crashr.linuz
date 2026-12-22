---
title: "Cheat sheet"
order: 4
level: lab-setup
summary: "Section 2 on one page: registry, Git host and local cluster commands."
topics: ["cheat sheet"]
---

## Lab setup on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/02-01-registry.md %}">Registry</a></h3>
    <dl>
      <dt><code>docker login HOST -u USER --password-stdin</code></dt><dd>log in with a token read from stdin</dd>
      <dt>credential</dt><dd>token or robot account, scoped to your repositories</dd>
      <dt><code>host/ns/repo:tag</code></dt><dd>image name; no host means Docker Hub</dd>
      <dt><code>repo@sha256:...</code></dt><dd>pin by digest, it never moves</dd>
      <dt>tag</dt><dd>movable label, not an identity</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/02-02-git-host.md %}">Git host</a></h3>
    <dl>
      <dt>Fork</dt><dd>your own copy of the course repo</dd>
      <dt><code>git clone git@HOST:USER/REPO.git</code></dt><dd>clone your fork, not upstream</dd>
      <dt><code>git remote add upstream URL</code></dt><dd>follow the original repo</dd>
      <dt><code>ssh-keygen -t ed25519</code></dt><dd>new key; upload the <code>.pub</code> file only</dd>
      <dt>token</dt><dd>one repository, least access, with an expiry</dd>
      <dt>password</dt><dd>never used for Git or the registry</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/02-03-local-cluster.md %}">Local cluster</a></h3>
    <dl>
      <dt><code>kind create cluster --name gitops</code></dt><dd>cluster in containers; context <code>kind-gitops</code></dd>
      <dt><code>minikube start -p gitops --driver=docker</code></dt><dd>cluster by profile; context <code>gitops</code></dd>
      <dt><code>kubectl config current-context</code></dt><dd>check before every change</dd>
      <dt><code>kubectl config use-context NAME</code></dt><dd>switch the target</dd>
      <dt><code>export KUBECONFIG=FILE</code></dt><dd>dedicated kubeconfig for the lab</dd>
      <dt><code>kind delete cluster --name gitops</code></dt><dd>throw the lab away</dd>
    </dl>
  </section>
</div>
