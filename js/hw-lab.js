(function () {
  'use strict';

  function formatFreq(hz) {
    if (!Number.isFinite(hz)) return '—';
    if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
    if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
    if (hz >= 1e3) return `${(hz / 1e3).toFixed(1)} kHz`;
    return `${hz.toFixed(0)} Hz`;
  }

  function formatOhm(ohm) {
    if (!Number.isFinite(ohm)) return '—';
    if (ohm >= 1e3) return `${(ohm / 1e3).toFixed(2)} kΩ`;
    if (ohm >= 1) return `${ohm.toFixed(2)} Ω`;
    return `${(ohm * 1e3).toFixed(1)} mΩ`;
  }

  function formatCapNf(nf) {
    if (nf >= 1000) return `${(nf / 1000).toFixed(nf % 1000 === 0 ? 0 : 1)} µF`;
    return `${nf} nF`;
  }

  function getTokens(el) {
    const style = getComputedStyle(el);
    return {
      bg: style.getPropertyValue('--hw-surface').trim() || '#ffffff',
      text: style.getPropertyValue('--hw-text').trim() || '#303936',
      muted: style.getPropertyValue('--hw-muted').trim() || '#5c6b64',
      grid: style.getPropertyValue('--hw-grid').trim() || '#e3ebe6',
      curve1: style.getPropertyValue('--hw-curve-1').trim() || '#3b6f62',
      curve2: style.getPropertyValue('--hw-curve-2').trim() || '#b57c3a',
      curve3: style.getPropertyValue('--hw-curve-3').trim() || '#8c9d95',
      danger: style.getPropertyValue('--hw-danger').trim() || '#b84a45',
      ok: style.getPropertyValue('--hw-ok').trim() || '#3a7c5e',
    };
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildCapSrfSvg(result, tokens) {
    const W = 720;
    const H = 310;
    const pad = { l: 62, r: 24, t: 24, b: 42 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const fMinLog = 4; // 10 kHz
    const fMaxLog = 9; // 1 GHz
    const zMinLog = -2.5; // ~3 mOhm
    const zMaxLog = 3; // 1 kOhm

    const xOf = f => pad.l + ((Math.log10(f) - fMinLog) / (fMaxLog - fMinLog)) * pw;
    const yOf = z => {
      const clamped = Math.min(zMaxLog, Math.max(zMinLog, Math.log10(Math.max(z, 1e-4))));
      return pad.t + ((zMaxLog - clamped) / (zMaxLog - zMinLog)) * ph;
    };

    const gridLines = [];
    const fLabels = [
      { log: 4, text: '10k' },
      { log: 5, text: '100k' },
      { log: 6, text: '1M' },
      { log: 7, text: '10M' },
      { log: 8, text: '100M' },
      { log: 9, text: '1G' },
    ];
    for (const fl of fLabels) {
      const x = pad.l + ((fl.log - fMinLog) / (fMaxLog - fMinLog)) * pw;
      gridLines.push(`<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${tokens.grid}" stroke-width="1"/>`);
      gridLines.push(`<text x="${x.toFixed(1)}" y="${H - pad.b + 18}" text-anchor="middle" font-size="11" fill="${tokens.muted}">${fl.text}</text>`);
    }
    const zLabels = [
      { log: -2, text: '10mΩ' },
      { log: -1, text: '0.1Ω' },
      { log: 0, text: '1Ω' },
      { log: 1, text: '10Ω' },
      { log: 2, text: '100Ω' },
      { log: 3, text: '1kΩ' },
    ];
    for (const zl of zLabels) {
      const y = pad.t + ((zMaxLog - zl.log) / (zMaxLog - zMinLog)) * ph;
      gridLines.push(`<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="${tokens.grid}" stroke-width="1"/>`);
      gridLines.push(`<text x="${pad.l - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.muted}">${zl.text}</text>`);
    }

    const toPath = getter =>
      result.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(p.freqHz).toFixed(1)},${yOf(getter(p)).toFixed(1)}`)
        .join(' ');

    const paths = [];
    if (result.params.enableC2) {
      paths.push(`<path d="${toPath(p => p.z1Mag)}" fill="none" stroke="${tokens.curve3}" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.8"/>`);
      paths.push(`<path d="${toPath(p => p.z2Mag)}" fill="none" stroke="${tokens.curve2}" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.8"/>`);
    }
    paths.push(`<path d="${toPath(p => p.zMag)}" fill="none" stroke="${tokens.curve1}" stroke-width="2.4"/>`);

    const markers = [];
    const srf1X = xOf(result.srf1Hz);
    const srf1Y = yOf(result.zAtSrf1Ohm);
    markers.push(`<circle cx="${srf1X.toFixed(1)}" cy="${srf1Y.toFixed(1)}" r="4" fill="${tokens.curve1}"/>`);
    markers.push(`<text x="${Math.min(W - pad.r - 4, srf1X + 6).toFixed(1)}" y="${Math.min(H - pad.b - 6, srf1Y + 14).toFixed(1)}" font-size="11" fill="${tokens.curve1}">f0=${formatFreq(result.srf1Hz)}</text>`);

    if (result.antiResonance) {
      const ax = xOf(result.antiResonance.freqHz);
      const ay = yOf(result.antiResonance.zMag);
      markers.push(`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="4.5" fill="${tokens.danger}"/>`);
      markers.push(`<text x="${Math.min(W - pad.r - 120, Math.max(pad.l + 4, ax - 36)).toFixed(1)}" y="${Math.max(pad.t + 14, ay - 9).toFixed(1)}" font-size="11" font-weight="600" fill="${tokens.danger}">反谐振峰 ${formatOhm(result.antiResonance.zMag)}</text>`);
    }

    const legend = result.params.enableC2
      ? `<text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.muted}">实线: 并联总阻抗 |Z| · 虚线: C1 / C2 单体</text>`
      : `<text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.muted}">实线: 单颗电容阻抗 |Z(f)| (Hz)</text>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="去耦电容阻抗频率曲线">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>
      ${gridLines.join('')}
      ${paths.join('')}
      ${markers.join('')}
      ${legend}
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">频率 f (Hz, 对数坐标)</text>
    </svg>`;
  }

  function buildMillerSvg(result, tokens) {
    const W = 720;
    const H = 310;
    const pad = { l: 58, r: 54, t: 26, b: 40 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const vgsMax = Math.max(result.params.vth * 1.6, result.vgsPeak * 1.25, 4.0);
    const vswMax = Math.max(result.params.vBus * 1.12, 20);
    const tMax = result.tTotalNs;

    const xOf = t => pad.l + (t / tMax) * pw;
    const yVgs = v => pad.t + (1 - Math.min(vgsMax, Math.max(0, v)) / vgsMax) * ph;
    const yVsw = v => pad.t + (1 - Math.min(vswMax, Math.max(0, v)) / vswMax) * ph;

    const grid = [];
    for (let i = 0; i <= 5; i++) {
      const t = (tMax * i) / 5;
      const x = xOf(t);
      grid.push(`<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${x.toFixed(1)}" y="${H - pad.b + 17}" text-anchor="middle" font-size="11" fill="${tokens.muted}">${t.toFixed(0)}ns</text>`);
    }
    for (let i = 0; i <= 4; i++) {
      const v = (vgsMax * i) / 4;
      const y = yVgs(v);
      grid.push(`<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${pad.l - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.curve1}">${v.toFixed(1)}V</text>`);
      const vs = (vswMax * i) / 4;
      grid.push(`<text x="${W - pad.r + 7}" y="${(y + 4).toFixed(1)}" text-anchor="start" font-size="11" fill="${tokens.curve2}">${vs.toFixed(0)}V</text>`);
    }

    const vswPath = result.points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yVsw(p.vSw).toFixed(1)}`)
      .join(' ');
    const vgsPath = result.points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yVgs(p.vGs).toFixed(1)}`)
      .join(' ');

    const vthY = yVgs(result.params.vth);
    const peakPoint = result.points.reduce((best, p) => (p.vGs > best.vGs ? p : best), result.points[0]);
    const peakColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="半桥米勒寄生导通双轨波形">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>
      ${grid.join('')}
      <line x1="${pad.l}" y1="${vthY.toFixed(1)}" x2="${W - pad.r}" y2="${vthY.toFixed(1)}" stroke="${tokens.danger}" stroke-width="1.4" stroke-dasharray="5 4"/>
      <text x="${W - pad.r - 4}" y="${(vthY - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="${tokens.danger}">VGS(th) = ${result.params.vth.toFixed(1)} V 误导通红线</text>
      <path d="${vswPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 3"/>
      <path d="${vgsPath}" fill="none" stroke="${peakColor}" stroke-width="2.4"/>
      <circle cx="${xOf(peakPoint.tNs).toFixed(1)}" cy="${yVgs(peakPoint.vGs).toFixed(1)}" r="4.5" fill="${peakColor}"/>
      <text x="${Math.min(W - pad.r - 105, xOf(peakPoint.tNs) + 8).toFixed(1)}" y="${Math.max(pad.t + 14, yVgs(peakPoint.vGs) - 8).toFixed(1)}" font-size="11" font-weight="600" fill="${peakColor}">VGS,peak = ${result.vgsPeak.toFixed(2)} V</text>
      <text x="${pad.l}" y="15" font-size="11" fill="${tokens.curve1}">左轴实线: 下管 VGS(t)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">右轴虚线: 桥臂节点 VSW(t)</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
    </svg>`;
  }

  class HwLabElement extends HTMLElement {
    connectedCallback() {
      if (this._initialized) return;
      this._initialized = true;
      this._kind = (this.getAttribute('lab') || '').trim();
      this._state = this._initialState();
      this._renderShell();
      this._update();

      this._themeObserver = new MutationObserver(() => this._update());
      this._themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
    }

    disconnectedCallback() {
      if (this._themeObserver) {
        this._themeObserver.disconnect();
        this._themeObserver = null;
      }
    }

    _initialState() {
      if (this._kind === 'cap-srf') {
        return {
          c1Nf: 100,
          esl1Nh: 1.0,
          esr1Mohm: 20,
          enableC2: false,
          c2Nf: 10,
          esl2Nh: 0.5,
          esr2Mohm: 15,
        };
      }
      if (this._kind === 'miller-dvdt') {
        return {
          vBus: 48,
          trNs: 15,
          rgOhm: 15,
          cgdPf: 120,
          cgsPf: 1200,
          vth: 2.0,
          millerClamp: false,
        };
      }
      return {};
    }

    _renderShell() {
      if (!window.HwLabSim) return;
      if (this._kind === 'cap-srf') {
        this._renderCapSrfShell();
      } else if (this._kind === 'miller-dvdt') {
        this._renderMillerShell();
      }
    }

    _sliderMarkup(key, label, min, max, step, valText) {
      const id = `hw-${this._kind}-${key}-${Math.random().toString(36).slice(2, 7)}`;
      return `<div class="hw-lab-field" data-field="${key}">
        <div class="hw-lab-field-head">
          <label for="${id}">${label}</label>
          <span class="hw-lab-field-val" data-val-for="${key}">${valText}</span>
        </div>
        <input id="${id}" type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${this._state[key]}" aria-valuetext="${valText}">
      </div>`;
    }

    _renderCapSrfShell() {
      this.innerHTML = `<section class="hw-lab-card" aria-label="去耦电容自谐振与并联反谐振实验台">
        <div class="hw-lab-header">
          <h4 class="hw-lab-title">交互实验台 · 去耦电容自谐振与并联反谐振</h4>
          <span class="hw-lab-badge">cap-srf</span>
        </div>
        <p class="hw-lab-subtitle">拖动容值与寄生电感，观察单颗 MLCC 越过自谐振点后如何“变身电感”；勾选并联第二颗电容，查看两颗电容之间拱起的反谐振阻抗尖峰。</p>
        <div class="hw-lab-metrics" data-metrics></div>
        <div class="hw-lab-plot-wrap" data-plot></div>
        <div class="hw-lab-controls">
          ${this._sliderMarkup('c1Nf', '主电容 C1', 10, 10000, 10, formatCapNf(this._state.c1Nf))}
          ${this._sliderMarkup('esl1Nh', '等效串联电感 ESL1', 0.3, 5.0, 0.1, `${this._state.esl1Nh.toFixed(1)} nH`)}
          ${this._sliderMarkup('esr1Mohm', '等效串联电阻 ESR1', 5, 200, 5, `${this._state.esr1Mohm} mΩ`)}
          ${this._sliderMarkup('c2Nf', '并联高频电容 C2', 1, 1000, 1, formatCapNf(this._state.c2Nf))}
          ${this._sliderMarkup('esl2Nh', '高频电容 ESL2', 0.2, 3.0, 0.1, `${this._state.esl2Nh.toFixed(1)} nH`)}
          ${this._sliderMarkup('esr2Mohm', '高频电容 ESR2', 5, 200, 5, `${this._state.esr2Mohm} mΩ`)}
        </div>
        <div class="hw-lab-toggle-row">
          <label class="hw-lab-toggle">
            <input type="checkbox" data-toggle="enableC2" ${this._state.enableC2 ? 'checked' : ''}>
            <span>并联第二颗高频电容 C2（复现反谐振尖峰）</span>
          </label>
          <div class="hw-lab-actions">
            <button type="button" class="hw-lab-btn" data-action="reset">重置默认</button>
            <button type="button" class="hw-lab-btn" data-action="svg">导出 SVG</button>
            <button type="button" class="hw-lab-btn" data-action="csv">导出 CSV</button>
          </div>
        </div>
      </section>`;
      this._bindEvents();
    }

    _renderMillerShell() {
      this.innerHTML = `<section class="hw-lab-card" aria-label="半桥 MOS 管米勒 dv/dt 寄生导通实验台">
        <div class="hw-lab-header">
          <h4 class="hw-lab-title">交互实验台 · 半桥 MOS 管米勒 dv/dt 寄生导通</h4>
          <span class="hw-lab-badge">miller-dvdt</span>
        </div>
        <p class="hw-lab-subtitle">下管驱动维持 0 V 关断时，上管高速开通产生的 dV/dt 会经 Cgd 向栅极灌入位移电流。试着收紧上升时间或加大栅阻，再开启米勒钳位对比效果。</p>
        <div class="hw-lab-metrics" data-metrics></div>
        <div class="hw-lab-plot-wrap" data-plot></div>
        <div class="hw-lab-controls">
          ${this._sliderMarkup('vBus', '母线电压 Vbus', 12, 80, 2, `${this._state.vBus} V`)}
          ${this._sliderMarkup('trNs', '上管上升时间 tr', 5, 80, 1, `${this._state.trNs} ns`)}
          ${this._sliderMarkup('rgOhm', '关断栅阻 Rg', 1, 47, 1, `${this._state.rgOhm} Ω`)}
          ${this._sliderMarkup('cgdPf', '米勒电容 Cgd', 10, 600, 10, `${this._state.cgdPf} pF`)}
          ${this._sliderMarkup('cgsPf', '栅源电容 Cgs', 200, 6000, 100, `${this._state.cgsPf} pF`)}
          ${this._sliderMarkup('vth', '阈值电压 VGS(th)', 0.8, 4.5, 0.1, `${this._state.vth.toFixed(1)} V`)}
        </div>
        <div class="hw-lab-toggle-row">
          <label class="hw-lab-toggle">
            <input type="checkbox" data-toggle="millerClamp" ${this._state.millerClamp ? 'checked' : ''}>
            <span>启用有源米勒钳位（等效 1.2 Ω 低阻旁路）</span>
          </label>
          <div class="hw-lab-actions">
            <button type="button" class="hw-lab-btn" data-action="reset">重置默认</button>
            <button type="button" class="hw-lab-btn" data-action="svg">导出 SVG</button>
            <button type="button" class="hw-lab-btn" data-action="csv">导出 CSV</button>
          </div>
        </div>
      </section>`;
      this._bindEvents();
    }

    _bindEvents() {
      this.querySelectorAll('input[type="range"]').forEach(input => {
        input.addEventListener('input', () => {
          const key = input.dataset.key;
          this._state[key] = Number(input.value);
          this._update();
        });
      });
      this.querySelectorAll('input[type="checkbox"][data-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
          this._state[cb.dataset.toggle] = cb.checked;
          this._update();
        });
      });
      this.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
        this._state = this._initialState();
        this.querySelectorAll('input[type="range"]').forEach(input => {
          input.value = this._state[input.dataset.key];
        });
        this.querySelectorAll('input[type="checkbox"][data-toggle]').forEach(cb => {
          cb.checked = Boolean(this._state[cb.dataset.toggle]);
        });
        this._update();
      });
      this.querySelector('[data-action="svg"]')?.addEventListener('click', () => {
        if (!this._lastSvg) return;
        triggerDownload(`hw-lab-${this._kind}.svg`, this._lastSvg, 'image/svg+xml;charset=utf-8');
      });
      this.querySelector('[data-action="csv"]')?.addEventListener('click', () => {
        if (!this._lastResult) return;
        const csv =
          this._kind === 'cap-srf'
            ? window.HwLabSim.formatCapSrfCsv(this._lastResult)
            : window.HwLabSim.formatMillerCsv(this._lastResult);
        triggerDownload(`hw-lab-${this._kind}.csv`, csv, 'text/csv;charset=utf-8');
      });
    }

    _setVal(key, text) {
      const span = this.querySelector(`[data-val-for="${key}"]`);
      if (span) span.textContent = text;
      const input = this.querySelector(`input[data-key="${key}"]`);
      if (input) input.setAttribute('aria-valuetext', text);
    }

    _update() {
      if (!window.HwLabSim) return;
      const tokens = getTokens(this);
      const metricsEl = this.querySelector('[data-metrics]');
      const plotEl = this.querySelector('[data-plot]');
      if (!metricsEl || !plotEl) return;

      if (this._kind === 'cap-srf') {
        const res = window.HwLabSim.simulateCapSrf(this._state);
        this._lastResult = res;
        this._setVal('c1Nf', formatCapNf(res.params.c1Nf));
        this._setVal('esl1Nh', `${res.params.esl1Nh.toFixed(1)} nH`);
        this._setVal('esr1Mohm', `${res.params.esr1Mohm} mΩ`);
        this._setVal('c2Nf', formatCapNf(res.params.c2Nf));
        this._setVal('esl2Nh', `${res.params.esl2Nh.toFixed(1)} nH`);
        this._setVal('esr2Mohm', `${res.params.esr2Mohm} mΩ`);

        ['c2Nf', 'esl2Nh', 'esr2Mohm'].forEach(k => {
          const field = this.querySelector(`[data-field="${k}"]`);
          if (field) field.style.opacity = res.params.enableC2 ? '1' : '0.45';
        });

        metricsEl.innerHTML = `
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">C1 自谐振频率 f0</div>
            <div class="hw-lab-metric-value">${formatFreq(res.srf1Hz)}</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">谷底最小阻抗 (ESR1)</div>
            <div class="hw-lab-metric-value">${formatOhm(res.zAtSrf1Ohm)}</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">C2 自谐振频率</div>
            <div class="hw-lab-metric-value">${res.srf2Hz ? formatFreq(res.srf2Hz) : '未启用'}</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">并联反谐振尖峰</div>
            <div class="hw-lab-metric-value ${res.antiResonance ? 'is-warn' : ''}">${
              res.antiResonance
                ? `${formatOhm(res.antiResonance.zMag)} @ ${formatFreq(res.antiResonance.freqHz)}`
                : '无'
            }</div>
          </div>`;
        this._lastSvg = buildCapSrfSvg(res, tokens);
        plotEl.innerHTML = this._lastSvg;
      } else if (this._kind === 'miller-dvdt') {
        const res = window.HwLabSim.simulateMillerDvdt(this._state);
        this._lastResult = res;
        this._setVal('vBus', `${res.params.vBus} V`);
        this._setVal('trNs', `${res.params.trNs} ns`);
        this._setVal('rgOhm', `${res.params.rgOhm} Ω`);
        this._setVal('cgdPf', `${res.params.cgdPf} pF`);
        this._setVal('cgsPf', `${res.params.cgsPf} pF`);
        this._setVal('vth', `${res.params.vth.toFixed(1)} V`);

        const statusMap = {
          safe: { text: '安全（未触及阈值）', cls: 'is-safe' },
          warning: { text: '临界预警（裕量不足）', cls: 'is-warn' },
          'shoot-through': { text: '寄生误导通风险！', cls: 'is-danger' },
        };
        const st = statusMap[res.status];

        metricsEl.innerHTML = `
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">桥臂 dv/dt 斜率</div>
            <div class="hw-lab-metric-value">${res.dvdtVPerNs.toFixed(2)} V/ns</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">等效关断阻抗 Rg,eff</div>
            <div class="hw-lab-metric-value">${res.rgEff.toFixed(2)} Ω</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">栅极毛刺峰值 VGS,peak</div>
            <div class="hw-lab-metric-value ${st.cls}">${res.vgsPeak.toFixed(2)} V</div>
          </div>
          <div class="hw-lab-metric">
            <div class="hw-lab-metric-label">状态判定</div>
            <div class="hw-lab-metric-value ${st.cls}">${st.text}</div>
          </div>`;
        this._lastSvg = buildMillerSvg(res, tokens);
        plotEl.innerHTML = this._lastSvg;
      }
    }
  }

  if (typeof customElements !== 'undefined' && !customElements.get('hw-lab')) {
    customElements.define('hw-lab', HwLabElement);
  }
})();
