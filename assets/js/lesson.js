const NAV_KEY = 'crashr.linuz.nav'
const root = document.documentElement
const nav = document.getElementById('sidenav')
const notesButton = document.querySelector('[data-notes-toggle]')
const overlayNav = window.matchMedia('(max-width: 1099px)')

function navShown() {
  return overlayNav.matches ? root.classList.contains('nav-open') : !root.classList.contains('nav-closed')
}

function syncNav() {
  document.querySelectorAll('[data-nav-toggle]').forEach(button => button.setAttribute('aria-expanded', String(navShown())))
}

function toggleNav() {
  if (overlayNav.matches) {
    root.classList.toggle('nav-open')
  } else {
    const closed = root.classList.toggle('nav-closed')
    try {
      localStorage.setItem(NAV_KEY, closed ? 'closed' : 'open')
    } catch {}
  }
  syncNav()
  if (navShown()) centerCurrent()
}

function centerCurrent() {
  const current = nav && nav.querySelector('[aria-current="page"]')
  if (!current) return
  const top = current.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop
  nav.scrollTop = top - nav.clientHeight / 2
}

function setNotes(open) {
  root.classList.toggle('notes-open', open)
  if (notesButton) notesButton.setAttribute('aria-expanded', String(open))
}

document.querySelectorAll('[data-nav-toggle]').forEach(button => button.addEventListener('click', toggleNav))
if (notesButton) notesButton.addEventListener('click', () => setNotes(!root.classList.contains('notes-open')))

document.addEventListener('click', event => {
  if (root.classList.contains('notes-open') && !event.target.closest('#notes, [data-notes-toggle]')) setNotes(false)
  if (root.classList.contains('nav-open') && !event.target.closest('#sidenav, [data-nav-toggle]')) {
    root.classList.remove('nav-open')
    syncNav()
  }
})

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  setNotes(false)
  root.classList.remove('nav-open')
  syncNav()
})

overlayNav.addEventListener('change', () => {
  root.classList.remove('nav-open')
  syncNav()
})

syncNav()
if (nav && navShown()) centerCurrent()
