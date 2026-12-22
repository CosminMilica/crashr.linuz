---
title: "Triggers"
order: 8
level: cloud-native-cicd
summary: "Start a Tekton Pipeline from a Git webhook with an EventListener, a TriggerBinding and a TriggerTemplate."
topics: ["Tekton Triggers", "webhook", "EventListener", "interceptors"]
takeaways:
  - "An `EventListener` receives the webhook, a `TriggerBinding` reads the body, a `TriggerTemplate` builds the `PipelineRun`."
  - "Use `$(body.x.y)` in a binding and `$(tt.params.name)` in a template; do not mix them."
  - "The `github` interceptor checks `X-Hub-Signature-256` and filters event types such as `push`."
  - "A listener without a `secretRef` accepts any POST from anyone who can reach it."
  - "The Service is `ClusterIP`; put an Ingress or Gateway in front for an outside webhook."
---

## From push to PipelineRun

So far you started every run by hand. Tekton Triggers adds the missing piece: an HTTP endpoint that turns a Git event into a `PipelineRun`. It installs with Tekton itself ([Install Tekton]({{ site.baseurl }}{% link _gitops/06-01-tekton.md %})).

<figure class="flow" style="--w: 624px">
  <svg viewBox="-2 -2 624 146" role="img" aria-label="Top row, left to right: Git server, EventListener, interceptors. The interceptors box points down to TriggerBinding. Bottom row, right to left: TriggerBinding, TriggerTemplate, PipelineRun. Labels on the arrows: webhook, payload, event, params, fills.">
    <defs><marker id="g0608-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 21H241" marker-end="url(#g0608-arrow)" />
    <path class="edge" d="M381 21H481" marker-end="url(#g0608-arrow)" />
    <path class="edge" d="M551 41V101" marker-end="url(#g0608-arrow)" />
    <path class="edge" d="M461 121H391" marker-end="url(#g0608-arrow)" />
    <path class="edge" d="M231 121H161" marker-end="url(#g0608-arrow)" />
    <text class="edge-label" x="191" y="11">webhook</text>
    <text class="edge-label" x="431" y="11">payload</text>
    <text class="edge-label" x="590" y="76">event</text>
    <text class="edge-label" x="426" y="111">params</text>
    <text class="edge-label" x="196" y="111">fills</text>
    <g class="node node--muted"><rect x="1" y="1" width="140" height="40" rx="8" /><text x="71" y="21">Git server</text></g>
    <g class="node node--proc"><rect x="241" y="1" width="140" height="40" rx="8" /><text x="311" y="21">EventListener</text></g>
    <g class="node node--call"><rect x="481" y="1" width="140" height="40" rx="8" /><text x="551" y="21">interceptors</text></g>
    <g class="node node--proc"><rect x="461" y="101" width="160" height="40" rx="8" /><text x="541" y="121">TriggerBinding</text></g>
    <g class="node node--proc"><rect x="231" y="101" width="160" height="40" rx="8" /><text x="311" y="121">TriggerTemplate</text></g>
    <g class="node node--ok"><rect x="1" y="101" width="160" height="40" rx="8" /><text x="81" y="121">PipelineRun</text></g>
  </svg>
  <figcaption>One webhook in, one PipelineRun out</figcaption>
</figure>

| Resource | Job |
|---|---|
| `EventListener` | Runs a pod and a Service (`el-<name>`) that receive the HTTP POST |
| Interceptor | Checks the request (signature, event type) and can filter or enrich it |
| `TriggerBinding` | Copies fields from the JSON body into named parameters |
| `TriggerTemplate` | A blueprint of the objects to create, with those parameters filled in |

## The three resources

The book uses `triggers.tekton.dev/v1alpha1`. The current Tekton docs show **`v1beta1`** for all three kinds, and `tekton.dev/v1` is the version to use for the `PipelineRun` inside the template. Check the CRD versions of your installed release.

{% raw %}
```yaml
apiVersion: triggers.tekton.dev/v1beta1
kind: TriggerBinding
metadata:
  name: git-push-binding
spec:
  params:
    - name: repo-url
      value: $(body.repository.clone_url)
    - name: revision
      value: $(body.after)
---
apiVersion: triggers.tekton.dev/v1beta1
kind: TriggerTemplate
metadata:
  name: app-build-template
spec:
  params:
    - name: repo-url
    - name: revision
  resourcetemplates:
    - apiVersion: tekton.dev/v1
      kind: PipelineRun
      metadata:
        generateName: app-build-
      spec:
        pipelineRef:
          name: app-pipeline
        taskRunTemplate:
          serviceAccountName: build-bot
        params:
          - name: GIT_REPO
            value: $(tt.params.repo-url)
          - name: GIT_REVISION
            value: $(tt.params.revision)
        workspaces:
          - name: app-source
            volumeClaimTemplate:
              spec:
                accessModes: ["ReadWriteOnce"]
                resources:
                  requests:
                    storage: 1Gi
```
{% endraw %}

Two substitution syntaxes, do not mix them:

| Syntax | Where | Meaning |
|---|---|---|
| `$(body.x.y)` | TriggerBinding | field of the JSON body (also `header.*`, `extensions.*`) |
| `$(tt.params.name)` | TriggerTemplate | a parameter the binding produced |

In `tekton.dev/v1` the service account moved into `taskRunTemplate`. The pipeline itself comes from [Tekton Pipeline]({{ site.baseurl }}{% link _gitops/06-07-pipelines.md %}).

## The EventListener

```yaml
apiVersion: triggers.tekton.dev/v1beta1
kind: EventListener
metadata:
  name: git-listener
spec:
  serviceAccountName: build-triggers-sa
  triggers:
    - name: on-push
      interceptors:
        - ref:
            name: github
          params:
            - name: secretRef
              value:
                secretName: webhook-secret
                secretKey: token
            - name: eventTypes
              value: ["push"]
      bindings:
        - ref: git-push-binding
      template:
        ref: app-build-template
```

- The service account `build-triggers-sa` needs the RBAC from the Triggers docs (read the trigger resources, create `PipelineRun`s). See [RBAC]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}) for the objects.
- The `github` interceptor compares the `X-Hub-Signature-256` header with your shared secret and keeps only `push` events. Other built-in interceptors: `cel` (expression filters and overlays), `gitlab`, `bitbucket`.

> **Note:** A listener without a `secretRef` accepts any POST from anyone who can reach the Service. Always validate the signature once the endpoint is public.

## Expose and test

1. The Service is `ClusterIP`. For GitHub or GitLab outside the cluster, put an Ingress or Gateway in front of it and use that URL as the webhook, content type `application/json`.
2. For a local test, port-forward the Service and POST a body with the two fields the binding reads. With the interceptor on, an unsigned request is rejected: test against a listener without it.
3. List the new run with `tkn pipelinerun ls` or `kubectl get pipelinerun`.

```
$ kubectl port-forward svc/el-git-listener 8080
$ curl -X POST http://localhost:8080 -H 'Content-Type: application/json' \
    -d '{"after":"<commit-sha>","repository":{"clone_url":"https://git.example.com/acme/app.git"}}'
```

> **Key idea:** A trigger is three small objects: the binding reads the webhook body, the template builds the `PipelineRun`, and the listener (with interceptors that verify the sender) connects them.
