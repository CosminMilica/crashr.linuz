---
title: "Printing"
order: 6
level: desktop
summary: "How CUPS queues, converts and sends print jobs, why most printers need no driver anymore, and a few other desktop pieces."
topics: ["CUPS", "IPP", "lpstat", "PipeWire"]
takeaways:
  - "A print job flows from the app to a queue, through filters that convert it, and out a backend such as `ipp`, `socket` or `usb`."
  - "CUPS is the standard print server; its daemon `cupsd` speaks IPP on TCP port 631, and `http://localhost:631/` is its web page."
  - "`lpstat -p -d` shows printers, `lp -d Office file.pdf` prints, `lpstat -o` lists jobs and `cancel Office-42` removes one."
  - "IPP Everywhere (AirPrint) printers announce themselves and need no driver; add one by hand with `lpadmin ... -m everywhere`."
  - "Older printers need Ghostscript plus a driver and a PPD file, now being replaced by Printer Applications."
---

## The path of a print job

Printing is a pipeline. Your program hands a document to the print server, which queues it, converts it if needed, and sends it to the printer:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="An application sends a PDF to the cupsd queue. Filters convert it for the printer, and a backend sends it to the printer over IPP or USB.">
    <defs><marker id="print14-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M73 40H139" marker-end="url(#print14-head)" />
    <path class="edge" d="M273 40H339" marker-end="url(#print14-head)" />
    <path class="edge" d="M433 40H489" marker-end="url(#print14-head)" />
    <path class="edge" d="M583 40H659" marker-end="url(#print14-head)" />
    <text class="edge-label" x="106" y="30">PDF</text>
    <text class="edge-label" x="621" y="30">IPP/USB</text>
    <g class="node node--proc"><rect x="1" y="20" width="70" height="40" rx="8" /><text x="36" y="40">app</text></g>
    <g class="node node--ok"><rect x="141" y="20" width="130" height="40" rx="8" /><text x="206" y="40">cupsd queue</text></g>
    <g class="node node--muted"><rect x="341" y="20" width="90" height="40" rx="8" /><text x="386" y="40">filters</text></g>
    <g class="node node--muted"><rect x="491" y="20" width="90" height="40" rx="8" /><text x="536" y="40">backend</text></g>
    <g class="node node--call"><rect x="661" y="20" width="98" height="40" rx="8" /><text x="710" y="40">printer</text></g>
  </svg>
  <figcaption>Queue, convert, send: the filters do nothing when the printer already understands the job</figcaption>
</figure>

| Step | What happens |
|---|---|
| app | renders the document, today usually as **PDF** (older Unix programs used PostScript) |
| queue | the print server stores the job until the printer is free |
| filters | convert the job into something the printer understands, and add options such as tray or duplex |
| backend | delivers it: `ipp` and `socket` over the network, `usb` for a local cable |

## CUPS

The standard print server on Linux (and macOS) is **CUPS**. Its daemon is `cupsd`, and it speaks **IPP** (Internet Printing Protocol), an HTTP-based protocol on TCP port **631**. Open <http://localhost:631/> to see printers and jobs; the admin pages ask for the password of a user in the printer admin group (`lpadmin` on Debian and Ubuntu, `wheel` on Fedora).

Configuration lives in `/etc/cups/`. Let your desktop's printer settings edit it; they get the details right.

| Command | What it does |
|---|---|
| `lpstat -p -d` | printers, their state, and the default one |
| `lp -d Office file.pdf` | print a file (`lpr -P Office file.pdf` also works) |
| `lpstat -o` / `lpq` | jobs waiting in the queue |
| `cancel Office-42` | remove job 42 (`lprm` also works) |
| `lpoptions -d Office` | make `Office` your default printer |
| `ippfind` | find IPP printers on the network |

```
$ lpstat -p -d
printer Office is idle.  enabled since Mon 21 Dec 2026 09:12:03
system default destination: Office
```

## Driverless printing

Most printers sold in the last decade support **IPP Everywhere** (or AirPrint and Mopria, which are close cousins). Such a printer:

- announces itself on the local network (mDNS / DNS-SD, handled by Avahi);
- tells CUPS what it can do: paper sizes, color, duplex;
- accepts standard formats such as PDF or PWG raster.

So CUPS needs **no driver**: the printer usually appears by itself. To add one by hand:

```
# lpadmin -p Office -E -v ipp://office-laser.local/ipp/print -m everywhere
```

USB printers can do the same through IPP-over-USB (the `ipp-usb` service).

## Drivers and PPD files

Older and cheaper printers often understand only their own language. Then the filters do real work: **Ghostscript** turns the page into a bitmap (it acts as a **raster image processor**, RIP), and a driver encodes that bitmap for the printer. A **PPD** file (PostScript Printer Description) tells the driver the printer's resolution, paper sizes and trays.

> **Note:** PPD files and classic drivers are being phased out. Their replacement is **Printer Applications**: small services that wrap an old driver and make the printer look like an IPP Everywhere one to CUPS.

## Other desktop pieces

The desktop is a mix-and-match system: you can usually swap out any part you don't like. A few more pieces you will meet:

| Piece | What it does |
|---|---|
| freedesktop.org | shared standards that let desktops cooperate: `.desktop` launchers, `~/.config` and other XDG directories, notifications, portals |
| PipeWire | handles audio (it replaced PulseAudio and JACK on most distributions) and screen sharing; try `wpctl status` |
| Flatpak | sandboxed desktop apps that reach files, cameras and the screen only through portals |
| ChromeOS | a Linux system built around the Chrome browser, with most of the usual desktop stripped away |

> **Key idea:** CUPS queues a job, filters convert it if needed, and a backend sends it out over IPP or USB. With driverless IPP Everywhere printers, the conversion step often does nothing at all.
