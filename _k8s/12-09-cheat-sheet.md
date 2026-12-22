---
title: "Cheat sheet"
order: 9
level: services
summary: "Section 12 on one page: Service fields and types, EndpointSlices, DNS names, headless Services, traffic routing, addresses and the weighted API server balancing."
topics: ["cheat sheet"]
---

## Services on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-01-services.md %}">Services</a></h3>
    <dl>
      <dt><code>selector</code></dt><dd>labels of the backing Pods; matching none is valid but has no backends</dd>
      <dt><code>port</code></dt><dd>what clients use on the Service</dd>
      <dt><code>targetPort</code></dt><dd>port on the Pod: a number or a container port name; defaults to <code>port</code></dd>
      <dt><code>name</code></dt><dd>required for every port when there is more than one</dd>
      <dt>cluster IP</dt><dd>virtual: programmed by the service proxy, works only inside the cluster</dd>
      <dt>readiness</dt><dd>only ready Pods receive traffic</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-02-service-types.md %}">Service types</a></h3>
    <dl>
      <dt><code>ClusterIP</code></dt><dd>default; inside the cluster only</dd>
      <dt><code>NodePort</code></dt><dd>same port on every node, default range 30000-32767</dd>
      <dt><code>LoadBalancer</code></dt><dd>external load balancer on top of NodePort; address in <code>status.loadBalancer</code></dd>
      <dt><code>ExternalName</code></dt><dd>a CNAME, no proxying; trouble with HTTP host names and TLS</dd>
      <dt><code>externalIPs</code></dt><dd>deprecated since v1.36</dd>
      <dt><code>loadBalancerClass</code></dt><dd>picks the implementation; cannot be changed later</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-03-endpointslices.md %}">EndpointSlices</a></h3>
    <dl>
      <dt>label</dt><dd><code>kubernetes.io/service-name</code> links a slice to its Service</dd>
      <dt>size</dt><dd>100 endpoints per slice by default, at most 1000</dd>
      <dt>conditions</dt><dd><code>ready</code>, <code>serving</code>, <code>terminating</code></dd>
      <dt>no selector</dt><dd>write your own slice and set <code>managed-by</code></dd>
      <dt>clients</dt><dd>read all slices and remove duplicates</dd>
      <dt><code>Endpoints</code></dt><dd>deprecated since v1.33; cut at 1000 addresses</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-04-cluster-dns.md %}">Cluster DNS</a></h3>
    <dl>
      <dt>full name</dt><dd><code>svc.ns.svc.cluster.local</code></dd>
      <dt>short names</dt><dd><code>svc</code> in your namespace, <code>svc.ns</code> from another</dd>
      <dt>SRV</dt><dd><code>_port._proto.svc.ns</code> for named ports</dd>
      <dt><code>dnsPolicy</code></dt><dd><code>ClusterFirst</code> is the default; <code>None</code> needs <code>dnsConfig</code></dd>
      <dt><code>hostNetwork</code></dt><dd>needs <code>ClusterFirstWithHostNet</code></dd>
      <dt>env vars</dt><dd><code>NAME_SERVICE_HOST</code>: only for Services that exist when the Pod starts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-05-headless-services.md %}">Headless Services</a></h3>
    <dl>
      <dt><code>clusterIP: None</code></dt><dd>no virtual IP, no proxying, DNS returns the Pod IPs</dd>
      <dt><code>hostname</code> + <code>subdomain</code></dt><dd>per-Pod record <code>host.sub.ns.svc.domain</code></dd>
      <dt>rule</dt><dd>the Service name must equal the Pod's subdomain</dd>
      <dt><code>publishNotReadyAddresses</code></dt><dd>records for Pods that are not ready, for peer discovery</dd>
      <dt>without selector</dt><dd><code>port</code> must equal <code>targetPort</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-06-traffic-routing.md %}">Traffic routing</a></h3>
    <dl>
      <dt><code>internalTrafficPolicy: Local</code></dt><dd>only endpoints on the client's node; otherwise dropped</dd>
      <dt><code>externalTrafficPolicy: Local</code></dt><dd>keeps the client IP, no extra hop; nodes without endpoints drop</dd>
      <dt><code>healthCheckNodePort</code></dt><dd>lets a load balancer find nodes with endpoints</dd>
      <dt><code>trafficDistribution</code></dt><dd><code>PreferSameZone</code> or <code>PreferSameNode</code>: a preference, with fallback</dd>
      <dt><code>sessionAffinity: ClientIP</code></dt><dd>sticky by source IP, 10800 s by default</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-07-ip-addresses.md %}">IP addresses</a></h3>
    <dl>
      <dt>static band</dt><dd>lower <code>min(max(16, size/16), 256)</code> addresses, for ones you choose</dd>
      <dt>dynamic</dt><dd>automatic allocation uses the upper band first</dd>
      <dt><code>ipFamilyPolicy</code></dt><dd><code>SingleStack</code>, <code>PreferDualStack</code>, <code>RequireDualStack</code></dd>
      <dt><code>ipFamilies</code></dt><dd>order matters; primary family cannot change</dd>
      <dt><code>clusterIPs</code></dt><dd>one address per family</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _k8s/12-08-api-balancing.md %}">Weighted balancing</a></h3>
    <dl>
      <dt>stage</dt><dd>alpha in v1.38, gate <code>RequestCostAggregation</code>, off by default</dd>
      <dt>flag</dt><dd><code>--enable-endpoint-load-metrics</code> on every API server</dd>
      <dt>report</dt><dd><code>cpu_utilization</code> and <code>rps_fractional</code></dd>
      <dt>request header</dt><dd><code>endpoint-load-metrics-request: TEXT</code></dd>
      <dt>rule</dt><dd>the load balancer strips the load headers from responses</dd>
    </dl>
  </section>
</div>
