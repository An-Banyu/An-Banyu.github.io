const btf = {
  debounce: (func, wait = 0, immediate = false) => {
    let timeout
    return (...args) => {
      const later = () => {
        timeout = null
        if (!immediate) func(...args)
      }
      const callNow = immediate && !timeout
      clearTimeout(timeout)
      timeout = setTimeout(later, wait)
      if (callNow) func(...args)
    }
  },

  throttle: function (func, wait, options = {}) {
    let timeout, context, args
    let previous = 0

    const later = () => {
      previous = options.leading === false ? 0 : new Date().getTime()
      timeout = null
      func.apply(context, args)
      if (!timeout) context = args = null
    }

    const throttled = (...params) => {
      const now = new Date().getTime()
      if (!previous && options.leading === false) previous = now
      const remaining = wait - (now - previous)
      context = this
      args = params
      if (remaining <= 0 || remaining > wait) {
        if (timeout) {
          clearTimeout(timeout)
          timeout = null
        }
        previous = now
        func.apply(context, args)
        if (!timeout) context = args = null
      } else if (!timeout && options.trailing !== false) {
        timeout = setTimeout(later, remaining)
      }
    }

    return throttled
  },

  sidebarPaddingR: () => {
    const innerWidth = window.innerWidth
    const clientWidth = document.body.clientWidth
    const paddingRight = innerWidth - clientWidth
    if (innerWidth !== clientWidth) {
      document.body.style.paddingRight = paddingRight + 'px'
    }
  },

  snackbarShow: (text, showAction = false, duration = 2000) => {
    const { position, bgLight, bgDark } = GLOBAL_CONFIG.Snackbar
    const bg = document.documentElement.getAttribute('data-theme') === 'light' ? bgLight : bgDark
    Snackbar.show({
      text,
      backgroundColor: bg,
      showAction,
      duration,
      pos: position,
      customClass: 'snackbar-css'
    })
  },

  diffDate: (d, more = false) => {
    const dateNow = new Date()
    const datePost = new Date(d)
    const dateDiff = dateNow.getTime() - datePost.getTime()
    const minute = 1000 * 60
    const hour = minute * 60
    const day = hour * 24
    const month = day * 30
    const { dateSuffix } = GLOBAL_CONFIG

    if (!more) return parseInt(dateDiff / day)

    const monthCount = dateDiff / month
    const dayCount = dateDiff / day
    const hourCount = dateDiff / hour
    const minuteCount = dateDiff / minute

    if (monthCount > 12) return datePost.toISOString().slice(0, 10)
    if (monthCount >= 1) return `${parseInt(monthCount)} ${dateSuffix.month}`
    if (dayCount >= 1) return `${parseInt(dayCount)} ${dateSuffix.day}`
    if (hourCount >= 1) return `${parseInt(hourCount)} ${dateSuffix.hour}`
    if (minuteCount >= 1) return `${parseInt(minuteCount)} ${dateSuffix.min}`
    return dateSuffix.just
  },

  loadComment: (dom, callback) => {
    if ('IntersectionObserver' in window) {
      const observerItem = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          callback()
          observerItem.disconnect()
        }
      }, { threshold: [0] })
      observerItem.observe(dom)
    } else {
      callback()
    }
  },

  scrollToDest: (pos, time = 500) => {
    const currentPos = window.pageYOffset
    const isNavFixed = document.getElementById('page-header').classList.contains('fixed')
    if (currentPos > pos || isNavFixed) pos = pos - 70

    if ('scrollBehavior' in document.documentElement.style) {
      window.scrollTo({
        top: pos,
        behavior: 'smooth'
      })
      return
    }

    let start = null
    pos = +pos
    window.requestAnimationFrame(function step (currentTime) {
      start = !start ? currentTime : start
      const progress = currentTime - start
      if (currentPos < pos) {
        window.scrollTo(0, ((pos - currentPos) * progress / time) + currentPos)
      } else {
        window.scrollTo(0, currentPos - ((currentPos - pos) * progress / time))
      }
      if (progress < time) {
        window.requestAnimationFrame(step)
      } else {
        window.scrollTo(0, pos)
      }
    })
  },

  animateIn: (ele, text) => {
    ele.style.display = 'block'
    ele.style.animation = text
  },

  animateOut: (ele, text) => {
    ele.addEventListener('animationend', function f () {
      ele.style.display = ''
      ele.style.animation = ''
      ele.removeEventListener('animationend', f)
    })
    ele.style.animation = text
  },

  wrap: (selector, eleType, options) => {
    const createEle = document.createElement(eleType)
    for (const [key, value] of Object.entries(options)) {
      createEle.setAttribute(key, value)
    }
    selector.parentNode.insertBefore(createEle, selector)
    createEle.appendChild(selector)
  },

  isHidden: ele => ele.offsetHeight === 0 && ele.offsetWidth === 0,

  getEleTop: ele => {
    let actualTop = ele.offsetTop
    let current = ele.offsetParent

    while (current !== null) {
      actualTop += current.offsetTop
      current = current.offsetParent
    }

    return actualTop
  },

  loadLightbox: ele => {
    const service = GLOBAL_CONFIG.lightbox

    if (service === 'mediumZoom') {
      mediumZoom(ele, { background: 'var(--zoom-bg)' })
    }

    if (service === 'fancybox') {
      Array.from(ele).forEach(i => {
        if (i.parentNode.tagName !== 'A') {
          const dataSrc = i.dataset.lazySrc || i.src
          const fig = typeof i.closest === 'function' ? i.closest('figure') : null
          const figCap = fig && fig.querySelector('figcaption') ? fig.querySelector('figcaption').textContent.trim() : ''
          const dataCaption = figCap || i.title || i.alt || ''
          btf.wrap(i, 'a', { href: dataSrc, 'data-fancybox': 'gallery', 'data-caption': dataCaption, 'data-thumb': dataSrc })
        }
      })

      const bindFancyboxIfReady = () => {
        if (!window.fancyboxRun && typeof Fancybox !== 'undefined') {
          Fancybox.bind('[data-fancybox]', {
            Hash: false,
            Thumbs: {
              showOnStart: false
            },
            Images: {
              Panzoom: {
                maxScale: 4
              }
            },
            Carousel: {
              transition: 'slide'
            },
            Toolbar: {
              display: {
                left: ['infobar'],
                middle: [
                  'zoomIn',
                  'zoomOut',
                  'toggle1to1',
                  'rotateCCW',
                  'rotateCW',
                  'flipX',
                  'flipY'
                ],
                right: ['slideshow', 'thumbs', 'close']
              }
            }
          })
          window.fancyboxRun = true
          return true
        }
        return Boolean(window.fancyboxRun)
      }

      bindFancyboxIfReady()

      // Self-contained fallback modal if Fancybox CDN fails/lags, preventing raw image navigation without a close button.
      if (!window.__anbanyuLightboxFallbackBound) {
        window.__anbanyuLightboxFallbackBound = true
        const openFallbackModal = (src, caption) => {
          const existing = document.getElementById('anbanyu-lightbox-fallback')
          if (existing) existing.remove()
          const overlay = document.createElement('div')
          overlay.id = 'anbanyu-lightbox-fallback'
          overlay.setAttribute('role', 'dialog')
          overlay.setAttribute('aria-modal', 'true')
          overlay.setAttribute('aria-label', '图片放大预览')
          overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,20,18,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:56px 20px 24px;box-sizing:border-box;backdrop-filter:blur(4px);'

          const closeBtn = document.createElement('button')
          closeBtn.type = 'button'
          closeBtn.setAttribute('aria-label', '关闭大图预览')
          closeBtn.innerHTML = '<span style="font-size:20px;line-height:1">×</span><span>关闭</span>'
          closeBtn.style.cssText = 'position:fixed;top:14px;right:18px;z-index:100000;display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:999px;border:1px solid rgba(255,255,255,0.28);background:rgba(32,42,38,0.92);color:#f3f7f4;font-size:14px;font-weight:500;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.35);'

          const stage = document.createElement('div')
          stage.style.cssText = 'max-width:96vw;max-height:78vh;overflow:auto;display:flex;align-items:center;justify-content:center;'

          const img = document.createElement('img')
          img.src = src
          img.alt = caption || ''
          let zoomed = false
          img.style.cssText = 'max-width:94vw;max-height:76vh;width:auto;height:auto;object-fit:contain;background:#fff;padding:8px;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,0.45);cursor:zoom-in;transition:transform 0.18s ease;'
          img.addEventListener('click', ev => {
            ev.stopPropagation()
            zoomed = !zoomed
            if (zoomed) {
              img.style.maxWidth = 'none'
              img.style.maxHeight = 'none'
              img.style.width = 'min(1680px, 175vw)'
              img.style.cursor = 'zoom-out'
            } else {
              img.style.maxWidth = '94vw'
              img.style.maxHeight = '76vh'
              img.style.width = 'auto'
              img.style.cursor = 'zoom-in'
            }
          })
          stage.appendChild(img)
          overlay.appendChild(closeBtn)
          overlay.appendChild(stage)

          if (caption) {
            const cap = document.createElement('div')
            cap.textContent = caption
            cap.style.cssText = 'margin-top:12px;max-width:860px;max-height:11vh;overflow:auto;color:#d7e2dc;font-size:13px;line-height:1.65;text-align:center;padding:0 12px;'
            overlay.appendChild(cap)
          }

          const prevOverflow = document.documentElement.style.overflow
          document.documentElement.style.overflow = 'hidden'
          const close = () => {
            document.documentElement.style.overflow = prevOverflow
            document.removeEventListener('keydown', onKey)
            overlay.remove()
          }
          const onKey = ev => {
            if (ev.key === 'Escape') close()
          }
          closeBtn.addEventListener('click', ev => {
            ev.stopPropagation()
            close()
          })
          overlay.addEventListener('click', ev => {
            if (ev.target === overlay || ev.target === stage) close()
          })
          document.addEventListener('keydown', onKey)
          document.body.appendChild(overlay)
          closeBtn.focus()
        }

        document.addEventListener('click', ev => {
          const anchor = ev.target && typeof ev.target.closest === 'function' ? ev.target.closest('a[data-fancybox]') : null
          if (!anchor) return
          if (typeof Fancybox !== 'undefined') {
            if (!window.fancyboxRun) bindFancyboxIfReady()
            return
          }
          ev.preventDefault()
          openFallbackModal(anchor.getAttribute('href') || '', anchor.getAttribute('data-caption') || '')
        })
      }
    }
  },

  setLoading: {
    add: ele => {
      const html = `
        <div class="loading-container">
          <div class="loading-item">
            <div></div><div></div><div></div><div></div><div></div>
          </div>
        </div>
      `
      ele.insertAdjacentHTML('afterend', html)
    },
    remove: ele => {
      ele.nextElementSibling.remove()
    }
  },

  updateAnchor: (anchor) => {
    if (anchor !== window.location.hash) {
      if (!anchor) anchor = location.pathname
      const title = GLOBAL_CONFIG_SITE.title
      window.history.replaceState({
        url: location.href,
        title
      }, title, anchor)
    }
  },

  getScrollPercent: (currentTop, ele) => {
    const docHeight = ele.clientHeight
    const winHeight = document.documentElement.clientHeight
    const headerHeight = ele.offsetTop
    const contentMath = (docHeight > winHeight) ? (docHeight - winHeight) : (document.documentElement.scrollHeight - winHeight)
    const scrollPercent = (currentTop - headerHeight) / (contentMath)
    const scrollPercentRounded = Math.round(scrollPercent * 100)
    const percentage = (scrollPercentRounded > 100) ? 100 : (scrollPercentRounded <= 0) ? 0 : scrollPercentRounded
    return percentage
  },

  addGlobalFn: (key, fn, name = false, parent = window) => {
    const globalFn = parent.globalFn || {}
    const keyObj = globalFn[key] || {}

    if (name && keyObj[name]) return

    name = name || Object.keys(keyObj).length
    keyObj[name] = fn
    globalFn[key] = keyObj
    parent.globalFn = globalFn
  },

  addEventListenerPjax: (ele, event, fn, option = false) => {
    ele.addEventListener(event, fn, option)
    btf.addGlobalFn('pjax', () => {
      ele.removeEventListener(event, fn, option)
    })
  },

  removeGlobalFnEvent: (key, parent = window) => {
    const { globalFn = {} } = parent
    const keyObj = globalFn[key] || {}
    const keyArr = Object.keys(keyObj)
    if (!keyArr.length) return
    keyArr.forEach(i => {
      keyObj[i]()
    })
    delete parent.globalFn[key]
  }
}
