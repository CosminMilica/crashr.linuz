---
title: "Rollbacks"
order: 5
level: deployments
summary: "Revision history kept in old ReplicaSets, kubectl rollout history and undo, change-cause notes, how many revisions to keep, and pausing a Deployment to batch several edits."
topics: ["rollout undo", "revisionHistoryLimit", "change-cause", "rollout pause"]
takeaways:
  - "Each revision is an old ReplicaSet kept at 0 Pods with its Pod template, so a rollback scales one back up."
  - "`kubectl rollout undo` goes back one revision, `--to-revision=N` a named one; it restores the template, not `replicas`."
  - "Set the `kubernetes.io/change-cause` annotation before changing the template to get a readable `CHANGE-CAUSE` in the history."
  - "`revisionHistoryLimit` defaults to 10, and 0 deletes every old ReplicaSet so no rollback is possible."
  - "Pause with `kubectl rollout pause`, make several edits, then resume to get one rollout; a paused Deployment cannot be rolled back."
---

## History lives in ReplicaSets

Each time a rollout starts, the Deployment gets a new **revision**. The revision is not stored in a separate place: it is a ReplicaSet. The old ReplicaSets stay behind, scaled to 0 Pods, and each keeps the Pod template of its version. A rollback is therefore cheap: scale an old ReplicaSet up again and the new one down.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Three revisions of a Deployment, each backed by a ReplicaSet. Revision 1 and revision 2 are scaled to zero Pods. Revision 3 runs the broken image and has one Pod that cannot start. Running rollout undo to revision 2 scales ReplicaSet 2 back up to three Pods and ReplicaSet 3 down to zero. That ReplicaSet is then listed as revision 4.">
    <defs><marker id="rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 38H271" marker-end="url(#rb-head)" />
    <path class="edge" d="M491 38H521" marker-end="url(#rb-head)" />
    <path class="edge" d="M382 152V60" marker-end="url(#rb-head)" />
    <path class="edge" d="M491 172H631V60" marker-end="url(#rb-head)" />
    <text class="edge-label" x="480" y="110">scale up to 3</text>
    <text class="edge-label" x="690" y="110">scale down</text>
    <g class="node node--muted"><rect x="1" y="18" width="240" height="40" rx="8" /><text x="121" y="38">rev 1  web-75675  0 Pods</text></g>
    <g class="node node--ok"><rect x="273" y="18" width="218" height="40" rx="8" /><text x="382" y="38">rev 2  web-5b8d6  0 Pods</text></g>
    <g class="node node--call"><rect x="523" y="18" width="216" height="40" rx="8" /><text x="631" y="38">rev 3  web-9f41c  1 Pod</text></g>
    <g class="node node--proc"><rect x="253" y="152" width="238" height="40" rx="8" /><text x="372" y="172">kubectl rollout undo</text></g>
  </svg>
  <figcaption>Undo moves traffic back to the ReplicaSet of an older revision; nothing is rebuilt</figcaption>
</figure>

Only a change to `spec.template` creates a revision. Scaling does not, which lets you or an autoscaler change `replicas` at any time without polluting the history. It also means a rollback restores only the Pod template: it does not touch `replicas`.

## Look at the history

```
kubectl rollout history deployment/web -n shop
```

```
deployments "web"
REVISION    CHANGE-CAUSE
1           <none>
2           <none>
3           <none>
```

`CHANGE-CAUSE` is copied from the Deployment annotation `kubernetes.io/change-cause` when the revision is created. Set it before you change the template, and each revision gets a readable note:

```
kubectl annotate deployment/web kubernetes.io/change-cause="move to alpine image" -n shop
kubectl set image deployment/web web=nginx:1.29-alpine -n shop
```

Your own tooling can write the annotation too (a pipeline can put the commit or the ticket number there). The old `--record` flag did this automatically; it is deprecated and will be removed.

To see what revision 2 contained, ask for it by number:

```
kubectl rollout history deployment/web --revision=2 -n shop
```

The output shows the labels (including `pod-template-hash`), the containers with their images and ports, and the environment of that revision.

## Undo

Say a typo sent `nginx:1.299` to production. The new ReplicaSet's Pod sits in `ImagePullBackOff`, and `kubectl rollout status` keeps waiting until the progress deadline passes. The rolling update removes old Pods only as fast as new ones become available, so the stuck rollout leaves most or all old Pods serving the old version. The fix is one command:

```
kubectl rollout undo deployment/web -n shop
kubectl rollout undo deployment/web --to-revision=2 -n shop
```

The first goes back one revision. The second goes to a named revision from the history. The controller records a `DeploymentRollback` event and the rolling update runs again, in the other direction, with the same `maxSurge` and `maxUnavailable`.

The revision you go back to is renumbered: its template is now the newest, so it is listed under a new number (the docs' example, after going back to revision 2, shows the annotation `deployment.kubernetes.io/revision=4`). Run `kubectl get deployment web -n shop -o yaml` and read `metadata.annotations` to see the current number.

> **Note:** a **paused** Deployment cannot be rolled back until you resume it.

In a pipeline, `kubectl rollout undo` is the quickest way out of a bad release. Rolling back versus rolling forward, and what to do when the database has moved on, are covered in the [Rollback and roll forward]({{ site.baseurl }}{% link _cicd/13-04-rollback-and-roll-forward.md %}) module of the CI/CD course.

## How much history to keep

`spec.revisionHistoryLimit` sets how many **old** ReplicaSets are kept. The default is 10.

| Value | Effect |
|---|---|
| 10 (default) | ten steps back; each old ReplicaSet is a small object in etcd and a line in `kubectl get rs` |
| a small number, such as 2 or 3 | tidy listing; you cannot go back further |
| 0 | every old ReplicaSet with 0 Pods is deleted; **no rollback is possible** |

Cleanup starts only after a rollout is complete. A Deployment whose Pods keep crash-looping through several updates never completes, so it can hold more old ReplicaSets than the limit.

## Pause and resume

Every template edit starts a rollout. If you need several edits (a new image, a new limit, a new variable), you would get three rollouts. Pause the Deployment, edit as often as you like, and resume to get one rollout:

```
kubectl rollout pause deployment/web -n shop
kubectl set image deployment/web web=nginx:1.29-alpine -n shop
kubectl set resources deployment/web -c=web --limits=cpu=200m,memory=512Mi -n shop
kubectl rollout resume deployment/web -n shop
```

While paused, template edits are stored but nothing happens, the history gets no new revision, and the progress deadline is not checked. The Pods that were running keep running. This is the same as setting `spec.paused: true`.

> **Key idea:** every template change leaves an old ReplicaSet behind as a revision, and `kubectl rollout undo` just scales one back up. Annotate changes with a change-cause, keep `revisionHistoryLimit` above 0, and pause to batch edits into one rollout.
