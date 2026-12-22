---
title: "Seeing the data"
order: 13
level: methods
summary: "Line charts, scatter plots, heat maps, timelines and surface plots: what each shows and hides."
topics: ["heat map", "scatter plot", "waterfall", "Grafana"]
takeaways:
  - "Line charts show trends, but one line of mean latency hides the distribution."
  - "Scatter plots show every event but suffer overplotting and data volume at scale."
  - "Heat maps bucket time and latency, so one chart works for one disk or a thousand hosts; two bands mean two modes."
  - "Timelines (like a browser waterfall) show what ran when, and surface plots work only for smooth data."
  - "Text tools start in a second over SSH on a live problem; use them with graphical tools."
---

## Why draw it

A chart shows far more data than you can read as text, and your eyes find patterns in it fast. Two metrics that move together, a cycle, a cluster of slow requests: these are hard to find with a script and easy to spot in a picture.

The examples below follow one case: a database whose queries are slower than expected, with disk latency as the suspect.

## Line charts

A **line chart** plots a metric over time, time on the x-axis. It is the default in every monitoring tool, and you can draw several related lines on the same axes, for example one per disk.

A single line of mean latency at 4 ms only says "higher than expected". Add lines for other statistics and the picture changes:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="Disk read latency over 20 seconds as three lines. The median stays near 1 millisecond, the mean near 4, and the 99th percentile jumps around 20 milliseconds.">
    <rect class="band" x="40" y="8" width="640" height="196" rx="10" />
    <path class="edge" d="M60 77.2L87.5 86L115 60.5L142.5 90L170 66.3L197.5 75L225 90.7L252.5 67.8L280 91.8L307.5 71.6L335 90.1L362.5 89L390 72L417.5 51.5L445 87.4L472.5 82.3L500 61.7L527.5 45.3L555 64.2L582.5 73.4L610 43.9" />
    <text class="edge-label" x="645" y="47.9">p99</text>
    <path class="edge" d="M60 170.4L87.5 164.9L115 168.8L142.5 169.8L170 169.9L197.5 168.6L225 165.2L252.5 169.5L280 166.8L307.5 166.4L335 168.2L362.5 167L390 170.3L417.5 170.3L445 169.3L472.5 166.1L500 167.8L527.5 168.6L555 166.8L582.5 167.7L610 168.7" stroke-dasharray="8 6" />
    <text class="edge-label" x="645" y="168.7">mean</text>
    <path class="edge" d="M60 183.8L87.5 184L115 184.8L142.5 184.2L170 184.3L197.5 183.7L225 183.9L252.5 184.7L280 183.5L307.5 185L335 184.5L362.5 183.9L390 184.9L417.5 184.4L445 185.1L472.5 184L500 183.9L527.5 184.2L555 183.7L582.5 184.6L610 184" />
    <text class="edge-label" x="645" y="194">median</text>
    <text class="edge-label" x="22" y="194">0 ms</text>
    <text class="edge-label" x="22" y="137.3">10 ms</text>
    <text class="edge-label" x="22" y="80.7">20 ms</text>
    <text class="edge-label" x="22" y="24">30 ms</text>
    <text class="edge-label" x="60" y="222">0 s</text>
    <text class="edge-label" x="335" y="222">10 s</text>
    <text class="edge-label" x="610" y="222">20 s</text>
  </svg>
  <figcaption>Same seconds, three statistics: the mean alone says 4 ms and hides both ends</figcaption>
</figure>

The median shows most I/O takes about 1 ms, as expected for these disks. The p99 shows 1% takes 20 ms or more. Those slow I/O drag the mean up to 4 ms.

## Scatter plots

A **scatter plot** draws every event as a dot: completion time on the x-axis, latency on the y-axis. Nothing is summarized away, so slow outliers stand out clearly.

It has two limits:

- **Overplotting**: thousands of fast events pile up near the x-axis into a solid band (a "wall of paint"), and you can't tell 100 dots from 10,000.
- **Volume**: you must collect and ship a pair of numbers for every single event.

## Heat maps

A **heat map** fixes both. It cuts the x-axis (time) and the y-axis (latency) into **buckets** and colors each bucket by how many events fell into it. The amount of data no longer depends on the number of events, so the same chart works for one disk or a thousand hosts.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 262" role="img" aria-label="The same disk I/O drawn twice. On the left each I/O is a dot, and the dots near zero latency merge into a solid band. On the right time and latency are cut into buckets and each bucket is colored by how many I/O fell in it: the dense low band is amber, a cluster of slower I/O in the middle of the period stands out in blue, and rare outliers are grey.">
    <rect class="band" x="10" y="8" width="350" height="220" rx="10" />
    <text class="edge-label" x="185" y="252">scatter plot</text>
    <rect class="band" x="380" y="8" width="350" height="220" rx="10" />
    <text class="edge-label" x="555" y="252">heat map</text>
    <g class="node node--proc"><rect x="173.3" y="205.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="177.5" y="208.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="87.6" y="208.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="282.3" y="211.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="57.5" y="187" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="41.9" y="28.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="237.8" y="143" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="47.6" y="211.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="38.1" y="210" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="298.1" y="208.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="188.4" y="209.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="117.5" y="26.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="297.4" y="211.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="102" y="213.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="273.7" y="206.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="152.2" y="129.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="28.7" y="205.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="178.9" y="68.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="51.9" y="206.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="114.8" y="211" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="337" y="201.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="107.3" y="213.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="283.5" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="171.7" y="207.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="70.4" y="213" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="163.1" y="211.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="339.2" y="197" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="311.7" y="210.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="301.9" y="213.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="345.1" y="211.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="275.8" y="211.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="52" y="208.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="106.3" y="210.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="173.5" y="150.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="212.4" y="131.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="290.2" y="212.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="265.1" y="167.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="332.5" y="189.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="163.4" y="213.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="336.6" y="207.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="110.7" y="189.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="122.4" y="207.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="50.5" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="301.3" y="211.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="322.1" y="214" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="114.6" y="213.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="84.9" y="208.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="70.6" y="205.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="342.3" y="207.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="215.5" y="131.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="252.8" y="178" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="232.1" y="128.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="52.6" y="207.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="316.6" y="186.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="282.3" y="158.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="247.7" y="134.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="304.8" y="208.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="150.8" y="208.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="54.2" y="204.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="310" y="194.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="263.7" y="210" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="296.8" y="207.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="38" y="209.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="102.2" y="209.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="225.1" y="150.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="245.5" y="212.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="239.7" y="138.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="92" y="206.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="321.1" y="194.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="215.1" y="133.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="300.1" y="205.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="117.1" y="209.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="116.6" y="210.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="228.7" y="211.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="342.8" y="213.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="38.6" y="203.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="255.3" y="211.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="281.8" y="212.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="174" y="206.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="104.5" y="213.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="229.8" y="208.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="286.9" y="139" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="92.3" y="212.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="31.9" y="207.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="85.8" y="210.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="251.6" y="208.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="270.5" y="206.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="318.5" y="205.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="259.7" y="209.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="228.7" y="132" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="283.5" y="152" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="236.9" y="207.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="233.8" y="212.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="342.3" y="59" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="281.6" y="205.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="302.4" y="213.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="169.6" y="206.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="184.5" y="206.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="49" y="200.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="135.7" y="201.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="76.1" y="207.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="297.3" y="205.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="186.1" y="174.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="99.4" y="211.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="261.7" y="209.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="298.5" y="211.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="150.5" y="181.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="95.1" y="180" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="196.3" y="212.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="200" y="208.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="37.4" y="148.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="156.7" y="190.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="185.6" y="213.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="200.9" y="205.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="324" y="209.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="69.1" y="206.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="316.7" y="211.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="89.8" y="205.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="69.9" y="204.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="90.6" y="207.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="131.6" y="208.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="62.1" y="201.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="191.9" y="212.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="198.2" y="210.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="160.8" y="212.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="93.9" y="208.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="198" y="189.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="302.7" y="207.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="287.9" y="160.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="129.3" y="166.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="348" y="201.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="105.1" y="198.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="59.5" y="194" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="281.3" y="210.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="247.8" y="212.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="320.1" y="172.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="190.3" y="191.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="247.9" y="158.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="205" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="75.4" y="212.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="297.4" y="31.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="59" y="205.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="176.4" y="196.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="177.9" y="210.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="220.8" y="207.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="86.5" y="207.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="158.2" y="212.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="192.5" y="205.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="285" y="206" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="229.9" y="128.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="286" y="205.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="266.7" y="183.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="158.3" y="182.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="250.8" y="185.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="158.3" y="202.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="137.8" y="214" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="142.3" y="208.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="102.8" y="140.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="136.6" y="208.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="199.1" y="204.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="234" y="206.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="35.8" y="207.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="110.6" y="213.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="91" y="213.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="108.8" y="146.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="191" y="145.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="346.9" y="206.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="52.9" y="207" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="42.9" y="169.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="179.5" y="209.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="224.1" y="143.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="219.8" y="211.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="207.9" y="207.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="123.2" y="211.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="42.2" y="207" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="153.3" y="185.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="44.6" y="30.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="52" y="154" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="181.3" y="164.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="196" y="136.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="178.4" y="39.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="221.7" y="153.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="45.2" y="212.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="170.2" y="209.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="112.4" y="210.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="277.4" y="204.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="333.3" y="198.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="64.9" y="184.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="228.5" y="211.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="209.3" y="208.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="89.2" y="204.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="321.5" y="203.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="48" y="210.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="228" y="156.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="244.9" y="144.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="95.9" y="207.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="296.8" y="213" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="287.4" y="206.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="96.7" y="211.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="287.7" y="208" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="345" y="208.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="267.3" y="154.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="146.7" y="205.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="53.6" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="183.7" y="211.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="276.7" y="212.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="240.4" y="211.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="250.6" y="212.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="143" y="195.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="66.1" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="322.4" y="125.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="168.7" y="196.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="130.1" y="205.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="314.8" y="210.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="145.5" y="210.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="152.5" y="208.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="283.6" y="206.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="208.6" y="207" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="118.6" y="209.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="202.6" y="205" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="236.9" y="134.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="55.4" y="207.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="316.2" y="208.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="74.5" y="188.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="107" y="206.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="195.4" y="194.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="136.6" y="139.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="186.5" y="207.3" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="255.1" y="155.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="292.9" y="206.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="286.4" y="182.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="335" y="209.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="255.7" y="194" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="163" y="207.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="345.6" y="212.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="93.9" y="211.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="338.8" y="211.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="65.2" y="206.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="85.9" y="209.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="215.4" y="153.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="98.1" y="207.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="218.8" y="154.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="270.9" y="209" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="290" y="211.7" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="312.5" y="159.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="203.7" y="150.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="99.2" y="205.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="285" y="209.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="193.6" y="204.8" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="238.9" y="148" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="283.5" y="208.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="78.8" y="211.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="111.5" y="191.5" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="232.3" y="154.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="275" y="206.4" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="299.3" y="202.6" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="114.9" y="213.2" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="182.1" y="205.1" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="216.2" y="197" width="3" height="3" rx="1.5" /></g>
    <g class="node node--proc"><rect x="161.9" y="173.9" width="3" height="3" rx="1.5" /></g>
    <g class="node node--call"><rect x="402" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="402" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="402" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="402" y="22" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="422" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="422" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="422" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="442" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="442" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="462" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="462" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="462" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="482" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="482" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="482" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="482" y="22" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="502" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="502" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="502" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="522" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="522" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="522" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="522" y="120" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="542" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="542" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="542" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="542" y="61.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="542" y="41.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="562" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="562" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="562" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="582" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="582" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="582" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="582" y="120" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="602" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="602" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="602" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="602" y="120" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="622" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--proc"><rect x="622" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="622" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="622" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="642" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="642" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="642" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="642" y="139.6" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="662" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="662" y="22" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="682" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="682" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="682" y="159.2" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="682" y="120" width="16" height="15.6" rx="3" /></g>
    <g class="node node--call"><rect x="702" y="198.4" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="702" y="178.8" width="16" height="15.6" rx="3" /></g>
    <g class="node node--muted"><rect x="702" y="61.2" width="16" height="15.6" rx="3" /></g>
  </svg>
  <figcaption>Left: one dot per I/O. Right: buckets, grey = few, <span class="flow-key flow-key--proc"></span> more, <span class="flow-key flow-key--call"></span> most</figcaption>
</figure>

| Reading a latency heat map | Means |
|---|---|
| a bright, dense band | where most events are |
| two bands | two modes, for example cache hits and misses |
| lone pale blocks high up | outliers, often a single event |
| a band that moves | latency changing over time |

Grafana draws heat maps from Prometheus histogram metrics, and the later sections use latency heat maps for CPUs, file systems and disks.

## Timeline charts

A **timeline chart** draws activities as bars along a time axis. In browsers it is the **waterfall** in the developer tools' Network tab:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 240" role="img" aria-label="A waterfall of six requests. The first, index.html, is split into DNS, TCP connect, TLS, a long wait for the server and a receive phase. The other five requests start only after index.html starts arriving.">
    <text class="edge-label" x="70" y="55">index.html</text>
    <g class="node node--muted"><rect x="150" y="42" width="40" height="18" rx="3" /></g>
    <g class="node node--muted"><rect x="192" y="42" width="40" height="18" rx="3" /></g>
    <g class="node node--muted"><rect x="234" y="42" width="40" height="18" rx="3" /></g>
    <g class="node node--call"><rect x="276" y="42" width="154" height="18" rx="3" /></g>
    <g class="node node--ok"><rect x="432" y="42" width="80" height="18" rx="3" /></g>
    <text class="edge-label" x="170" y="34">DNS</text>
    <text class="edge-label" x="212" y="34">TCP</text>
    <text class="edge-label" x="254" y="34">TLS</text>
    <text class="edge-label" x="353" y="34">waiting</text>
    <text class="edge-label" x="472" y="34">receive</text>
    <text class="edge-label" x="70" y="83">app.js</text>
    <g class="node node--proc"><rect x="470" y="70" width="140" height="18" rx="3" /></g>
    <text class="edge-label" x="70" y="111">style.css</text>
    <g class="node node--proc"><rect x="474" y="98" width="86" height="18" rx="3" /></g>
    <text class="edge-label" x="70" y="139">logo.svg</text>
    <g class="node node--proc"><rect x="480" y="126" width="50" height="18" rx="3" /></g>
    <text class="edge-label" x="70" y="167">font.woff2</text>
    <g class="node node--proc"><rect x="486" y="154" width="154" height="18" rx="3" /></g>
    <text class="edge-label" x="70" y="195">/api/user</text>
    <g class="node node--proc"><rect x="560" y="182" width="140" height="18" rx="3" /></g>
    <path class="edge" d="M150 214H700" />
    <text class="edge-label" x="425" y="234">time →</text>
  </svg>
  <figcaption>A waterfall chart: one bar per request. The long amber phase is time spent waiting on the server</figcaption>
</figure>

Each bar is split into phases, so you see where time went: here, waiting for the server's first byte. Requests that start only after another finishes reveal dependencies; draw those as arrows and you have a Gantt chart. On servers the same idea shows threads or CPUs over time: KernelShark and Trace Compass read ftrace and LTTng traces, and Perfetto opens ftrace and `perf` data in the browser.

## Surface plots

A **surface plot** shows three dimensions as a 3D surface, often a wireframe. For example: per-CPU utilization for a whole data center, with CPUs along one axis, seconds along the other and utilization as height. A busy server rises like a plateau, an idle CPU shows as a furrow. It works when values change smoothly between neighbors, like rolling hills; with jumpy data it becomes noise. Color can add a fourth dimension.

## Which chart when

| Chart | Shows | Weakness |
|---|---|---|
| Line chart | a statistic over time | hides the distribution behind one number per point |
| Scatter plot | every event, outliers | overplotting and data volume at scale |
| Heat map | the full distribution over time, at any scale | bucket size hides fine detail |
| Timeline | what ran when, and in what order | gets crowded with many activities |
| Surface plot | a third dimension across many units | only readable for smooth data |

## Text tools still matter

Linux performance work has long been done with text tools such as `vmstat`, `iostat` and `top`. They start in a second over SSH and show live data, which counts when a production issue is happening now. Graphical tools often meant collecting a trace first and drawing it afterwards. Today, browser-based products such as Grafana show live charts for a whole fleet, so use both: text tools for a quick look at one host, dashboards for history and the big picture.

> **Key idea:** pick the chart that shows the distribution, not just its average. Line charts for trends, scatter plots for every event, heat maps for distributions at scale, timelines for what happened in what order.
