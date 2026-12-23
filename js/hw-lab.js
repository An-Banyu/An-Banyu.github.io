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
    if (nf >= 1000) return `${Number((nf / 1000).toFixed(2))} µF`;
    if (nf < 1) return `${Number((nf * 1000).toFixed(0))} pF`;
    return `${Number(nf.toFixed(2))} nF`;
  }

  function formatDurationDays(days) {
    if (!Number.isFinite(days)) return '—';
    if (days >= 365) return `${(days / 365).toFixed(1)} 年 (${days.toFixed(0)} 天)`;
    if (days >= 2) return `${days.toFixed(1)} 天`;
    return `${(days * 24).toFixed(1)} 小时`;
  }

  function cleanNumText(val) {
    if (!Number.isFinite(val)) return '';
    return String(Number(val.toPrecision(6)));
  }

  function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function statusCls(status) {
    if (status === 'shoot-through') return 'is-danger';
    if (status === 'warning') return 'is-warn';
    return 'is-safe';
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
      warn: style.getPropertyValue('--hw-warn').trim() || '#b87a28',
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

  /* ===================== SVG PLOT BUILDERS ===================== */

  function buildLinearGrid(W, H, pad, xMax, xUnit, yMin, yMax, yUnit, tokens, yRightMax, yRightUnit) {
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const lines = [];
    for (let i = 0; i <= 5; i++) {
      const xv = (xMax * i) / 5;
      const x = pad.l + (pw * i) / 5;
      lines.push(`<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${tokens.grid}" stroke-width="1"/>`);
      const label = xv >= 100 ? xv.toFixed(0) : xv >= 10 ? xv.toFixed(1) : Number(xv.toFixed(2));
      lines.push(`<text x="${x.toFixed(1)}" y="${H - pad.b + 17}" text-anchor="middle" font-size="11" fill="${tokens.muted}">${label}${xUnit}</text>`);
    }
    for (let i = 0; i <= 4; i++) {
      const yv = yMin + ((yMax - yMin) * i) / 4;
      const y = pad.t + (1 - i / 4) * ph;
      lines.push(`<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="${tokens.grid}" stroke-width="1"/>`);
      const yl = Math.abs(yv) >= 100 ? yv.toFixed(0) : Math.abs(yv) >= 10 ? yv.toFixed(1) : Number(yv.toFixed(2));
      lines.push(`<text x="${pad.l - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.curve1}">${yl}${yUnit}</text>`);
      if (Number.isFinite(yRightMax)) {
        const rv = (yRightMax * i) / 4;
        const rl = rv >= 100 ? rv.toFixed(0) : rv >= 10 ? rv.toFixed(1) : Number(rv.toFixed(2));
        lines.push(`<text x="${W - pad.r + 7}" y="${(y + 4).toFixed(1)}" text-anchor="start" font-size="11" fill="${tokens.curve2}">${rl}${yRightUnit || ''}</text>`);
      }
    }
    return lines.join('');
  }

  function buildCapSrfSvg(result, tokens) {
    const W = 720, H = 310;
    const pad = { l: 62, r: 24, t: 24, b: 42 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const fMinLog = 4, fMaxLog = 9, zMinLog = -2.5, zMaxLog = 3;
    const xOf = f => pad.l + ((Math.log10(f) - fMinLog) / (fMaxLog - fMinLog)) * pw;
    const yOf = z => pad.t + ((zMaxLog - clamp(Math.log10(Math.max(z, 1e-4)), zMinLog, zMaxLog)) / (zMaxLog - zMinLog)) * ph;

    const grid = [];
    for (const fl of [{ l: 4, t: '10k' }, { l: 5, t: '100k' }, { l: 6, t: '1M' }, { l: 7, t: '10M' }, { l: 8, t: '100M' }, { l: 9, t: '1G' }]) {
      const x = pad.l + ((fl.l - fMinLog) / (fMaxLog - fMinLog)) * pw;
      grid.push(`<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${x.toFixed(1)}" y="${H - pad.b + 18}" text-anchor="middle" font-size="11" fill="${tokens.muted}">${fl.t}</text>`);
    }
    for (const zl of [{ l: -2, t: '10mΩ' }, { l: -1, t: '0.1Ω' }, { l: 0, t: '1Ω' }, { l: 1, t: '10Ω' }, { l: 2, t: '100Ω' }, { l: 3, t: '1kΩ' }]) {
      const y = pad.t + ((zMaxLog - zl.l) / (zMaxLog - zMinLog)) * ph;
      grid.push(`<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${pad.l - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.muted}">${zl.t}</text>`);
    }
    const toPath = fn => result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.freqHz).toFixed(1)},${yOf(fn(p)).toFixed(1)}`).join(' ');
    const paths = [];
    if (result.params.enableC2) {
      paths.push(`<path d="${toPath(p => p.z1Mag)}" fill="none" stroke="${tokens.curve3}" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.8"/>`);
      paths.push(`<path d="${toPath(p => p.z2Mag)}" fill="none" stroke="${tokens.curve2}" stroke-width="1.3" stroke-dasharray="4 4" opacity="0.8"/>`);
    }
    paths.push(`<path d="${toPath(p => p.zMag)}" fill="none" stroke="${tokens.curve1}" stroke-width="2.4"/>`);

    const markers = [];
    if (result.srf1Hz >= 1e4 && result.srf1Hz <= 1e9) {
      const sx = xOf(result.srf1Hz), sy = yOf(result.zAtSrf1Ohm);
      markers.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="${tokens.curve1}"/>`);
      markers.push(`<text x="${Math.min(W - pad.r - 4, sx + 6).toFixed(1)}" y="${Math.min(H - pad.b - 6, sy + 14).toFixed(1)}" font-size="11" fill="${tokens.curve1}">f0=${formatFreq(result.srf1Hz)}</text>`);
    }
    if (result.antiResonance) {
      const ax = xOf(result.antiResonance.freqHz), ay = yOf(result.antiResonance.zMag);
      markers.push(`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="4.5" fill="${tokens.danger}"/>`);
      markers.push(`<text x="${clamp(ax - 36, pad.l + 4, W - pad.r - 125).toFixed(1)}" y="${Math.max(pad.t + 14, ay - 9).toFixed(1)}" font-size="11" font-weight="600" fill="${tokens.danger}">反谐振峰 ${formatOhm(result.antiResonance.zMag)}</text>`);
    }
    const legend = result.params.enableC2 ? '实线: 并联总阻抗 |Z| · 虚线: C1 / C2 单体' : '实线: 单颗电容阻抗 |Z(f)|';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="去耦电容阻抗频率曲线">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>
      ${grid.join('')}${paths.join('')}${markers.join('')}
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${tokens.curve1}" stroke="${tokens.bg}" stroke-width="1.5"/></g>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.muted}">${legend}</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">频率 f (Hz, 对数坐标)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.freqHz), y1: yOf(pt.zMag), y2: null,
          text: `游标读数：f = ${formatFreq(pt.freqHz)} · |Z| = ${formatOhm(pt.zMag)} · 相位 = ${pt.phaseDeg >= 0 ? '+' : ''}${pt.phaseDeg.toFixed(1)}°`,
        }),
      },
    };
  }

  function buildMillerSvg(result, tokens) {
    const W = 720, H = 310, pad = { l: 58, r: 54, t: 26, b: 40 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const vgsMax = Math.max(result.params.vth * 1.6, result.vgsPeak * 1.25, 4.0);
    const vswMax = Math.max(result.params.vBus * 1.12, 20);
    const tMax = result.tTotalNs;
    const xOf = t => pad.l + (t / tMax) * pw;
    const yVgs = v => pad.t + (1 - clamp(v, 0, vgsMax) / vgsMax) * ph;
    const yVsw = v => pad.t + (1 - clamp(v, 0, vswMax) / vswMax) * ph;
    const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ns', 0, vgsMax, 'V', tokens, vswMax, 'V');
    const vswPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yVsw(p.vSw).toFixed(1)}`).join(' ');
    const vgsPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yVgs(p.vGs).toFixed(1)}`).join(' ');
    const vthY = yVgs(result.params.vth);
    const peakPt = result.points.reduce((b, p) => (p.vGs > b.vGs ? p : b), result.points[0]);
    const peakColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="半桥米勒寄生导通双轨波形">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
      <line x1="${pad.l}" y1="${vthY.toFixed(1)}" x2="${W - pad.r}" y2="${vthY.toFixed(1)}" stroke="${tokens.danger}" stroke-width="1.4" stroke-dasharray="5 4"/>
      <text x="${W - pad.r - 4}" y="${(vthY - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="${tokens.danger}">VGS(th) = ${result.params.vth.toFixed(1)} V 红线</text>
      <path d="${vswPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 3"/>
      <path d="${vgsPath}" fill="none" stroke="${peakColor}" stroke-width="2.4"/>
      <circle cx="${xOf(peakPt.tNs).toFixed(1)}" cy="${yVgs(peakPt.vGs).toFixed(1)}" r="4.5" fill="${peakColor}"/>
      <text x="${Math.min(W - pad.r - 110, xOf(peakPt.tNs) + 8).toFixed(1)}" y="${Math.max(pad.t + 14, yVgs(peakPt.vGs) - 8).toFixed(1)}" font-size="11" font-weight="600" fill="${peakColor}">VGS,peak = ${result.vgsPeak.toFixed(2)} V</text>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${peakColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${tokens.curve1}">左轴实线: 下管 VGS(t)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">右轴虚线: 桥臂节点 VSW(t)</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.tNs), y1: yVgs(pt.vGs), y2: yVsw(pt.vSw),
          text: `游标读数：t = ${pt.tNs.toFixed(1)} ns · 下管 VGS = ${pt.vGs.toFixed(3)} V · 桥臂 VSW = ${pt.vSw.toFixed(1)} V`,
        }),
      },
    };
  }

  function buildOpampSvg(result, tokens) {
    const W = 720, H = 310, pad = { l: 58, r: 54, t: 26, b: 42 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const fMinLog = 3, fMaxLog = 8.5;
    const dbMin = -40, dbMax = 100;
    const phMin = -225, phMax = 0;
    const xOf = f => pad.l + ((Math.log10(f) - fMinLog) / (fMaxLog - fMinLog)) * pw;
    const yDb = db => pad.t + (1 - (clamp(db, dbMin, dbMax) - dbMin) / (dbMax - dbMin)) * ph;
    const yPh = deg => pad.t + (1 - (clamp(deg, phMin, phMax) - phMin) / (phMax - phMin)) * ph;

    const grid = [];
    for (const fl of [{ l: 3, t: '1k' }, { l: 4, t: '10k' }, { l: 5, t: '100k' }, { l: 6, t: '1M' }, { l: 7, t: '10M' }, { l: 8, t: '100M' }]) {
      const x = pad.l + ((fl.l - fMinLog) / (fMaxLog - fMinLog)) * pw;
      grid.push(`<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${x.toFixed(1)}" y="${H - pad.b + 17}" text-anchor="middle" font-size="11" fill="${tokens.muted}">${fl.t}</text>`);
    }
    for (let i = 0; i <= 4; i++) {
      const db = dbMin + ((dbMax - dbMin) * i) / 4;
      const phVal = phMin + ((phMax - phMin) * i) / 4;
      const y = pad.t + (1 - i / 4) * ph;
      grid.push(`<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="${tokens.grid}" stroke-width="1"/>`);
      grid.push(`<text x="${pad.l - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.curve1}">${db.toFixed(0)}dB</text>`);
      grid.push(`<text x="${W - pad.r + 7}" y="${(y + 4).toFixed(1)}" text-anchor="start" font-size="11" fill="${tokens.curve2}">${phVal.toFixed(0)}°</text>`);
    }

    const magPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.freqHz).toFixed(1)},${yDb(p.magDb).toFixed(1)}`).join(' ');
    const phPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.freqHz).toFixed(1)},${yPh(p.phaseDeg).toFixed(1)}`).join(' ');
    const zeroDbY = yDb(0);
    const p180Y = yPh(-180);
    const fcx = clamp(xOf(result.fcHz), pad.l, W - pad.r);
    const pmColor = result.status === 'shoot-through' ? tokens.danger : result.status === 'warning' ? tokens.warn : tokens.curve1;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="运放环路增益幅相伯德图">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${grid.join('')}
      <line x1="${pad.l}" y1="${zeroDbY.toFixed(1)}" x2="${W - pad.r}" y2="${zeroDbY.toFixed(1)}" stroke="${tokens.curve3}" stroke-width="1.2" stroke-dasharray="4 4"/>
      <line x1="${pad.l}" y1="${p180Y.toFixed(1)}" x2="${W - pad.r}" y2="${p180Y.toFixed(1)}" stroke="${tokens.danger}" stroke-width="1.2" stroke-dasharray="5 4"/>
      <text x="${W - pad.r - 4}" y="${(p180Y - 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${tokens.danger}">-180° 自激红线</text>
      <path d="${phPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.9" stroke-dasharray="6 3"/>
      <path d="${magPath}" fill="none" stroke="${tokens.curve1}" stroke-width="2.4"/>
      <line x1="${fcx.toFixed(1)}" y1="${pad.t}" x2="${fcx.toFixed(1)}" y2="${H - pad.b}" stroke="${pmColor}" stroke-width="1.1" stroke-dasharray="3 3"/>
      <circle cx="${fcx.toFixed(1)}" cy="${zeroDbY.toFixed(1)}" r="4.2" fill="${pmColor}"/>
      <text x="${clamp(fcx + 6, pad.l + 4, W - pad.r - 130).toFixed(1)}" y="${Math.max(pad.t + 14, zeroDbY - 8).toFixed(1)}" font-size="11" font-weight="600" fill="${pmColor}">fc=${formatFreq(result.fcHz)} · PM=${result.phaseMarginDeg.toFixed(1)}°</text>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${tokens.curve1}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${tokens.curve1}">左轴实线: 环路增益 |T(jf)| (dB)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">右轴虚线: 环路相位 ∠T(jf) (°)</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">频率 f (Hz, 对数坐标)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.freqHz), y1: yDb(pt.magDb), y2: yPh(pt.phaseDeg),
          text: `游标读数：f = ${formatFreq(pt.freqHz)} · 环路增益 = ${pt.magDb.toFixed(1)} dB · 相位 = ${pt.phaseDeg.toFixed(1)}° (裕度 ${(180 + pt.phaseDeg).toFixed(1)}°)`,
        }),
      },
    };
  }

  function buildI2cBuckSvg(result, tokens) {
    const W = 720, H = 310, pad = { l: 58, r: 28, t: 26, b: 40 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

    if (result.mode === 'i2c') {
      const vMax = Math.max(result.params.vdd * 1.12, 2.0);
      const tMax = result.tTotalNs;
      const xOf = t => pad.l + (t / tMax) * pw;
      const yOf = v => pad.t + (1 - clamp(v, 0, vMax) / vMax) * ph;
      const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ns', 0, vMax, 'V', tokens);
      const path = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vSda).toFixed(1)}`).join(' ');
      const y30 = yOf(result.params.vdd * 0.3);
      const y70 = yOf(result.params.vdd * 0.7);
      const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="I2C开漏上升沿曲线">
        <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
        <line x1="${pad.l}" y1="${y30.toFixed(1)}" x2="${W - pad.r}" y2="${y30.toFixed(1)}" stroke="${tokens.curve3}" stroke-width="1" stroke-dasharray="4 4"/>
        <line x1="${pad.l}" y1="${y70.toFixed(1)}" x2="${W - pad.r}" y2="${y70.toFixed(1)}" stroke="${tokens.curve2}" stroke-width="1.3" stroke-dasharray="5 4"/>
        <text x="${W - pad.r - 4}" y="${(y70 - 5).toFixed(1)}" text-anchor="end" font-size="11" fill="${tokens.curve2}">0.7 VDD (${(result.params.vdd * 0.7).toFixed(2)}V) · tr=${result.trNs.toFixed(0)}ns (上限 ${result.params.trLimitNs}ns)</text>
        <path d="${path}" fill="none" stroke="${curveColor}" stroke-width="2.5"/>
        <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/></g>
        <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: SDA/SCL 开漏释放上升沿 V(t)</text>
        <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
      </svg>`;
      return {
        svg,
        geometry: {
          W, H, pad, pw,
          cursorAt: pt => ({
            x: xOf(pt.tNs), y1: yOf(pt.vSda), y2: null,
            text: `游标读数：t = ${pt.tNs.toFixed(0)} ns · V_SDA = ${pt.vSda.toFixed(3)} V (${((pt.vSda / result.params.vdd) * 100).toFixed(1)}% VDD)`,
          }),
        },
      };
    }

    // mode === 'buck'
    const vMax = Math.max(result.vRawPeak * 1.1, result.params.vin * 1.5, 10);
    const tMax = result.tTotalNs;
    const xOf = t => pad.l + (t / tMax) * pw;
    const yOf = v => pad.t + (1 - clamp(v, 0, vMax) / vMax) * ph;
    const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ns', 0, vMax, 'V', tokens);
    const rawPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vRaw).toFixed(1)}`).join(' ');
    const swPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vSw).toFixed(1)}`).join(' ');
    const yVin = yOf(result.params.vin);
    const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Buck开关节点SW高频振铃与Snubber阻尼波形">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
      <line x1="${pad.l}" y1="${yVin.toFixed(1)}" x2="${W - pad.r}" y2="${yVin.toFixed(1)}" stroke="${tokens.curve3}" stroke-width="1.1" stroke-dasharray="4 4"/>
      ${result.params.enableSnub ? `<path d="${rawPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.75"/>` : ''}
      <path d="${swPath}" fill="none" stroke="${curveColor}" stroke-width="2.4"/>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: 当前 SW 节点波形 (峰值 ${result.vPeak.toFixed(1)}V)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">${result.params.enableSnub ? `虚线: 无吸收原始振铃 (${result.vRawPeak.toFixed(1)}V)` : `振铃频率 ${result.fRingMhz.toFixed(1)} MHz`}</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.tNs), y1: yOf(pt.vSw), y2: null,
          text: `游标读数：t = ${pt.tNs.toFixed(2)} ns · 当前 V_SW = ${pt.vSw.toFixed(2)} V · 未吸收参考 = ${pt.vRaw.toFixed(2)} V`,
        }),
      },
    };
  }

  function buildBatteryFlybackSvg(result, tokens) {
    const W = 720, H = 310, pad = { l: 58, r: 28, t: 26, b: 40 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

    if (result.mode === 'battery') {
      const tMax = result.maxDays;
      const xOf = d => pad.l + (d / tMax) * pw;
      const yOf = soc => pad.t + (1 - clamp(soc, 0, 100) / 100) * ph;
      const gridHtml = buildLinearGrid(W, H, pad, tMax, 'd', 0, 100, '%', tokens);
      const cleanPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.day).toFixed(1)},${yOf(p.socClean).toFixed(1)}`).join(' ');
      const actPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.day).toFixed(1)},${yOf(p.socActual).toFixed(1)}`).join(' ');
      const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="电池电量SoC衰减与暗漏对比曲线">
        <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
        <path d="${cleanPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 4"/>
        <path d="${actPath}" fill="none" stroke="${curveColor}" stroke-width="2.5"/>
        <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
        <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: 当前含暗漏续航 (${formatDurationDays(result.lifeDays)})</text>
        <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">虚线: 清零暗漏理想续航 (${formatDurationDays(result.cleanLifeDays)})</text>
        <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">运行时间 (天)</text>
      </svg>`;
      return {
        svg,
        geometry: {
          W, H, pad, pw,
          cursorAt: pt => ({
            x: xOf(pt.day), y1: yOf(pt.socActual), y2: yOf(pt.socClean),
            text: `游标读数：第 ${pt.day.toFixed(1)} 天 · 当前剩余电量 = ${pt.socActual.toFixed(1)}% · 零暗漏参考 = ${pt.socClean.toFixed(1)}%`,
          }),
        },
      };
    }

    // mode === 'flyback'
    const iMax = Math.max(result.i0Ma * 1.12, 20);
    const tMax = result.tTotalMs;
    const xOf = t => pad.l + (t / tMax) * pw;
    const yOf = mA => pad.t + (1 - clamp(mA, 0, iMax) / iMax) * ph;
    const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ms', 0, iMax, 'mA', tokens);
    const diodePath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tMs).toFixed(1)},${yOf(p.iDiodeMa).toFixed(1)}`).join(' ');
    const clampPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tMs).toFixed(1)},${yOf(p.iClampMa).toFixed(1)}`).join(' ');
    const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="感性线圈关断退磁电流衰减对比">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
      <path d="${diodePath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 4"/>
      <path d="${clampPath}" fill="none" stroke="${curveColor}" stroke-width="2.5"/>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: 当前钳位退磁 (${result.tDemagMs.toFixed(2)} ms 归零, VDS=${result.vdsPeak.toFixed(1)}V)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">虚线: 单硅管 0.7V 续流 (${result.tDiodeMs.toFixed(2)} ms)</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">关断后时间 t (ms)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.tMs), y1: yOf(pt.iClampMa), y2: yOf(pt.iDiodeMa),
          text: `游标读数：t = ${pt.tMs.toFixed(2)} ms · 当前线圈电流 = ${pt.iClampMa.toFixed(1)} mA · 单硅管续流参考 = ${pt.iDiodeMa.toFixed(1)} mA`,
        }),
      },
    };
  }

  function buildSiThermalSvg(result, tokens) {
    const W = 720, H = 310, pad = { l: 58, r: 28, t: 26, b: 40 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

    if (result.mode === 'si') {
      const vMax = Math.max(result.vFarPeak * 1.15, result.params.vdd * 1.4, 2.0);
      const tMax = result.tTotalNs;
      const xOf = t => pad.l + (t / tMax) * pw;
      const yOf = v => pad.t + (1 - clamp(v, 0, vMax) / vMax) * ph;
      const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ns', 0, vMax, 'V', tokens);
      const nearPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vNear).toFixed(1)}`).join(' ');
      const farPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vFar).toFixed(1)}`).join(' ');
      const yVdd = yOf(result.params.vdd);
      const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="传输线源端与接收端多次反射波形">
        <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
        <line x1="${pad.l}" y1="${yVdd.toFixed(1)}" x2="${W - pad.r}" y2="${yVdd.toFixed(1)}" stroke="${tokens.curve3}" stroke-width="1.1" stroke-dasharray="4 4"/>
        <path d="${nearPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 3"/>
        <path d="${farPath}" fill="none" stroke="${curveColor}" stroke-width="2.5"/>
        <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
        <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: 远端接收脚 V_far(t) (峰值 ${result.vFarPeak.toFixed(2)}V)</text>
        <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">虚线: 近端走线入口 V_near(t) (半幅台阶)</text>
        <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
      </svg>`;
      return {
        svg,
        geometry: {
          W, H, pad, pw,
          cursorAt: pt => ({
            x: xOf(pt.tNs), y1: yOf(pt.vFar), y2: yOf(pt.vNear),
            text: `游标读数：t = ${pt.tNs.toFixed(2)} ns · 远端接收 V_far = ${pt.vFar.toFixed(3)} V · 近端入口 V_near = ${pt.vNear.toFixed(3)} V`,
          }),
        },
      };
    }

    // mode === 'thermal'
    const pMaxPlot = Math.max(result.points[0].pLimit * 1.15, result.params.powerW * 1.25, 2.0);
    const tMax = result.tMax;
    const xOf = ta => pad.l + (clamp(ta, 0, tMax) / tMax) * pw;
    const yOf = p => pad.t + (1 - clamp(p, 0, pMaxPlot) / pMaxPlot) * ph;
    const gridHtml = buildLinearGrid(W, H, pad, tMax, '°C', 0, pMaxPlot, 'W', tokens);
    const limPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.ta).toFixed(1)},${yOf(p.pLimit).toFixed(1)}`).join(' ');
    const derPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.ta).toFixed(1)},${yOf(p.pDerated).toFixed(1)}`).join(' ');
    const opX = xOf(result.params.taDeg);
    const opY = yOf(result.params.powerW);
    const ptColor = result.status === 'shoot-through' ? tokens.danger : result.status === 'warning' ? tokens.warn : tokens.ok;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="芯片热阻功率降额曲线与工作点">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
      <path d="${derPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 4"/>
      <path d="${limPath}" fill="none" stroke="${tokens.curve1}" stroke-width="2.4"/>
      <circle cx="${opX.toFixed(1)}" cy="${opY.toFixed(1)}" r="5.5" fill="${ptColor}" stroke="${tokens.bg}" stroke-width="1.5"/>
      <text x="${clamp(opX + 8, pad.l + 4, W - pad.r - 150).toFixed(1)}" y="${Math.max(pad.t + 14, opY - 8).toFixed(1)}" font-size="11" font-weight="600" fill="${ptColor}">工况点 Tj = ${result.tjDeg.toFixed(1)}°C</text>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${tokens.curve1}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${tokens.curve1}">实线: 极限结温 ${result.params.tjMax}°C 允许功耗上限</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">虚线: 预留 20°C 工程降额包络</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">环境温度 Ta (°C)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.ta), y1: yOf(pt.pLimit), y2: yOf(pt.pDerated),
          text: `游标读数：Ta = ${pt.ta.toFixed(0)}°C · 极限允许功耗 = ${pt.pLimit.toFixed(2)} W · 20°C 降额推荐上限 = ${pt.pDerated.toFixed(2)} W`,
        }),
      },
    };
  }

  function buildBringupSvg(result, tokens) {
    const W = 720, H = 310;
    if (result.mode === 'psu') {
      const pad = { l: 58, r: 54, t: 26, b: 40 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const vMax = Math.max(result.params.vSet * 1.15, 5);
      const iMax = Math.max(result.params.iLimMa * 1.2, 50);
      const tMax = result.params.tWindowMs;
      const xOf = t => pad.l + (t / tMax) * pw;
      const yV = v => pad.t + (1 - clamp(v, 0, vMax) / vMax) * ph;
      const yI = mA => pad.t + (1 - clamp(mA, 0, iMax) / iMax) * ph;
      const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ms', 0, vMax, 'V', tokens, iMax, 'mA');
      const vPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tMs).toFixed(1)},${yV(p.vRail).toFixed(1)}`).join(' ');
      const iPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tMs).toFixed(1)},${yI(p.iPsuMa).toFixed(1)}`).join(' ');
      const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="初板限流上电母线电压与台源电流轨迹">
        <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
        <path d="${iPath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 3"/>
        <path d="${vPath}" fill="none" stroke="${curveColor}" stroke-width="2.5"/>
        <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
        <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">左轴实线: 板载母线爬升 V_rail(t)</text>
        <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">右轴虚线: 台源输出电流 I_psu(t)</text>
        <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">上电时间 t (ms)</text>
      </svg>`;
      return {
        svg,
        geometry: {
          W, H, pad, pw,
          cursorAt: pt => ({
            x: xOf(pt.tMs), y1: yV(pt.vRail), y2: yI(pt.iPsuMa),
            text: `游标读数：t = ${pt.tMs.toFixed(1)} ms · 母线电压 = ${pt.vRail.toFixed(2)} V · 台源输出电流 = ${pt.iPsuMa.toFixed(1)} mA`,
          }),
        },
      };
    }

    // mode === 'probe'
    const pad = { l: 58, r: 28, t: 26, b: 40 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const vMax = Math.max(result.vPeak * 1.12, result.params.vStep * 1.4, 2.0);
    const tMax = result.tTotalNs;
    const xOf = t => pad.l + (t / tMax) * pw;
    const yOf = v => pad.t + (1 - clamp(v, 0, vMax) / vMax) * ph;
    const gridHtml = buildLinearGrid(W, H, pad, tMax, 'ns', 0, vMax, 'V', tokens);
    const truePath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vTrue).toFixed(1)}`).join(' ');
    const measPath = result.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.tNs).toFixed(1)},${yOf(p.vMeas).toFixed(1)}`).join(' ');
    const curveColor = result.status === 'shoot-through' ? tokens.danger : tokens.curve1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="示波器探头地线环路电感伪振铃波形">
      <rect width="${W}" height="${H}" fill="${tokens.bg}"/>${gridHtml}
      <path d="${truePath}" fill="none" stroke="${tokens.curve2}" stroke-width="1.8" stroke-dasharray="6 4"/>
      <path d="${measPath}" fill="none" stroke="${curveColor}" stroke-width="2.4"/>
      <g data-cursor style="display:none;pointer-events:none"><line data-cursor-line x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" stroke="${tokens.muted}" stroke-width="1" stroke-dasharray="3 3"/><circle data-cursor-dot cx="0" cy="0" r="4.2" fill="${curveColor}" stroke="${tokens.bg}" stroke-width="1.5"/><circle data-cursor-dot2 cx="0" cy="0" r="3.6" fill="${tokens.curve2}" stroke="${tokens.bg}" stroke-width="1.2"/></g>
      <text x="${pad.l}" y="15" font-size="11" fill="${curveColor}">实线: 示波器探头显示波形 (伪过冲 +${result.phantomMv.toFixed(0)} mV @ ${result.fProbeMhz.toFixed(1)}MHz)</text>
      <text x="${W - pad.r}" y="15" text-anchor="end" font-size="11" fill="${tokens.curve2}">虚线: 板端真实阶跃波形</text>
      <text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${tokens.muted}">时间 t (ns)</text>
    </svg>`;
    return {
      svg,
      geometry: {
        W, H, pad, pw,
        cursorAt: pt => ({
          x: xOf(pt.tNs), y1: yOf(pt.vMeas), y2: yOf(pt.vTrue),
          text: `游标读数：t = ${pt.tNs.toFixed(1)} ns · 探头实测显示 = ${pt.vMeas.toFixed(3)} V · 板端真实电压 = ${pt.vTrue.toFixed(3)} V`,
        }),
      },
    };
  }

  /* ===================== DECLARATIVE LAB REGISTRY ===================== */

  const LAB_DEFS = {
    'cap-srf': {
      title: '交互实验台 · 去耦电容自谐振与并联反谐振',
      subtitle: '可拖动滑块或直接在右侧输入框键入器件手册的容值（1000 nF = 1 µF）、封装 ESL 与 ESR，观察自谐振频点与并联反谐振阻抗峰的定量偏移。',
      defaults: { c1Nf: 100, esl1Nh: 1.0, esr1Mohm: 20, enableC2: false, c2Nf: 10, esl2Nh: 0.5, esr2Mohm: 15 },
      fields: {
        c1Nf: { label: '主电容 C1', unit: 'nF', sliderMin: 10, sliderMax: 10000, sliderStep: 10, extMin: 0.1, extMax: 100000 },
        esl1Nh: { label: '等效串联电感 ESL1', unit: 'nH', sliderMin: 0.2, sliderMax: 5.0, sliderStep: 0.1, extMin: 0.1, extMax: 20.0 },
        esr1Mohm: { label: '等效串联电阻 ESR1', unit: 'mΩ', sliderMin: 2, sliderMax: 250, sliderStep: 1, extMin: 1, extMax: 2000 },
        c2Nf: { label: '并联高频电容 C2', unit: 'nF', sliderMin: 1, sliderMax: 1000, sliderStep: 1, extMin: 0.1, extMax: 100000, dimUnless: 'enableC2' },
        esl2Nh: { label: '高频电容 ESL2', unit: 'nH', sliderMin: 0.2, sliderMax: 3.0, sliderStep: 0.1, extMin: 0.1, extMax: 20.0, dimUnless: 'enableC2' },
        esr2Mohm: { label: '高频电容 ESR2', unit: 'mΩ', sliderMin: 2, sliderMax: 250, sliderStep: 1, extMin: 1, extMax: 2000, dimUnless: 'enableC2' },
      },
      toggle: { key: 'enableC2', label: '并联第二颗高频电容 C2（复现或阻尼反谐振峰）' },
      presets: [
        { id: '0402-100nf', label: '0402 100nF 紧贴过孔', state: { c1Nf: 100, esl1Nh: 0.4, esr1Mohm: 15, enableC2: false } },
        { id: '0805-long', label: '0805 100nF 引线偏长', state: { c1Nf: 100, esl1Nh: 1.6, esr1Mohm: 20, enableC2: false } },
        { id: 'anti-res', label: '10µF + 100nF 反谐振峰', state: { c1Nf: 10000, esl1Nh: 1.2, esr1Mohm: 8, enableC2: true, c2Nf: 100, esl2Nh: 0.4, esr2Mohm: 15 } },
        { id: 'damped', label: '10µF 阻尼电解 + 100nF', state: { c1Nf: 10000, esl1Nh: 2.0, esr1Mohm: 180, enableC2: true, c2Nf: 100, esl2Nh: 0.4, esr2Mohm: 15 } },
      ],
      simulate: st => window.HwLabSim.simulateCapSrf(st),
      csv: res => window.HwLabSim.formatCapSrfCsv(res),
      buildSvg: buildCapSrfSvg,
      metrics: res => [
        { label: `C1 (${formatCapNf(res.params.c1Nf)}) 自谐振点`, value: formatFreq(res.srf1Hz) },
        { label: '谷底最小阻抗 (ESR1)', value: formatOhm(res.zAtSrf1Ohm) },
        { label: 'C2 自谐振频率', value: res.srf2Hz ? formatFreq(res.srf2Hz) : '未启用' },
        {
          label: '并联反谐振尖峰',
          value: res.antiResonance ? `${formatOhm(res.antiResonance.zMag)} @ ${formatFreq(res.antiResonance.freqHz)}` : '无',
          cls: res.antiResonance ? 'is-warn' : '',
        },
      ],
    },

    'miller-dvdt': {
      title: '交互实验台 · 半桥 MOS 管米勒 dv/dt 寄生导通',
      subtitle: '输入规格书中的 Cgd（Crss）、Cgs（Ciss − Crss）、VGS(th) 与母线电压、开关上升沿 tr，定量校核关断态下管栅极感应毛刺峰值与安全裕量。',
      defaults: { vBus: 48, trNs: 15, rgOhm: 15, cgdPf: 120, cgsPf: 1200, vth: 2.0, millerClamp: false },
      fields: {
        vBus: { label: '母线电压 Vbus', unit: 'V', sliderMin: 12, sliderMax: 100, sliderStep: 1, extMin: 3, extMax: 800 },
        trNs: { label: '上管上升时间 tr', unit: 'ns', sliderMin: 2, sliderMax: 80, sliderStep: 0.5, extMin: 1, extMax: 500 },
        rgOhm: { label: '关断栅阻 Rg', unit: 'Ω', sliderMin: 0.5, sliderMax: 47, sliderStep: 0.5, extMin: 0.2, extMax: 200 },
        cgdPf: { label: '米勒电容 Cgd', unit: 'pF', sliderMin: 10, sliderMax: 600, sliderStep: 5, extMin: 1, extMax: 10000 },
        cgsPf: { label: '栅源电容 Cgs', unit: 'pF', sliderMin: 100, sliderMax: 6000, sliderStep: 50, extMin: 10, extMax: 50000 },
        vth: { label: '开启阈值 VGS(th)', unit: 'V', sliderMin: 0.8, sliderMax: 5.0, sliderStep: 0.1, extMin: 0.4, extMax: 10.0 },
      },
      toggle: { key: 'millerClamp', label: '启用有源米勒钳位（等效 1.2 Ω 低阻旁路）' },
      presets: [
        { id: '48v-risk', label: '48V 半桥直通风险', state: { vBus: 48, trNs: 15, rgOhm: 15, cgdPf: 120, cgsPf: 1200, vth: 2.0, millerClamp: false } },
        { id: '12v-buck', label: '12V 同步 Buck 低阈值管', state: { vBus: 12, trNs: 6, rgOhm: 10, cgdPf: 95, cgsPf: 850, vth: 1.2, millerClamp: false } },
        { id: 'fast-off', label: '独立快关断 (Rg,off=2.2Ω)', state: { vBus: 48, trNs: 15, rgOhm: 2.2, cgdPf: 120, cgsPf: 1200, vth: 2.0, millerClamp: false } },
        { id: 'active-clamp', label: '48V + 有源米勒钳位', state: { vBus: 48, trNs: 10, rgOhm: 15, cgdPf: 120, cgsPf: 1200, vth: 2.0, millerClamp: true } },
      ],
      simulate: st => window.HwLabSim.simulateMillerDvdt(st),
      csv: res => window.HwLabSim.formatMillerCsv(res),
      buildSvg: buildMillerSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        const tag = res.status === 'shoot-through' ? `越界直通 (${res.marginV.toFixed(2)}V)` : res.status === 'warning' ? `临界 (+${res.marginV.toFixed(2)}V)` : `安全 (+${res.marginV.toFixed(2)}V)`;
        return [
          { label: '桥臂 dv/dt 斜率', value: `${res.dvdtVPerNs.toFixed(2)} V/ns` },
          { label: '等效关断阻抗 Rg,eff', value: `${res.rgEff.toFixed(2)} Ω` },
          { label: '栅极毛刺峰值 VGS,peak', value: `${res.vgsPeak.toFixed(2)} V`, cls },
          { label: '误导通判定', value: tag, cls },
        ];
      },
    },

    'opamp-stability': {
      title: '交互实验台 · 运放 GBW 与容性负载 Riso 补偿',
      subtitle: '输入运放增益带宽积 GBW、开环输出内阻 Ro、负载电容 CL 与环外隔离电阻 Riso，实时观察环路增益伯德图、容性极点滞后与零点相位裕度恢复。',
      defaults: { gbwMhz: 10, roOhm: 75, clNf: 10, risoOhm: 0, noiseGain: 1 },
      fields: {
        gbwMhz: { label: '增益带宽积 GBW', unit: 'MHz', sliderMin: 0.5, sliderMax: 100, sliderStep: 0.5, extMin: 0.1, extMax: 500 },
        roOhm: { label: '开环输出内阻 Ro', unit: 'Ω', sliderMin: 10, sliderMax: 300, sliderStep: 5, extMin: 5, extMax: 1000 },
        clNf: { label: '负载电容 CL', unit: 'nF', sliderMin: 0.1, sliderMax: 100, sliderStep: 0.5, extMin: 0.01, extMax: 10000 },
        risoOhm: { label: '环外隔离电阻 Riso', unit: 'Ω', sliderMin: 0, sliderMax: 200, sliderStep: 1, extMin: 0, extMax: 1000 },
        noiseGain: { label: '闭环噪声增益 Gn', unit: 'V/V', sliderMin: 1, sliderMax: 20, sliderStep: 0.5, extMin: 1, extMax: 100 },
      },
      presets: [
        { id: 'vmid-osc', label: 'NE5532 虚地直挂 10nF (自激)', state: { gbwMhz: 10, roOhm: 75, clNf: 10, risoOhm: 0, noiseGain: 1 } },
        { id: 'vmid-riso', label: 'NE5532 + Riso=22Ω (恢复稳定)', state: { gbwMhz: 10, roOhm: 75, clNf: 10, risoOhm: 22, noiseGain: 1 } },
        { id: 'sar-drv', label: '精密运放驱 2.2nF ADC 电荷桶', state: { gbwMhz: 4, roOhm: 90, clNf: 2.2, risoOhm: 39, noiseGain: 1 } },
        { id: 'piezo-gn5', label: '5倍增益驱 47nF 压电负载', state: { gbwMhz: 15, roOhm: 45, clNf: 47, risoOhm: 15, noiseGain: 5 } },
      ],
      simulate: st => window.HwLabSim.simulateOpampStability(st),
      csv: res => window.HwLabSim.formatOpampCsv(res),
      buildSvg: buildOpampSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        const verd = res.phaseMarginDeg < 25 ? '剧烈振铃/自激' : res.phaseMarginDeg < 45 ? '欠阻尼过冲' : '环路稳定';
        return [
          { label: '0 dB 交越频率 fc', value: formatFreq(res.fcHz) },
          { label: '容性极点 / Riso 零点', value: `${formatFreq(res.fpLoadHz)} / ${res.fzHz ? formatFreq(res.fzHz) : '无'}` },
          { label: '相位裕度 PM', value: `${res.phaseMarginDeg.toFixed(1)}° (${verd})`, cls },
          { label: '阶跃过冲估算', value: `${res.overshootPct.toFixed(0)}%`, cls },
        ];
      },
    },

    'i2c-buck': {
      title: '交互实验台 · I²C 上拉边沿 × Buck Snubber 双模验算',
      subtitle: '可切换「I²C 开漏上拉双边界窗口」与「同步 Buck 开关节点高频振铃 RC Snubber 阻尼」两种板级高频验算场景。',
      modes: [
        { id: 'i2c', label: 'I²C 上拉边沿与灌电流窗口' },
        { id: 'buck', label: 'Buck SW 振铃与 RC Snubber' },
      ],
      defaults: {
        mode: 'i2c',
        vdd: 3.3, rpKohm: 4.7, cbusPf: 250, iolMaxMa: 3.0, trLimitNs: 300,
        vin: 24, lParNh: 6.0, cParPf: 130, fswKhz: 500, enableSnub: false, rSnubOhm: 6.8, cSnubPf: 470,
      },
      fields: {
        vdd: { mode: 'i2c', label: '总线电压 VDD', unit: 'V', sliderMin: 1.8, sliderMax: 5.0, sliderStep: 0.1, extMin: 1.2, extMax: 5.5 },
        rpKohm: { mode: 'i2c', label: '上拉电阻 Rp', unit: 'kΩ', sliderMin: 0.4, sliderMax: 15, sliderStep: 0.1, extMin: 0.2, extMax: 47 },
        cbusPf: { mode: 'i2c', label: '总线总电容 Cbus', unit: 'pF', sliderMin: 20, sliderMax: 600, sliderStep: 10, extMin: 10, extMax: 2000 },
        iolMaxMa: { mode: 'i2c', label: '从机允许灌电流 IOL', unit: 'mA', sliderMin: 1, sliderMax: 15, sliderStep: 0.5, extMin: 0.5, extMax: 30 },
        trLimitNs: { mode: 'i2c', label: '规范上升时间上限 tr,max', unit: 'ns', sliderMin: 100, sliderMax: 1000, sliderStep: 20, extMin: 30, extMax: 2000 },
        vin: { mode: 'buck', label: '输入母线电压 Vin', unit: 'V', sliderMin: 5, sliderMax: 60, sliderStep: 1, extMin: 3, extMax: 100 },
        lParNh: { mode: 'buck', label: '热回路寄生电感 Lpar', unit: 'nH', sliderMin: 1, sliderMax: 25, sliderStep: 0.5, extMin: 0.5, extMax: 50 },
        cParPf: { mode: 'buck', label: 'SW 等效寄生电容 Cpar', unit: 'pF', sliderMin: 30, sliderMax: 800, sliderStep: 10, extMin: 10, extMax: 5000 },
        fswKhz: { mode: 'buck', label: '开关频率 fsw', unit: 'kHz', sliderMin: 100, sliderMax: 2000, sliderStep: 50, extMin: 50, extMax: 3000 },
        rSnubOhm: { mode: 'buck', label: '吸收电阻 Rsnub', unit: 'Ω', sliderMin: 1, sliderMax: 33, sliderStep: 0.2, extMin: 0.5, extMax: 200, dimUnless: 'enableSnub' },
        cSnubPf: { mode: 'buck', label: '吸收电容 Csnub', unit: 'pF', sliderMin: 100, sliderMax: 3300, sliderStep: 50, extMin: 20, extMax: 20000, dimUnless: 'enableSnub' },
      },
      toggle: { mode: 'buck', key: 'enableSnub', label: '启用串联 RC Snubber 阻尼吸收网络' },
      presets: [
        { id: 'i2c-fail-4k7', label: 'I²C: 250pF 套 4.7kΩ (超时)', state: { mode: 'i2c', vdd: 3.3, rpKohm: 4.7, cbusPf: 250, iolMaxMa: 3.0, trLimitNs: 300 } },
        { id: 'i2c-pass-1k2', label: 'I²C: 250pF 选 1.2kΩ (合规)', state: { mode: 'i2c', vdd: 3.3, rpKohm: 1.2, cbusPf: 250, iolMaxMa: 3.0, trLimitNs: 300 } },
        { id: 'buck-ring', label: 'Buck: 24V 未加吸收 (180MHz 振铃)', state: { mode: 'buck', vin: 24, lParNh: 6.0, cParPf: 130, fswKhz: 500, enableSnub: false, rSnubOhm: 6.8, cSnubPf: 470 } },
        { id: 'buck-snub', label: 'Buck: 匹配 6.8Ω+470pF 压平尖峰', state: { mode: 'buck', vin: 24, lParNh: 6.0, cParPf: 130, fswKhz: 500, enableSnub: true, rSnubOhm: 6.8, cSnubPf: 470 } },
      ],
      simulate: st => window.HwLabSim.simulateI2cBuck(st),
      csv: res => window.HwLabSim.formatI2cBuckCsv(res),
      buildSvg: buildI2cBuckSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        if (res.mode === 'i2c') {
          const winText = res.hasValidWindow ? `${res.rpMinKohm.toFixed(2)} – ${res.rpMaxKohm.toFixed(2)} kΩ` : '上下限无交集(需缓冲器)';
          return [
            { label: '30%→70% 上升时间 tr', value: `${res.trNs.toFixed(0)} ns (限 ${res.params.trLimitNs} ns)`, cls: res.trNs > res.params.trLimitNs ? 'is-danger' : 'is-safe' },
            { label: '低电平拉低灌电流 Isink', value: `${res.iSinkMa.toFixed(2)} mA (限 ${res.params.iolMaxMa} mA)`, cls: res.iSinkMa > res.params.iolMaxMa ? 'is-danger' : 'is-safe' },
            { label: '合法上拉阻值窗口', value: winText, cls: res.hasValidWindow ? '' : 'is-danger' },
            { label: '总线时序判定', value: res.status === 'shoot-through' ? '越界违规' : '满足规范', cls },
          ];
        }
        return [
          { label: '寄生谐振频率 / 特征阻抗', value: `${res.fRingMhz.toFixed(1)} MHz / ${res.z0Ohm.toFixed(1)} Ω` },
          { label: 'SW 尖峰电压 Vpeak', value: `${res.vPeak.toFixed(2)} V (+${res.overshootPct.toFixed(0)}%)`, cls },
          { label: 'Snubber 电阻连续热耗', value: res.params.enableSnub ? `${(res.pSnubW * 1e3).toFixed(0)} mW` : '未启用' },
          { label: '过冲耐压风险', value: res.status === 'shoot-through' ? '高压击穿/EMI风险' : res.status === 'warning' ? '轻度振铃' : '阻尼优良', cls },
        ];
      },
    },

    'battery-flyback': {
      title: '交互实验台 · 续航拆解面板 × 感性关断反电动势',
      subtitle: '可切换「周期唤醒电池系统的微安暗漏续航账本」与「感性线圈关断钳位压降与退磁释放时间折算」两种验算面板。',
      modes: [
        { id: 'battery', label: '周期唤醒电池续航与暗漏拆解' },
        { id: 'flyback', label: '感性线圈关断反峰与释放时间' },
      ],
      defaults: {
        mode: 'battery',
        capMah: 600, deratePct: 85, iSleepUa: 5, iLeakUa: 85, iActiveMa: 45, tActiveMs: 120, tCycleSec: 60,
        vSupply: 24, lCoilMh: 40, rCoilOhm: 120, vClamp: 0.7, vdsLimit: 60,
      },
      fields: {
        capMah: { mode: 'battery', label: '电池标称容量', unit: 'mAh', sliderMin: 100, sliderMax: 5000, sliderStep: 50, extMin: 20, extMax: 50000 },
        iSleepUa: { mode: 'battery', label: '芯片休眠底电流 Isleep', unit: 'µA', sliderMin: 1, sliderMax: 200, sliderStep: 1, extMin: 0.2, extMax: 5000 },
        iLeakUa: { mode: 'battery', label: '板级额外暗漏 Ileak', unit: 'µA', sliderMin: 0, sliderMax: 500, sliderStep: 5, extMin: 0, extMax: 10000 },
        iActiveMa: { mode: 'battery', label: '唤醒工作电流 Iactive', unit: 'mA', sliderMin: 5, sliderMax: 300, sliderStep: 5, extMin: 0.5, extMax: 2000 },
        tActiveMs: { mode: 'battery', label: '单次唤醒时长 t_act', unit: 'ms', sliderMin: 5, sliderMax: 1000, sliderStep: 5, extMin: 0.5, extMax: 60000 },
        tCycleSec: { mode: 'battery', label: '唤醒周期 Tcycle', unit: 's', sliderMin: 5, sliderMax: 600, sliderStep: 5, extMin: 0.5, extMax: 86400 },
        vSupply: { mode: 'flyback', label: '线圈供电电压 Vcc', unit: 'V', sliderMin: 5, sliderMax: 48, sliderStep: 1, extMin: 3.3, extMax: 100 },
        lCoilMh: { mode: 'flyback', label: '线圈电感量 L', unit: 'mH', sliderMin: 2, sliderMax: 200, sliderStep: 2, extMin: 0.5, extMax: 2000 },
        rCoilOhm: { mode: 'flyback', label: '线圈内阻 Rcoil', unit: 'Ω', sliderMin: 10, sliderMax: 500, sliderStep: 5, extMin: 1, extMax: 2000 },
        vClamp: { mode: 'flyback', label: '续流钳位压降 Vclamp', unit: 'V', sliderMin: 0.5, sliderMax: 48, sliderStep: 0.5, extMin: 0.3, extMax: 150 },
        vdsLimit: { mode: 'flyback', label: '开关管额定耐压 BVDSS', unit: 'V', sliderMin: 20, sliderMax: 150, sliderStep: 5, extMin: 15, extMax: 300 },
      },
      presets: [
        { id: 'bat-leak', label: '续航: 含 85µA 分压/IO 暗漏', state: { mode: 'battery', capMah: 600, deratePct: 85, iSleepUa: 5, iLeakUa: 85, iActiveMa: 45, tActiveMs: 120, tCycleSec: 60 } },
        { id: 'bat-clean', label: '续航: 截断暗漏后理想低功耗', state: { mode: 'battery', capMah: 600, deratePct: 85, iSleepUa: 5, iLeakUa: 0, iActiveMa: 45, tActiveMs: 120, tCycleSec: 60 } },
        { id: 'fly-diode', label: '抱闸: 单硅管 0.7V 慢释放 (粘连风险)', state: { mode: 'flyback', vSupply: 24, lCoilMh: 40, rCoilOhm: 120, vClamp: 0.7, vdsLimit: 60 } },
        { id: 'fly-zener', label: '抱闸: 串 18V 稳压管快速退磁', state: { mode: 'flyback', vSupply: 24, lCoilMh: 40, rCoilOhm: 120, vClamp: 18.7, vdsLimit: 60 } },
      ],
      simulate: st => window.HwLabSim.simulateBatteryFlyback(st),
      csv: res => window.HwLabSim.formatBatteryFlybackCsv(res),
      buildSvg: buildBatteryFlybackSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        if (res.mode === 'battery') {
          return [
            { label: '等效平均总电流 Iavg', value: `${res.totalUa.toFixed(1)} µA` },
            { label: '暗漏电量占比', value: `${res.leakSharePct.toFixed(1)}%`, cls },
            { label: '当前预估续航 (85%折算)', value: formatDurationDays(res.lifeDays), cls },
            { label: '消除暗漏可达续航', value: formatDurationDays(res.cleanLifeDays) },
          ];
        }
        return [
          { label: '稳态电流 / 磁储能', value: `${res.i0Ma.toFixed(0)} mA / ${res.energyMj.toFixed(2)} mJ` },
          { label: '线圈电流归零时间', value: `${res.tDemagMs.toFixed(2)} ms (单管 ${res.tDiodeMs.toFixed(1)} ms)`, cls: res.tDemagMs > 12 ? 'is-warn' : 'is-safe' },
          { label: '开关管漏极峰值 VDS', value: `${res.vdsPeak.toFixed(1)} V (限 ${res.params.vdsLimit} V)`, cls },
          { label: '驱动安全判定', value: res.vdsPeak >= res.params.vdsLimit * 0.8 ? '耐压降额不足' : res.tDemagMs > 12 ? '退磁释放偏慢' : '快速退磁且耐压安全', cls },
        ];
      },
    },

    'si-thermal': {
      title: '交互实验台 · 传输线反弹图 × 芯片热阻结温面板',
      subtitle: '可切换「高速点对点传输线源端串联端接多次反射波形」与「芯片 RθJA / ΨJT 热阻网络及环境温度降额包络」两种验算面板。',
      modes: [
        { id: 'si', label: '传输线反射与源端串联端接' },
        { id: 'thermal', label: '芯片热阻网络与高温结温核算' },
      ],
      defaults: {
        mode: 'si',
        vdd: 3.3, rOutOhm: 12, rSeriesOhm: 0, z0Ohm: 50, tpdNs: 1.2, trNs: 0.8, rLoadOhm: 50000,
        taDeg: 55, powerW: 2.2, rThetaJa: 48, psiJt: 1.2, tjMax: 125,
      },
      fields: {
        vdd: { mode: 'si', label: '驱动电源 VDD', unit: 'V', sliderMin: 1.2, sliderMax: 5.0, sliderStep: 0.1, extMin: 1.0, extMax: 5.5 },
        rOutOhm: { mode: 'si', label: '芯片输出内阻 Rout', unit: 'Ω', sliderMin: 5, sliderMax: 50, sliderStep: 1, extMin: 2, extMax: 100 },
        rSeriesOhm: { mode: 'si', label: '源端串联电阻 Rs', unit: 'Ω', sliderMin: 0, sliderMax: 80, sliderStep: 1, extMin: 0, extMax: 150 },
        z0Ohm: { mode: 'si', label: '走线特征阻抗 Z0', unit: 'Ω', sliderMin: 30, sliderMax: 100, sliderStep: 1, extMin: 25, extMax: 150 },
        tpdNs: { mode: 'si', label: '单程飞行延迟 tpd', unit: 'ns', sliderMin: 0.2, sliderMax: 5.0, sliderStep: 0.1, extMin: 0.1, extMax: 20 },
        trNs: { mode: 'si', label: '信号上升时间 tr', unit: 'ns', sliderMin: 0.2, sliderMax: 4.0, sliderStep: 0.1, extMin: 0.1, extMax: 10 },
        taDeg: { mode: 'thermal', label: '机壳环境温度 Ta', unit: '°C', sliderMin: 0, sliderMax: 85, sliderStep: 1, extMin: -40, extMax: 115 },
        powerW: { mode: 'thermal', label: '芯片热功耗 P', unit: 'W', sliderMin: 0.2, sliderMax: 8.0, sliderStep: 0.1, extMin: 0.05, extMax: 30 },
        rThetaJa: { mode: 'thermal', label: '实板热阻 RθJA', unit: '°C/W', sliderMin: 10, sliderMax: 100, sliderStep: 1, extMin: 5, extMax: 200 },
        psiJt: { mode: 'thermal', label: '顶面热特征参数 ΨJT', unit: '°C/W', sliderMin: 0.2, sliderMax: 10, sliderStep: 0.2, extMin: 0.1, extMax: 30 },
        tjMax: { mode: 'thermal', label: '最高允许结温 Tj,max', unit: '°C', sliderMin: 85, sliderMax: 150, sliderStep: 5, extMin: 85, extMax: 175 },
      },
      presets: [
        { id: 'si-unterm', label: 'SI: 未端接 20cm 时钟线 (过冲振铃)', state: { mode: 'si', vdd: 3.3, rOutOhm: 12, rSeriesOhm: 0, z0Ohm: 50, tpdNs: 1.2, trNs: 0.8, rLoadOhm: 50000 } },
        { id: 'si-matched', label: 'SI: 源端串 38Ω 匹配 (一次建立)', state: { mode: 'si', vdd: 3.3, rOutOhm: 12, rSeriesOhm: 38, z0Ohm: 50, tpdNs: 1.2, trNs: 0.8, rLoadOhm: 50000 } },
        { id: 'th-over', label: '热阻: 漏打导热孔 (48°C/W 超温)', state: { mode: 'thermal', taDeg: 55, powerW: 2.2, rThetaJa: 48, psiJt: 1.2, tjMax: 125 } },
        { id: 'th-vias', label: '热阻: 4×4 导热过孔铺铜 (24°C/W)', state: { mode: 'thermal', taDeg: 55, powerW: 2.2, rThetaJa: 24, psiJt: 1.2, tjMax: 125 } },
      ],
      simulate: st => window.HwLabSim.simulateSiThermal(st),
      csv: res => window.HwLabSim.formatSiThermalCsv(res),
      buildSvg: buildSiThermalSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        if (res.mode === 'si') {
          return [
            { label: '源端反射系数 ΓS', value: `${res.gammaS.toFixed(2)} (入射台阶 ${res.vLaunch.toFixed(2)}V)` },
            { label: '远端峰值 / 过冲率', value: `${res.vFarPeak.toFixed(2)} V (+${res.overshootPct.toFixed(0)}%)`, cls },
            { label: '传输线判据 tpd / (tr/6)', value: `${res.tlRatio.toFixed(1)}× (${res.tlRatio >= 1 ? '须端接' : '集总短线'})` },
            { label: '信号完整性判定', value: res.overshootPct > 28 ? '严重过冲回沟' : res.overshootPct > 10 ? '轻微过冲' : '匹配良好', cls },
          ];
        }
        return [
          { label: '实际结温 Tj', value: `${res.tjDeg.toFixed(1)} °C (裕量 ${res.marginDeg.toFixed(1)}°C)`, cls },
          { label: '预计芯片顶面温度 Ttop', value: `${res.tTopDeg.toFixed(1)} °C (按 ΨJT 反算)` },
          { label: `当前 ${res.params.taDeg}°C 允许最大功耗`, value: `${res.pMaxAtTa.toFixed(2)} W` },
          { label: '热可靠性判定', value: res.tjDeg >= res.params.tjMax ? '结温越界热关断' : res.marginDeg < 20 ? '降额裕量偏窄' : '满足 20°C 降额', cls },
        ];
      },
    },

    'bringup-sandbox': {
      title: '交互实验台 · 初板 Bring-up 限流上电与探头伪振铃沙盘',
      subtitle: '可切换「首次上电可编程台源 CC/CV 限流充电与局部短路甄别」和「示波器 10cm 鳄鱼夹地线谐振伪振铃 vs 接地弹簧」两种调试沙盘。',
      modes: [
        { id: 'psu', label: '初板台源分级限流上电甄别' },
        { id: 'probe', label: '示波器探头地线电感伪振铃' },
      ],
      defaults: {
        mode: 'psu',
        vSet: 24, iLimMa: 120, cInUf: 470, rLoadOhm: 600, tWindowMs: 200,
        vStep: 3.3, trNs: 4.0, lGndNh: 110, cProbePf: 12, rDampOhm: 6,
      },
      fields: {
        vSet: { mode: 'psu', label: '台源设定电压 Vset', unit: 'V', sliderMin: 3.3, sliderMax: 48, sliderStep: 0.5, extMin: 1.8, extMax: 60 },
        iLimMa: { mode: 'psu', label: '台源保护限流 Ilim', unit: 'mA', sliderMin: 20, sliderMax: 1000, sliderStep: 10, extMin: 10, extMax: 5000 },
        cInUf: { mode: 'psu', label: '整板输入总电容 Cin', unit: 'µF', sliderMin: 10, sliderMax: 2200, sliderStep: 10, extMin: 1, extMax: 10000 },
        rLoadOhm: { mode: 'psu', label: '整板等效负载/短路阻抗', unit: 'Ω', sliderMin: 5, sliderMax: 1000, sliderStep: 5, extMin: 0.5, extMax: 20000 },
        tWindowMs: { mode: 'psu', label: '观察时间窗', unit: 'ms', sliderMin: 20, sliderMax: 500, sliderStep: 10, extMin: 5, extMax: 2000 },
        vStep: { mode: 'probe', label: '被测信号阶跃幅值', unit: 'V', sliderMin: 1.0, sliderMax: 24, sliderStep: 0.1, extMin: 0.5, extMax: 60 },
        trNs: { mode: 'probe', label: '真实边沿上升时间 tr', unit: 'ns', sliderMin: 1.0, sliderMax: 30, sliderStep: 0.5, extMin: 0.5, extMax: 100 },
        lGndNh: { mode: 'probe', label: '探头地线环路电感 Lgnd', unit: 'nH', sliderMin: 3, sliderMax: 200, sliderStep: 2, extMin: 1, extMax: 300 },
        cProbePf: { mode: 'probe', label: '探头输入电容 Cprobe', unit: 'pF', sliderMin: 4, sliderMax: 130, sliderStep: 1, extMin: 2, extMax: 200 },
        rDampOhm: { mode: 'probe', label: '探头阻尼电阻 Rdamp', unit: 'Ω', sliderMin: 1, sliderMax: 30, sliderStep: 1, extMin: 0.5, extMax: 100 },
      },
      presets: [
        { id: 'psu-ok', label: '上电: 470µF 大电容正常 CC→CV 建立', state: { mode: 'psu', vSet: 24, iLimMa: 120, cInUf: 470, rLoadOhm: 600, tWindowMs: 200 } },
        { id: 'psu-short', label: '上电: 15Ω 局部异常卡死 CC (安全控热)', state: { mode: 'psu', vSet: 24, iLimMa: 120, cInUf: 470, rLoadOhm: 15, tWindowMs: 200 } },
        { id: 'probe-10x-clip', label: '测波: 10× 档 + 11cm 鳄鱼夹 (138.5MHz 伪振铃)', state: { mode: 'probe', vStep: 3.3, trNs: 4.0, lGndNh: 110, cProbePf: 12, rDampOhm: 6 } },
        { id: 'probe-1x-clip', label: '测波: 1× 档 + 10cm 鳄鱼夹 (45.9MHz 伪振铃)', state: { mode: 'probe', vStep: 3.3, trNs: 4.0, lGndNh: 100, cProbePf: 120, rDampOhm: 6 } },
        { id: 'probe-spring', label: '测波: 10× 档 + 接地弹簧 (6nH 真实波形)', state: { mode: 'probe', vStep: 3.3, trNs: 4.0, lGndNh: 6, cProbePf: 12, rDampOhm: 10 } },
      ],
      simulate: st => window.HwLabSim.simulateBringupSandbox(st),
      csv: res => window.HwLabSim.formatBringupCsv(res),
      buildSvg: buildBringupSvg,
      metrics: res => {
        const cls = statusCls(res.status);
        if (res.mode === 'psu') {
          return [
            { label: '稳态母线电压 Vfinal', value: `${res.vFinal.toFixed(2)} V (目标 ${res.params.vSet}V)`, cls: res.ccLatched ? 'is-warn' : 'is-safe' },
            { label: 'CC 充电建立耗时', value: res.tReachMs !== null ? `${res.tReachMs.toFixed(1)} ms 切入 CV` : '未达稳压 (卡在 CC 限流)', cls: res.tReachMs !== null ? 'is-safe' : 'is-warn' },
            { label: '板载耗散功率 Pload', value: `${res.pLoadW.toFixed(2)} W`, cls: res.ccLatched && res.pLoadW > 0.5 ? 'is-danger' : '' },
            { label: 'Bring-up 诊断', value: res.ccLatched ? (res.pLoadW > 0.5 ? '局部短路发热偏高！请下调限流' : 'CC 限流保护生效 (未烧板)') : '母线正常建立', cls },
          ];
        }
        return [
          { label: '探头回路自谐振频率', value: `${res.fProbeMhz.toFixed(1)} MHz` },
          { label: '探头显示峰值 Vpeak', value: `${res.vPeak.toFixed(2)} V` },
          { label: '探头引入伪过冲幅值', value: `+${res.phantomMv.toFixed(0)} mV (+${res.overshootPct.toFixed(0)}%)`, cls },
          { label: '测量可信度判定', value: res.overshootPct > 25 ? '严重探头伪影 (请换接地弹簧)' : res.overshootPct > 8 ? '存在轻度地线振铃' : '接近板端真实波形', cls },
        ];
      },
    },
  };

  const DEFAULT_CURSOR_HINT = '提示：悬停或滑动波形图可读取任意点数值；右侧数值框可直接输入规格书精确参数';

  class HwLabElement extends HTMLElement {
    connectedCallback() {
      if (this._initialized) return;
      this._initialized = true;
      this._kind = (this.getAttribute('lab') || '').trim();
      this._def = LAB_DEFS[this._kind];
      if (!this._def) return;
      this._activePreset = '';
      this._state = Object.assign({}, this._def.defaults);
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

    _controlMarkup(key, spec) {
      const uid = `hw-${this._kind}-${key}-${Math.random().toString(36).slice(2, 7)}`;
      const val = this._state[key];
      const valText = `${cleanNumText(val)} ${spec.unit}`;
      return `<div class="hw-lab-field" data-field="${key}" ${spec.mode ? `data-field-mode="${spec.mode}"` : ''}>
        <div class="hw-lab-field-head">
          <label for="${uid}">${spec.label}</label>
          <div class="hw-lab-num-group">
            <input type="number" class="hw-lab-num" data-num-key="${key}" min="${spec.extMin}" max="${spec.extMax}" step="any" inputmode="decimal" value="${cleanNumText(val)}" aria-label="${spec.label} 精确数值 (${spec.unit})">
            <span class="hw-lab-unit">${spec.unit}</span>
          </div>
        </div>
        <input id="${uid}" type="range" data-key="${key}" min="${spec.sliderMin}" max="${spec.sliderMax}" step="${spec.sliderStep}" value="${clamp(val, spec.sliderMin, spec.sliderMax)}" aria-valuetext="${valText}">
      </div>`;
    }

    _renderShell() {
      if (!window.HwLabSim || !this._def) return;
      const def = this._def;
      const modesHtml = Array.isArray(def.modes)
        ? `<div class="hw-lab-modes" role="tablist" aria-label="实验台模式切换">${def.modes
            .map(m => `<button type="button" class="hw-lab-mode-btn" data-mode="${m.id}">${m.label}</button>`)
            .join('')}</div>`
        : '';
      const presetsHtml = Array.isArray(def.presets) && def.presets.length
        ? `<div class="hw-lab-presets" role="group" aria-label="典型工程工况预设"><span class="hw-lab-presets-label">典型工况：</span>${def.presets
            .map(p => `<button type="button" class="hw-lab-preset-btn" data-preset="${p.id}">${p.label}</button>`)
            .join('')}</div>`
        : '';
      const fieldsHtml = Object.entries(def.fields)
        .map(([k, spec]) => this._controlMarkup(k, spec))
        .join('');
      const toggleHtml = def.toggle
        ? `<label class="hw-lab-toggle" data-toggle-wrap="${def.toggle.mode || ''}"><input type="checkbox" data-toggle="${def.toggle.key}" ${
            this._state[def.toggle.key] ? 'checked' : ''
          }><span>${def.toggle.label}</span></label>`
        : '<span></span>';

      this.innerHTML = `<section class="hw-lab-card" aria-label="${def.title}">
        <div class="hw-lab-header">
          <div class="hw-lab-title" role="heading" aria-level="4">${def.title}</div>
          <span class="hw-lab-badge">${this._kind}</span>
        </div>
        <p class="hw-lab-subtitle">${def.subtitle}</p>
        ${modesHtml}
        ${presetsHtml}
        <div class="hw-lab-metrics" data-metrics></div>
        <div class="hw-lab-plot-wrap">
          <div class="hw-lab-cursor-bar" data-cursor-bar>${DEFAULT_CURSOR_HINT}</div>
          <div class="hw-lab-plot-stage" data-plot></div>
        </div>
        <div class="hw-lab-controls">${fieldsHtml}</div>
        <div class="hw-lab-toggle-row">
          ${toggleHtml}
          <div class="hw-lab-actions">
            <button type="button" class="hw-lab-btn" data-action="reset">重置默认</button>
            <button type="button" class="hw-lab-btn" data-action="svg">导出 SVG</button>
            <button type="button" class="hw-lab-btn" data-action="csv">导出 CSV</button>
          </div>
        </div>
      </section>`;

      this._bindEvents();
    }

    _syncInputsFromState(skipNumInput) {
      const def = this._def;
      const curMode = this._state.mode || '';
      for (const [key, spec] of Object.entries(def.fields)) {
        const fieldEl = this.querySelector(`[data-field="${key}"]`);
        if (fieldEl) {
          if (spec.mode && spec.mode !== curMode) {
            fieldEl.style.display = 'none';
          } else {
            fieldEl.style.display = '';
            fieldEl.style.opacity = spec.dimUnless && !this._state[spec.dimUnless] ? '0.45' : '1';
          }
        }
        const val = this._state[key];
        const slider = this.querySelector(`input[type="range"][data-key="${key}"]`);
        if (slider) {
          slider.value = String(clamp(val, spec.sliderMin, spec.sliderMax));
          slider.setAttribute('aria-valuetext', `${cleanNumText(val)} ${spec.unit}`);
        }
        const numInput = this.querySelector(`input[type="number"][data-num-key="${key}"]`);
        if (numInput && numInput !== skipNumInput) {
          numInput.value = cleanNumText(val);
        }
      }
      const toggleWrap = this.querySelector('[data-toggle-wrap]');
      if (toggleWrap && def.toggle) {
        toggleWrap.style.display = def.toggle.mode && def.toggle.mode !== curMode ? 'none' : '';
      }
      this.querySelectorAll('input[type="checkbox"][data-toggle]').forEach(cb => {
        cb.checked = Boolean(this._state[cb.dataset.toggle]);
      });
      this.querySelectorAll('[data-mode]').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.mode === curMode);
      });
      this.querySelectorAll('[data-preset]').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.preset === this._activePreset);
      });
    }

    _bindEvents() {
      const def = this._def;

      this.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          this._activePreset = '';
          this._state.mode = btn.dataset.mode;
          this._update();
        });
      });

      this.querySelectorAll('input[type="range"][data-key]').forEach(slider => {
        slider.addEventListener('input', () => {
          this._activePreset = '';
          this._state[slider.dataset.key] = Number(slider.value);
          this._update();
        });
      });

      this.querySelectorAll('input[type="number"][data-num-key]').forEach(numInput => {
        const key = numInput.dataset.numKey;
        const spec = def.fields[key];
        if (!spec) return;
        numInput.addEventListener('input', () => {
          const raw = numInput.value.trim();
          if (!raw || raw === '-' || raw === '.') return;
          const parsed = Number(raw);
          if (!Number.isFinite(parsed)) return;
          this._activePreset = '';
          this._state[key] = clamp(parsed, spec.extMin, spec.extMax);
          this._update(numInput);
        });
        const commitNormalized = () => {
          const parsed = Number(numInput.value.trim());
          if (Number.isFinite(parsed)) {
            this._state[key] = clamp(parsed, spec.extMin, spec.extMax);
          }
          this._update();
        };
        numInput.addEventListener('blur', commitNormalized);
        numInput.addEventListener('keydown', ev => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commitNormalized();
            numInput.blur();
          }
        });
      });

      this.querySelectorAll('input[type="checkbox"][data-toggle]').forEach(cb => {
        cb.addEventListener('change', () => {
          this._activePreset = '';
          this._state[cb.dataset.toggle] = cb.checked;
          this._update();
        });
      });

      this.querySelectorAll('[data-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const found = (def.presets || []).find(p => p.id === btn.dataset.preset);
          if (!found) return;
          this._activePreset = found.id;
          Object.assign(this._state, found.state);
          this._update();
        });
      });

      this.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
        this._activePreset = '';
        this._state = Object.assign({}, def.defaults);
        this._update();
      });

      this.querySelector('[data-action="svg"]')?.addEventListener('click', () => {
        if (!this._lastCleanSvg) return;
        const suffix = this._state.mode ? `-${this._state.mode}` : '';
        triggerDownload(`hw-lab-${this._kind}${suffix}.svg`, this._lastCleanSvg, 'image/svg+xml;charset=utf-8');
      });

      this.querySelector('[data-action="csv"]')?.addEventListener('click', () => {
        if (!this._lastResult) return;
        const suffix = this._state.mode ? `-${this._state.mode}` : '';
        triggerDownload(`hw-lab-${this._kind}${suffix}.csv`, def.csv(this._lastResult), 'text/csv;charset=utf-8');
      });

      const plotStage = this.querySelector('[data-plot]');
      const cursorBar = this.querySelector('[data-cursor-bar]');
      if (plotStage && cursorBar) {
        const handlePointer = ev => {
          const svg = plotStage.querySelector('svg');
          if (!svg || !this._lastResult || !this._lastGeometry) return;
          const rect = svg.getBoundingClientRect();
          if (!rect.width) return;
          const g = this._lastGeometry;
          const svgX = ((ev.clientX - rect.left) / rect.width) * g.W;
          const clampedX = clamp(svgX, g.pad.l, g.W - g.pad.r);
          const ratio = (clampedX - g.pad.l) / g.pw;
          const pts = this._lastResult.points;
          const idx = Math.min(pts.length - 1, Math.max(0, Math.round(ratio * (pts.length - 1))));
          const pt = pts[idx];
          if (!pt || !g.cursorAt) return;

          const cur = g.cursorAt(pt);
          const cursorGroup = svg.querySelector('[data-cursor]');
          const cursorLine = svg.querySelector('[data-cursor-line]');
          const cursorDot = svg.querySelector('[data-cursor-dot]');
          const cursorDot2 = svg.querySelector('[data-cursor-dot2]');
          if (!cursorGroup || !cursorLine || !cursorDot) return;

          cursorGroup.style.display = '';
          cursorLine.setAttribute('x1', cur.x.toFixed(1));
          cursorLine.setAttribute('x2', cur.x.toFixed(1));
          cursorDot.setAttribute('cx', cur.x.toFixed(1));
          cursorDot.setAttribute('cy', cur.y1.toFixed(1));
          if (cursorDot2 && cur.y2 !== null) {
            cursorDot2.setAttribute('cx', cur.x.toFixed(1));
            cursorDot2.setAttribute('cy', cur.y2.toFixed(1));
          }
          cursorBar.textContent = cur.text;
          cursorBar.classList.add('is-tracking');
        };

        const clearPointer = () => {
          const cursorGroup = plotStage.querySelector('[data-cursor]');
          if (cursorGroup) cursorGroup.style.display = 'none';
          cursorBar.textContent = DEFAULT_CURSOR_HINT;
          cursorBar.classList.remove('is-tracking');
        };

        plotStage.addEventListener('pointermove', handlePointer);
        plotStage.addEventListener('pointerdown', handlePointer);
        plotStage.addEventListener('pointerleave', clearPointer);
      }
    }

    _update(skipNumInput) {
      if (!window.HwLabSim || !this._def) return;
      const tokens = getTokens(this);
      const metricsEl = this.querySelector('[data-metrics]');
      const plotEl = this.querySelector('[data-plot]');
      const cursorBar = this.querySelector('[data-cursor-bar]');
      if (!metricsEl || !plotEl) return;

      const res = this._def.simulate(this._state);
      this._lastResult = res;
      Object.assign(this._state, res.params);
      this._syncInputsFromState(skipNumInput);

      const cards = this._def.metrics(res);
      metricsEl.innerHTML = cards
        .map(
          m => `<div class="hw-lab-metric"><div class="hw-lab-metric-label">${m.label}</div><div class="hw-lab-metric-value ${m.cls || ''}">${m.value}</div></div>`
        )
        .join('');

      const built = this._def.buildSvg(res, tokens);
      this._lastGeometry = built.geometry;
      this._lastCleanSvg = built.svg.replace(/<g data-cursor[\s\S]*?<\/g>/, '');
      plotEl.innerHTML = built.svg;

      if (cursorBar) {
        cursorBar.textContent = DEFAULT_CURSOR_HINT;
        cursorBar.classList.remove('is-tracking');
      }
    }
  }

  if (typeof customElements !== 'undefined' && !customElements.get('hw-lab')) {
    customElements.define('hw-lab', HwLabElement);
  }
})();
