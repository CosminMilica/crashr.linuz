---
title: "Cheat sheet"
order: 9
level: ingress-gateway
summary: "Section 13 on one page: Ingress, Gateway API and NetworkPolicy fields and rules of thumb."
topics: ["cheat sheet"]
---

## Ingress, Gateway & policies on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-01-ingress.md %}">Ingress</a></h3>
    <dl>
      <dt>Ingress</dt><dd>HTTP(S) rules; needs a controller you install</dd>
      <dt><code>ingressClassName</code></dt><dd>which controller serves it</dd>
      <dt><code>rules[].host</code></dt><dd>optional <code>Host</code> match</dd>
      <dt><code>backend.service</code></dt><dd>Service name plus port number or name</dd>
      <dt>status</dt><dd>GA but frozen; Gateway API is recommended</dd>
      <dt><code>kubectl get ingress</code></dt><dd>shows the allocated address</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-02-routing-rules.md %}">Routing rules</a></h3>
    <dl>
      <dt><code>pathType</code></dt><dd>required: <code>Exact</code>, <code>Prefix</code>, <code>ImplementationSpecific</code></dd>
      <dt>precedence</dt><dd>longest path wins; <code>Exact</code> beats <code>Prefix</code></dd>
      <dt><code>Prefix /a/b</code></dt><dd>matches <code>/a/b/c</code>, not <code>/a/bc</code></dd>
      <dt><code>*.example.com</code></dt><dd>exactly one label</dd>
      <dt><code>defaultBackend</code></dt><dd>unmatched requests; required if no rules</dd>
      <dt><code>tls[].secretName</code></dt><dd>Secret with <code>tls.crt</code> and <code>tls.key</code>; port 443 only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-03-classes-controllers.md %}">Classes &amp; controllers</a></h3>
    <dl>
      <dt>IngressClass</dt><dd>cluster-scoped; <code>spec.controller</code> names the controller</dd>
      <dt>default class</dt><dd>annotation <code>ingressclass.kubernetes.io/is-default-class: "true"</code>, at most one</dd>
      <dt><code>parameters.scope</code></dt><dd><code>Cluster</code> (default) or <code>Namespace</code> (needs <code>namespace</code>)</dd>
      <dt>old annotation</dt><dd><code>kubernetes.io/ingress.class</code>, replaced by the field</dd>
      <dt>maintained</dt><dd>AWS and GCE controllers; all others are third party</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-04-gateway-api.md %}">Gateway API</a></h3>
    <dl>
      <dt>install</dt><dd>CRDs plus an implementation; no <code>Ingress</code> kind</dd>
      <dt><code>GatewayClass</code></dt><dd><code>controllerName</code>; owned by the provider</dd>
      <dt><code>Gateway</code></dt><dd><code>gatewayClassName</code> and <code>listeners</code></dd>
      <dt><code>listeners[]</code></dt><dd><code>name</code>, <code>port</code>, <code>protocol</code>, <code>hostname</code></dd>
      <dt><code>allowedRoutes</code></dt><dd>default: same namespace only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-05-routes.md %}">Routes</a></h3>
    <dl>
      <dt><code>HTTPRoute</code></dt><dd><code>parentRefs</code>, <code>hostnames</code>, <code>rules</code></dd>
      <dt><code>matches</code></dt><dd>path, headers, query parameters, method</dd>
      <dt><code>backendRefs</code></dt><dd>Service <code>name</code>, <code>port</code>, optional <code>weight</code></dd>
      <dt><code>filters</code></dt><dd>modify request or response</dd>
      <dt><code>GRPCRoute</code></dt><dd>match gRPC <code>service</code> and <code>method</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-06-pod-isolation.md %}">Pod isolation</a></h3>
    <dl>
      <dt>open by default</dt><dd>a Pod is isolated only once a policy selects it</dd>
      <dt><code>policyTypes</code></dt><dd><code>Ingress</code>, <code>Egress</code> or both</dd>
      <dt>additive</dt><dd>union of all policies; no deny, no order</dd>
      <dt>both ends</dt><dd>source egress and destination ingress must allow</dd>
      <dt>default deny</dt><dd><code>podSelector: {}</code> with no rules</dd>
      <dt>egress deny</dt><dd>also blocks DNS: allow it separately</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-07-peers-and-ports.md %}">Peers &amp; ports</a></h3>
    <dl>
      <dt><code>podSelector</code></dt><dd>Pods in the policy's namespace</dd>
      <dt><code>namespaceSelector</code></dt><dd>all Pods of matching namespaces</dd>
      <dt>one entry, two selectors</dt><dd>AND; two entries means OR</dd>
      <dt><code>ipBlock</code></dt><dd><code>cidr</code> and <code>except</code>; for outside addresses</dd>
      <dt><code>kubernetes.io/metadata.name</code></dt><dd>label to select a namespace by name</dd>
      <dt><code>endPort</code></dt><dd>port range; numeric, at least <code>port</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/13-08-policy-limits.md %}">Policy limits</a></h3>
    <dl>
      <dt>scope</dt><dd>TCP, UDP, SCTP; ICMP and ARP undefined</dd>
      <dt>timing</dt><dd>a new Pod may start with different connectivity</dd>
      <dt>existing connections</dt><dd>plugin decides if they are cut</dd>
      <dt><code>hostNetwork</code></dt><dd>usually treated as node traffic</dd>
      <dt>not possible</dt><dd>deny rules, logging, TLS or HTTP rules</dd>
    </dl>
  </section>
</div>
