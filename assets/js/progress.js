const KEY = 'crashr.linuz.progress'
const LABELS = { todo: 'Not started', doing: 'In progress', done: 'Done' }

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

function save(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
  } catch {}
}

// Keyed by course/section/name without the file's number prefixes, so renumbering keeps a visitor's progress.
const keyOf = id => id.replace(/[^/]*$/, name => name.replace(/^(\d+-)+/, ''))
const idOf = el => keyOf(el.dataset.module)
const stateOf = (progress, el) => progress[idOf(el)] || 'todo'

function paintDashboard() {
  const progress = load()
  const counts = { todo: 0, doing: 0, done: 0 }

  document.querySelectorAll('.module[data-module]').forEach(card => {
    const state = stateOf(progress, card)
    counts[state]++
    card.classList.remove('module--todo', 'module--doing', 'module--done')
    card.classList.add(`module--${state}`)
    const chip = card.querySelector('.chip')
    chip.className = `chip chip--${state}`
    chip.textContent = LABELS[state]
  })

  const summary = document.querySelector('[data-summary]')
  if (!summary) return
  summary.querySelector('[data-count]').textContent = `${counts.done} / ${counts.todo + counts.doing + counts.done}`
  for (const state of Object.keys(counts)) {
    summary.querySelector(`[data-seg="${state}"]`).style.flex = `${counts[state]} 1 0`
    summary.querySelector(`[data-legend="${state}"]`).textContent = counts[state]
  }
  summary.querySelector('.bar').setAttribute('aria-label', `${counts.done} done, ${counts.doing} in progress, ${counts.todo} not started`)
}

function paintCourses() {
  const progress = load()

  document.querySelectorAll('.course[data-course]').forEach(card => {
    const ids = card.dataset.course.split(' ').filter(Boolean).map(keyOf)
    const counts = { todo: 0, doing: 0, done: 0 }
    ids.forEach(id => counts[progress[id] || 'todo']++)

    const state = counts.done === ids.length ? 'done' : counts.done + counts.doing > 0 ? 'doing' : 'todo'
    card.classList.remove('module--todo', 'module--doing', 'module--done')
    card.classList.add(`module--${state}`)
    const chip = card.querySelector('.chip')
    chip.className = `chip chip--${state}`
    chip.textContent = LABELS[state]

    for (const s of Object.keys(counts)) card.querySelector(`[data-seg="${s}"]`).style.flex = `${counts[s]} 1 0`
    card.querySelector('[data-count]').textContent = `${counts.done} / ${ids.length} done`
    card.querySelector('.bar').setAttribute('aria-label', `${counts.done} of ${ids.length} modules done`)
  })
}

function paintNav() {
  const progress = load()
  document.querySelectorAll('.sidenav-link[data-module]').forEach(link => {
    const state = stateOf(progress, link)
    link.classList.toggle('sidenav-link--doing', state === 'doing')
    link.classList.toggle('sidenav-link--done', state === 'done')
  })
}

function wireControl() {
  const control = document.querySelector('.progress-control[data-module]')
  if (!control) return

  const paint = () => {
    const state = stateOf(load(), control)
    control.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.state === state))
    })
  }

  control.addEventListener('click', event => {
    const button = event.target.closest('button[data-state]')
    if (!button) return
    const progress = load()
    if (button.dataset.state === 'todo') delete progress[idOf(control)]
    else progress[idOf(control)] = button.dataset.state
    save(progress)
    paint()
    paintNav()
  })

  control.hidden = false
  window.addEventListener('pageshow', paint)
}

wireControl()
window.addEventListener('pageshow', paintDashboard)
window.addEventListener('pageshow', paintCourses)
window.addEventListener('pageshow', paintNav)
