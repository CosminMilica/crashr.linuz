# crashr.linuz

Linux, learned by breaking it. Hands-on courses on how Linux systems work, published with GitHub Pages.

```
crashr.linuz/
├── _config.yml          # site settings, courses and their sections (levels, perf_levels, sec_levels)
├── _includes/course-dashboard.html # a course's dashboard, shared by all courses
├── _layouts/
│   ├── default.html     # header, footer
│   └── module.html      # module page with previous / next, works for any course
├── _modules/            # Linux Tutorial: one Markdown file per module, served at /linux/<file>/
├── _perf/               # Systems Performance: served at /systems-performance/<file>/
├── _sec/                # Security Engineering: served at /security-engineering/<file>/
├── assets/css/site.css  # crashr design tokens
├── assets/js/progress.js # visitor progress in localStorage
├── index.html           # course catalog
├── linux/index.html     # Linux Tutorial dashboard
├── security-engineering/index.html # Security Engineering dashboard
└── systems-performance/index.html # Systems Performance dashboard
```

## Courses

The catalog lists `courses` from `_config.yml`. Each course names its Jekyll `collection`, the config key of its section list (`levels`), and the book its credit line cites. A course with `soon: true` shows as "Coming soon" without a link; drop `soon` once it has content.

## Add or update a module

Each section is a chapter of the book and each module a subchapter. Files are named `SS-MM-name.md` (section, module). The dashboard reads the front matter:

| Field | Values |
|---|---|
| `order` | position inside its section: module `2.3` has `level: shell-basics`, `order: 3` |
| `level` | the section id from the course's section list in `_config.yml`, e.g. `shell-basics`, `methods` |
| `summary` | one line shown on the card |
| `topics` | short tags shown on the card |

The "Based on chapter N of …" line is added by the module layout from the section's `chapter` and the course's book in `_config.yml`.

A course can have parts: a section with `part: "…"` starts a new heading on the dashboard. A section can also name its own `book`, `author` and `publisher`, which then replace the course's in its credit line. The Linux Tutorial uses both: Part I (sections 1-17) is based on *How Linux Works*, Part II "Inside the kernel" (sections 18 and up) on Robert Love's *Linux Kernel Development*, updated to Linux 7.x.

## Visitor progress

Each visitor marks a module as Not started, In progress or Done on its page. It is stored in their browser's `localStorage` under `crashr.linuz.progress`, keyed by `collection/section/name` with the file's numbers removed, so renumbering a module keeps it but renaming it or moving it to another section resets it.

## Run locally

```sh
cd /Users/milicacosmin-sergiu/work/crashr.linuz
docker run --rm -it -p 4000:4000 -v "$PWD:/srv/jekyll" -w /srv/jekyll ruby:3.3 \
  sh -c 'gem install github-pages webrick --no-document && jekyll serve --host 0.0.0.0'
```

Open http://localhost:4000/crashr.linuz/.

## Publish

Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

For a custom domain such as `linuz.crashr.xyz`: set it under Settings → Pages, add a `CNAME` DNS record to `cosminmilica.github.io`, and change `baseurl` in `_config.yml` to `""`.
