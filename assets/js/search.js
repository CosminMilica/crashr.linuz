(() => {
  const dialog = document.querySelector('[data-search]')

  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  function matcher(term) {
    const body = escapeRe(term)
    return /^[a-z0-9]/i.test(term) ? new RegExp('(?:^|[^a-z0-9])(' + body + ')', 'gi') : new RegExp('()(' + body + ')', 'gi')
  }

  function markLesson() {
    const m = location.hash.match(/^#q=(.+)$/)
    const article = document.querySelector('article.prose')
    if (!m || !article) return
    let q
    try { q = decodeURIComponent(m[1]) } catch { return }
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)
    if (!terms.length) return
    const res = terms.map(matcher)
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('svg, script, style, mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    })
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    let first = null
    for (const node of nodes) {
      const s = node.nodeValue
      const spans = []
      for (const re of res) {
        re.lastIndex = 0
        let x
        while ((x = re.exec(s))) {
          const word = x[x.length - 1]
          const start = x.index + x[0].length - word.length
          spans.push([start, start + word.length])
        }
      }
      if (!spans.length) continue
      spans.sort((a, b) => a[0] - b[0])
      const frag = document.createDocumentFragment()
      let pos = 0
      for (const [a, b] of spans) {
        if (a < pos) continue
        frag.append(s.slice(pos, a))
        const mark = document.createElement('mark')
        mark.className = 'search-mark'
        mark.textContent = s.slice(a, b)
        frag.append(mark)
        first ??= mark
        pos = b
      }
      frag.append(s.slice(pos))
      node.replaceWith(frag)
    }
    if (first) {
      first.classList.add('search-mark--first')
      first.scrollIntoView({ block: 'center' })
    }
  }

  markLesson()
  window.addEventListener('hashchange', markLesson)

  if (dialog) {
    const input = dialog.querySelector('[data-search-input]')
    const results = dialog.querySelector('[data-search-results]')
    const status = dialog.querySelector('[data-search-status]')
    const LIMIT_TITLES = 25
    const LIMIT_TEXT = 40
    let index = null
    let text = null
    let indexLoad = null
    let textLoad = null
    let textFailed = false
    let active = -1
    let timer = 0

    const getJSON = url => fetch(url).then(r => {
      if (!r.ok) throw new Error(r.status)
      return r.json()
    })

    const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
    const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      return entities[e.toLowerCase()] ?? m
    })

    function loadIndex() {
      indexLoad ??= getJSON(dialog.dataset.index).then(d => { index = d })
      return indexLoad
    }

    function loadText() {
      textLoad ??= getJSON(dialog.dataset.text).then(d => {
        for (const k in d) d[k] = decode(d[k])
        text = d
      }).catch(() => { textFailed = true })
      return textLoad
    }

    const escapeHTML = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

    function firstMatch(re, s) {
      re.lastIndex = 0
      const m = re.exec(s)
      if (!m) return -1
      return m.index + m[0].length - m[m.length - 1].length
    }

    function count(re, s, max) {
      re.lastIndex = 0
      let n = 0
      while (n < max && re.exec(s)) n++
      return n
    }

    function highlight(s, res) {
      const marks = []
      for (const re of res) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(s))) {
          const word = m[m.length - 1]
          const start = m.index + m[0].length - word.length
          marks.push([start, start + word.length])
          if (!word.length) re.lastIndex++
        }
      }
      marks.sort((a, b) => a[0] - b[0])
      let out = ''
      let pos = 0
      for (const [a, b] of marks) {
        if (a < pos) continue
        out += escapeHTML(s.slice(pos, a)) + '<mark>' + escapeHTML(s.slice(a, b)) + '</mark>'
        pos = b
      }
      return out + escapeHTML(s.slice(pos))
    }

    function snippet(body, at, res) {
      let start = Math.max(0, at - 70)
      let end = Math.min(body.length, at + 130)
      if (start > 0) start = body.indexOf(' ', start) + 1 || start
      if (end < body.length) end = body.lastIndexOf(' ', end) > at ? body.lastIndexOf(' ', end) : end
      return (start > 0 ? '… ' : '') + highlight(body.slice(start, end), res) + (end < body.length ? ' …' : '')
    }

    function search(q) {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)
      if (!terms.length) return null
      const res = terms.map(matcher)
      const exact = terms.map(t => new RegExp(matcher(t).source + '(?![a-z0-9])', 'gi'))
      const phrase = terms.length > 1 ? new RegExp(matcher(terms.join(' ')).source.replace(/ /g, '\\s+'), 'gi') : null
      const test = (re, s) => { re.lastIndex = 0; return re.test(s) }

      const courses = index.courses
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => res.every(re => test(re, c.t)))

      const titles = []
      const inText = []
      for (const l of index.lessons) {
        const body = text ? text[l.u] || '' : ''
        let score = 0
        let titleHits = 0
        let ok = true
        for (let j = 0; j < res.length; j++) {
          const re = res[j]
          const t = test(re, l.t)
          const s = test(re, l.s)
          const k = test(re, l.k)
          const d = test(re, l.d)
          const n = body ? count(re, body, 25) : 0
          if (!t && !s && !k && !d && !n) { ok = false; break }
          if (t) { titleHits++; score += test(exact[j], l.t) ? 160 : 100 }
          if (s) score += 25
          if (k) score += test(exact[j], l.k) ? 45 : 30
          if (d) score += 20
          score += n + (n ? count(exact[j], body, 25) * 2 : 0)
        }
        if (!ok) continue
        if (phrase) score += (test(phrase, l.t) ? 80 : 0) + (body ? count(phrase, body, 10) * 15 : 0)
        const hit = { l, score, body }
        if (titleHits === res.length) titles.push(hit)
        else inText.push(hit)
      }
      const byScore = (a, b) => b.score - a.score || a.l.t.length - b.l.t.length
      titles.sort(byScore)
      inText.sort(byScore)
      return { res, phrase, courses, titles, inText }
    }

    function item(href, title, meta, snip) {
      return '<a class="search-hit" role="option" href="' + escapeHTML(href) + '">' +
        '<span class="search-hit-meta">' + meta + '</span>' +
        '<span class="search-hit-title">' + title + '</span>' +
        (snip ? '<span class="search-hit-snip">' + snip + '</span>' : '') + '</a>'
    }

    function group(label, total, shown, html) {
      if (!total) return ''
      const more = total > shown ? '<p class="search-more">' + (total - shown) + ' more: add a word to narrow it down</p>' : ''
      return '<section class="search-group"><h2>' + label + ' <span>' + total + '</span></h2>' + html + more + '</section>'
    }

    function render() {
      const q = input.value.trim()
      active = -1
      if (!q) {
        results.innerHTML = ''
        status.textContent = 'Search every lesson of every course: titles first, then the lesson text.'
        return
      }
      if (!index) {
        status.textContent = 'Loading…'
        return
      }
      const r = search(q)
      const { res } = r
      let html = ''

      html += group('Courses', r.courses.length, r.courses.length, r.courses.map(({ c }) =>
        item(c.u, highlight(c.t, res), 'Course', escapeHTML(c.d))).join(''))

      const lessonItem = h => {
        const course = index.courses[h.l.c]
        let snip = ''
        const href = h.l.u + '#q=' + encodeURIComponent(q)
        if (h.body) {
          const near = r.phrase ? firstMatch(r.phrase, h.body) : -1
          const at = near >= 0 ? near : Math.min(...res.map(re => firstMatch(re, h.body)).filter(i => i >= 0))
          if (Number.isFinite(at)) snip = snippet(h.body, at, res)
        }
        if (!snip) snip = highlight(h.l.d, res)
        const meta = escapeHTML(course.t) + ' · ' + highlight(h.l.s, res)
        return item(href, highlight(h.l.t, res), meta, snip)
      }

      html += group('In lesson titles', r.titles.length, Math.min(r.titles.length, LIMIT_TITLES), r.titles.slice(0, LIMIT_TITLES).map(lessonItem).join(''))
      html += group('In lessons', r.inText.length, Math.min(r.inText.length, LIMIT_TEXT), r.inText.slice(0, LIMIT_TEXT).map(lessonItem).join(''))
      results.innerHTML = html

      const found = r.courses.length + r.titles.length + r.inText.length
      if (!text && !textFailed) status.textContent = 'Titles and summaries searched. Loading the lesson text…'
      else if (textFailed) status.textContent = 'The lesson text could not be loaded; only titles and summaries were searched.'
      else status.textContent = found ? found + (found === 1 ? ' result' : ' results') : 'Nothing found for “' + q + '”.'
    }

    function schedule() {
      clearTimeout(timer)
      timer = setTimeout(render, 90)
    }

    function open() {
      if (!dialog.open) dialog.showModal()
      input.focus()
      input.select()
      loadIndex().then(() => {
        render()
        return loadText()
      }).then(render).catch(() => { status.textContent = 'Search could not be loaded. Check your connection and try again.' })
    }

    function move(step) {
      const hits = [...results.querySelectorAll('.search-hit')]
      if (!hits.length) return
      if (active >= 0) hits[active]?.classList.remove('is-active')
      active = (active + step + hits.length) % hits.length
      hits[active].classList.add('is-active')
      hits[active].scrollIntoView({ block: 'nearest' })
    }

    input.addEventListener('input', schedule)
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
      else if (e.key === 'Enter') {
        const hits = results.querySelectorAll('.search-hit')
        const target = hits[active >= 0 ? active : 0]
        if (target) { e.preventDefault(); target.click() }
      }
    })
    results.addEventListener('click', e => {
      if (e.target.closest('.search-hit')) dialog.close()
    })
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close()
    })
    dialog.querySelector('[data-search-close]').addEventListener('click', () => dialog.close())
    document.querySelectorAll('[data-search-open]').forEach(b => b.addEventListener('click', open))
    document.addEventListener('keydown', e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open() }
      else if (e.key === '/' && !typing && !dialog.open) { e.preventDefault(); open() }
    })
  }
})()
