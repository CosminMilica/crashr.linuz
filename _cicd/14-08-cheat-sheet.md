---
title: "Cheat sheet"
order: 8
level: pipeline
summary: "Section 14 on one page: the files, the stages, the settings and the rules of the end-to-end pipeline."
topics: ["cheat sheet"]
---

## A pipeline end to end on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-01-pipeline-map.md %}">The map</a></h3>
    <dl>
      <dt><code>ci.yml</code></dt><dd>pull request and merge group; no deploy rights</dd>
      <dt><code>release.yml</code></dt><dd>push to <code>main</code>: build, staging, canary, promote</dd>
      <dt><code>deploy.yml</code></dt><dd>reusable (<code>workflow_call</code>), one deploy for every stage</dd>
      <dt><code>rollback.yml</code></dt><dd>manual, takes an image digest</dd>
      <dt>build once</dt><dd>one image, identified by digest, everywhere</dd>
      <dt>split by trust</dt><dd>untrusted code never meets deploy rights</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-02-pull-requests.md %}">Pull requests</a></h3>
    <dl>
      <dt><code>permissions: contents: read</code></dt><dd>read-only token by default</dd>
      <dt><code>concurrency</code> + cancel</dt><dd>drop superseded runs (not in release)</dd>
      <dt><code>services: postgres</code></dt><dd>real database next to the job, health-checked</dd>
      <dt><code>merge_group</code></dt><dd>trigger needed for merge queues</dd>
      <dt><code>ci-ok</code></dt><dd><code>if: always()</code> gate; the only required check</dd>
      <dt><code>timeout-minutes</code></dt><dd>on every job</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-03-build-and-push.md %}">Build &amp; push</a></h3>
    <dl>
      <dt><code>packages: write</code></dt><dd>only on the build job</dd>
      <dt><code>steps.push.outputs.digest</code></dt><dd>the digest of what was pushed</dd>
      <dt><code>image@sha256:...</code></dt><dd>deploy this, never <code>:latest</code></dd>
      <dt>tag = commit SHA</dt><dd>for humans; the digest is for machines</dd>
      <dt>lowercase name</dt><dd>registry paths cannot have capitals</dd>
      <dt><code>cancel-in-progress: false</code></dt><dd>releases queue, they do not kill each other</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-04-staging.md %}">Staging</a></h3>
    <dl>
      <dt><code>environment: {% raw %}${{ inputs.environment }}{% endraw %}</code></dt><dd>picks variables, secrets and rules</dd>
      <dt><code>id-token: write</code></dt><dd>OIDC, no stored cloud keys</dd>
      <dt>migrate first</dt><dd>a Job, before the rollout</dd>
      <dt>expand, then contract</dt><dd>old and new code both work</dd>
      <dt><code>maxUnavailable: 0</code></dt><dd>never drop ready Pods</dd>
      <dt>smoke test reads only</dt><dd>safe to run in production</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %}">Canary &amp; promote</a></h3>
    <dl>
      <dt>canary Deployment</dt><dd>same <code>app</code> label, <code>track: canary</code></dd>
      <dt>1 of 5 Pods</dt><dd>about 20 percent of requests</dd>
      <dt>canary check</dt><dd>errors and latency versus stable</dd>
      <dt>required reviewers</dt><dd>on the <code>production</code> environment</dd>
      <dt>deployment branches</dt><dd><code>main</code> only; no self-review</dd>
      <dt>promote</dt><dd>rolling update, remove the canary</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-06-rollback.md %}">Rollback</a></h3>
    <dl>
      <dt>failed canary</dt><dd>removed by a failure step</dd>
      <dt>stuck rollout</dt><dd><code>rollout undo</code> in a failure step</dd>
      <dt><code>workflow_dispatch</code></dt><dd>choose environment and old digest</dd>
      <dt>run summary</dt><dd>records the previous image</dd>
      <dt>destructive migration</dt><dd>roll forward instead</dd>
      <dt>rehearse it</dt><dd>run rollback in staging, time it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/14-07-gitlab-ci.md %}">GitLab CI</a></h3>
    <dl>
      <dt><code>stages</code> + <code>needs</code></dt><dd>order and graph of jobs</dd>
      <dt><code>artifacts:reports:dotenv</code></dt><dd>passes the digest on</dd>
      <dt><code>resource_group</code></dt><dd>one deploy at a time</dd>
      <dt>protected environment</dt><dd>who may deploy; approvals</dd>
      <dt><code>id_tokens</code></dt><dd>OIDC for cloud access</dd>
      <dt><code>when: manual</code></dt><dd>the manual gate</dd>
    </dl>
  </section>
</div>
