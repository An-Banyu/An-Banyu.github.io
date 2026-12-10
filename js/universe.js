function dark() {
    var s = document.getElementById("universe");
    if (!s) return;
    var h = s.getContext("2d");
    if (!h) return;
    var n = 0, e = 0, i = 0, t = 0.05, cometsReady = false, a = "180,184,240", r = "226,225,142", d = "226,225,224", c = [];
    var initialized = false;
    var resizeFrame = 0;
    var frame = 0;
    var lastDraw = 0;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function isActive() {
      return !document.hidden && !reducedMotion.matches &&
        document.documentElement.getAttribute('data-theme') === 'dark';
    }

    function f() {
      n = window.innerWidth;
      e = window.innerHeight;
      i = Math.floor(0.216 * n);
      s.setAttribute("width", n);
      s.setAttribute("height", e);
    }

    function u() {
      h.clearRect(0, 0, n, e);
      for (var len = c.length, idx = 0; idx < len; idx++) {
        var star = c[idx];
        star.move();
        star.fadeIn();
        star.fadeOut();
        star.draw();
      }
    }

    function Star() {
      this.reset = function () {
        this.giant = m(3);
        this.comet = !this.giant && cometsReady && m(10);
        this.x = l(0, n - 10);
        this.y = l(0, e);
        this.r = l(1.1, 2.6);
        this.dx = l(t, 6 * t) + (this.comet + 1 - 1) * t * l(50, 120) + 2 * t;
        this.dy = -l(t, 6 * t) - (this.comet + 1 - 1) * t * l(50, 120);
        this.fadingOut = null;
        this.fadingIn = !0;
        this.opacity = 0;
        this.opacityTresh = l(.2, 1 - .4 * (this.comet + 1 - 1));
        this.do = l(5e-4, .002) + .001 * (this.comet + 1 - 1);
      };

      this.fadeIn = function () {
        this.fadingIn && (this.fadingIn = !(this.opacity > this.opacityTresh), this.opacity += this.do);
      };

      this.fadeOut = function () {
        this.fadingOut && (this.fadingOut = !(this.opacity < 0), this.opacity -= this.do / 2, (this.x > n || this.y < 0) && (this.fadingOut = !1, this.reset()));
      };

      this.draw = function () {
        if (this.giant) {
          h.beginPath();
          h.fillStyle = "rgba(" + a + "," + this.opacity + ")";
          h.arc(this.x, this.y, 2, 0, 2 * Math.PI, !1);
          h.fill();
        } else if (this.comet) {
          h.beginPath();
          h.fillStyle = "rgba(" + d + "," + this.opacity + ")";
          h.arc(this.x, this.y, 1.5, 0, 2 * Math.PI, !1);
          h.fill();
          for (var step = 0; step < 30; step++) {
            h.fillStyle = "rgba(" + d + "," + (this.opacity - this.opacity / 20 * step) + ")";
            h.fillRect(this.x - this.dx / 4 * step, this.y - this.dy / 4 * step - 2, 2, 2);
          }
        } else {
          h.fillStyle = "rgba(" + r + "," + this.opacity + ")";
          h.fillRect(this.x, this.y, this.r, this.r);
        }
      };

      this.move = function () {
        this.x += this.dx;
        this.y += this.dy;
        !1 === this.fadingOut && this.reset();
        (this.x > n - n / 4 || this.y < 0) && (this.fadingOut = !0);
      };
    }

    function m(prob) {
      return Math.floor(1e3 * Math.random()) + 1 < 10 * prob;
    }

    function l(min, max) {
      return Math.random() * (max - min) + min;
    }

    function ensureInit() {
      if (initialized) return;
      initialized = true;
      f();
      for (var idx = 0; idx < i; idx++) {
        c[idx] = new Star();
        c[idx].reset();
      }
      setTimeout(function () { cometsReady = true; }, 50);
      u();
    }

    function onResize() {
      if (!initialized || !isActive() || resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(function () {
        resizeFrame = 0;
        if (!isActive()) return;
        f();
        while (c.length < i) {
          var extra = new Star();
          extra.reset();
          c.push(extra);
        }
        if (c.length > i) c.length = i;
      });
    }

    function animate(timestamp) {
      if (!isActive()) {
        frame = 0;
        return;
      }
      if (!lastDraw || timestamp - lastDraw >= 33) {
        lastDraw = timestamp;
        u();
      }
      frame = window.requestAnimationFrame(animate);
    }

    function updateAnimation() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastDraw = 0;
      if (isActive()) {
        ensureInit();
        frame = window.requestAnimationFrame(animate);
      }
    }

    window.addEventListener("resize", onResize, { passive: true });
    new MutationObserver(updateAnimation).observe(document.documentElement, {
      attributes: true, attributeFilter: ['data-theme']
    });
    document.addEventListener('visibilitychange', updateAnimation);
    reducedMotion.addEventListener('change', updateAnimation);
    updateAnimation();
  }

  dark();
