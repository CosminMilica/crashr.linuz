---
title: "Cheat sheet"
order: 13
level: cloud-native-cicd
summary: "Section 6 on one page: Tekton objects, triggers, write-back to Git, Drone and GitHub Actions."
topics: ["cheat sheet"]
---

## Cloud native CI/CD on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-01-tekton.md %}">Install Tekton</a></h3>
    <dl>
      <dt>Pipelines</dt><dd><code>kubectl apply -f</code> the Pipelines <code>release.yaml</code></dd>
      <dt>Triggers</dt><dd><code>release.yaml</code> plus <code>interceptors.yaml</code></dd>
      <dt>Dashboard</dt><dd><code>port-forward svc/tekton-dashboard 9097</code></dd>
      <dt><code>tkn version</code></dt><dd>check the CLI and the server</dd>
      <dt>API</dt><dd>use <code>tekton.dev/v1</code>, not <code>v1beta1</code></dd>
      <dt>Objects</dt><dd>Task, Pipeline, TaskRun, PipelineRun, triggers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-02-first-task.md %}">First Task</a></h3>
    <dl>
      <dt>Task</dt><dd>list of steps, each step a container</dd>
      <dt><code>tkn task start t --showlog</code></dt><dd>run and follow</dd>
      <dt><code>generateName</code></dt><dd>use <code>kubectl create</code>, not <code>apply</code></dd>
      <dt><code>tkn taskrun logs --last -f</code></dt><dd>read the last run</dd>
      <dt><code>computeResources</code></dt><dd>new name of a step's <code>resources</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-03-build-from-git.md %}">Build from Git</a></h3>
    <dl>
      <dt><code>$(params.x)</code></dt><dd>read a parameter</dd>
      <dt><code>$(workspaces.w.path)</code></dt><dd>path of a workspace</dd>
      <dt><code>results</code></dt><dd>small values for later Tasks</dd>
      <dt>git-clone</dt><dd>use the catalog Task, not your own step</dd>
      <dt>Resolvers</dt><dd><code>hub</code>, <code>git</code>, <code>bundles</code>, <code>cluster</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-04-private-git.md %}">Private Git</a></h3>
    <dl>
      <dt>Secret</dt><dd>annotated <code>tekton.dev/git-0</code></dd>
      <dt><code>kubernetes.io/basic-auth</code></dt><dd>user + token</dd>
      <dt><code>kubernetes.io/ssh-auth</code></dt><dd>deploy key + known hosts</dd>
      <dt>ServiceAccount</dt><dd>lists the Secret; the run uses that account</dd>
      <dt>Scope</dt><dd>read-only, one repo, short-lived</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-05-buildah-task.md %}">Buildah Task</a></h3>
    <dl>
      <dt><code>docker-registry</code> Secret</dt><dd>registry login for the ServiceAccount</dd>
      <dt>Result</dt><dd><code>IMAGE_DIGEST</code> for later Tasks</dd>
      <dt>Rootless</dt><dd>no daemon, no Docker socket</dd>
      <dt><code>vfs</code></dt><dd>works anywhere, slow, big disk use</dd>
      <dt>Tag</dt><dd>commit SHA, never <code>latest</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-06-deploy-task.md %}">Deploy Task</a></h3>
    <dl>
      <dt>Task</dt><dd>kubectl in a pod</dd>
      <dt>ServiceAccount</dt><dd>the real source of power</dd>
      <dt>Role + RoleBinding</dt><dd>one namespace, only the verbs needed</dd>
      <dt><code>kubectl create</code></dt><dd>fails when the object exists</dd>
      <dt>Better</dt><dd>write the change to Git instead</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-07-pipelines.md %}">Pipelines</a></h3>
    <dl>
      <dt><code>runAfter</code></dt><dd>order between Tasks</dd>
      <dt><code>$(tasks.t.results.r)</code></dt><dd>result of an earlier Task</dd>
      <dt><code>workspaces</code></dt><dd>bind a PVC per run: <code>volumeClaimTemplate</code></dd>
      <dt><code>taskRunSpecs</code></dt><dd>a ServiceAccount per Task</dd>
      <dt><code>tkn pipelinerun logs --last -f</code></dt><dd>follow the run</dd>
      <dt><code>taskRunTemplate</code></dt><dd>where the run's ServiceAccount lives in v1</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-08-triggers.md %}">Triggers</a></h3>
    <dl>
      <dt>EventListener</dt><dd>pod + Service <code>el-&lt;name&gt;</code>, receives the POST</dd>
      <dt>TriggerBinding</dt><dd><code>$(body.x)</code> into parameters</dd>
      <dt>TriggerTemplate</dt><dd><code>$(tt.params.x)</code> into a PipelineRun</dd>
      <dt>Interceptors</dt><dd><code>github</code> (secretRef, eventTypes), <code>cel</code></dd>
      <dt>API</dt><dd><code>triggers.tekton.dev/v1beta1</code></dd>
      <dt>Test</dt><dd><code>port-forward</code> + <code>curl -X POST</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-09-kustomize-push.md %}">Push to Git</a></h3>
    <dl>
      <dt>Loop</dt><dd>build, push image, commit new digest, GitOps applies</dd>
      <dt><code>kustomize edit set image n@digest</code></dt><dd>the one-line change</dd>
      <dt><code>git pull --rebase</code></dt><dd>before the push, avoids races</dd>
      <dt>Credentials</dt><dd>deploy key or token for the config repo only</dd>
      <dt>Config repo</dt><dd>separate repo, or skip CI on bot commits</dd>
      <dt>Fits</dt><dd>dev overlays</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-10-helm-pull-request.md %}">Helm and PRs</a></h3>
    <dl>
      <dt>Direct</dt><dd><code>helm upgrade --install</code> from CI</dd>
      <dt>Helm 4</dt><dd><code>--rollback-on-failure</code> (was <code>--atomic</code>)</dd>
      <dt>PR flow</dt><dd>edit <code>image.tag</code>, push a branch, open a PR</dd>
      <dt>Token</dt><dd>branches and PRs only, no merge</dd>
      <dt>Branch protection</dt><dd>review + checks on <code>main</code></dd>
      <dt>Production</dt><dd>prefer the PR flow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-11-drone.md %}">Drone</a></h3>
    <dl>
      <dt>Parts</dt><dd>server + runner, steps are containers</dd>
      <dt><code>.drone.yml</code></dt><dd><code>kind: pipeline</code>, <code>type: docker</code></dd>
      <dt><code>from_secret</code></dt><dd>read a Drone secret</dd>
      <dt><code>drone secret add</code></dt><dd>per-repo secrets</dd>
      <dt><code>drone exec</code></dt><dd>run a pipeline locally</dd>
      <dt>Status</dt><dd>repo moved to Harness Open Source: check</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _gitops/06-12-github-actions.md %}">GitHub Actions</a></h3>
    <dl>
      <dt><code>uses: owner/a@&lt;sha&gt;</code></dt><dd>pin to a full commit SHA</dd>
      <dt><code>permissions:</code></dt><dd>read-only default, widen per job</dd>
      <dt><code>id-token: write</code></dt><dd>OIDC to the cloud, no stored keys</dd>
      <dt><code>GITHUB_TOKEN</code></dt><dd>per-run token for ghcr.io</dd>
      <dt><code>packages: write</code></dt><dd>only in the push job</dd>
      <dt>Injection</dt><dd>untrusted text via <code>env:</code>, not <code>run:</code></dd>
    </dl>
  </section>
</div>
