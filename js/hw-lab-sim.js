/* Universal Module Definition: shared by Node tests and browser <hw-lab>. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.HwLabSim = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TWO_PI = 2 * Math.PI;
  const LN_7_3 = Math.log(7 / 3); // 0.8472978603872037 (30% -> 70% RC rise)

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function complexImpedance(freqHz, cF, eslH, esrOhm) {
    const w = TWO_PI * freqHz;
    const re = esrOhm;
    const im = w * eslH - 1 / (w * cF);
    return { re, im };
  }

  function complexParallel(z1, z2) {
    const numRe = z1.re * z2.re - z1.im * z2.im;
    const numIm = z1.re * z2.im + z1.im * z2.re;
    const denRe = z1.re + z2.re;
    const denIm = z1.im + z2.im;
    const denMag2 = denRe * denRe + denIm * denIm;
    if (denMag2 === 0) return { re: 0, im: 0 };
    return {
      re: (numRe * denRe + numIm * denIm) / denMag2,
      im: (numIm * denRe - numRe * denIm) / denMag2,
    };
  }

  /**
   * Lab 01: Decoupling Capacitor SRF & Parallel Anti-Resonance Simulator
   */
  function simulateCapSrf(rawParams = {}) {
    const c1Nf = clamp(rawParams.c1Nf ?? 100, 0.1, 100000);
    const esl1Nh = clamp(rawParams.esl1Nh ?? 1.0, 0.1, 20.0);
    const esr1Mohm = clamp(rawParams.esr1Mohm ?? 20, 1, 2000);
    const enableC2 = Boolean(rawParams.enableC2 ?? false);
    const c2Nf = clamp(rawParams.c2Nf ?? 10, 0.1, 100000);
    const esl2Nh = clamp(rawParams.esl2Nh ?? 0.5, 0.1, 20.0);
    const esr2Mohm = clamp(rawParams.esr2Mohm ?? 15, 1, 2000);
    const pointsCount = clamp(rawParams.points ?? 240, 60, 600);

    const c1F = c1Nf * 1e-9;
    const esl1H = esl1Nh * 1e-9;
    const esr1Ohm = esr1Mohm * 1e-3;
    const c2F = c2Nf * 1e-9;
    const esl2H = esl2Nh * 1e-9;
    const esr2Ohm = esr2Mohm * 1e-3;

    const srf1Hz = 1 / (TWO_PI * Math.sqrt(esl1H * c1F));
    const srf2Hz = enableC2 ? 1 / (TWO_PI * Math.sqrt(esl2H * c2F)) : null;

    const fMinLog = 4; // 10 kHz
    const fMaxLog = 9; // 1 GHz
    const points = [];

    for (let i = 0; i < pointsCount; i++) {
      const logF = fMinLog + ((fMaxLog - fMinLog) * i) / (pointsCount - 1);
      const freqHz = Math.pow(10, logF);
      const z1 = complexImpedance(freqHz, c1F, esl1H, esr1Ohm);
      const z1Mag = Math.hypot(z1.re, z1.im);
      let zEff = z1;
      let z2Mag = null;
      if (enableC2) {
        const z2 = complexImpedance(freqHz, c2F, esl2H, esr2Ohm);
        z2Mag = Math.hypot(z2.re, z2.im);
        zEff = complexParallel(z1, z2);
      }
      const zMag = Math.hypot(zEff.re, zEff.im);
      const phaseDeg = (Math.atan2(zEff.im, zEff.re) * 180) / Math.PI;
      points.push({ freqHz, zMag, z1Mag, z2Mag, phaseDeg });
    }

    let antiResonance = null;
    if (enableC2 && srf2Hz !== null) {
      const fLow = Math.min(srf1Hz, srf2Hz);
      const fHigh = Math.max(srf1Hz, srf2Hz);
      if (fHigh > fLow * 1.05) {
        let best = null;
        for (const p of points) {
          if (p.freqHz > fLow && p.freqHz < fHigh) {
            if (!best || p.zMag > best.zMag) {
              best = { freqHz: p.freqHz, zMag: p.zMag };
            }
          }
        }
        antiResonance = best;
      }
    }

    return {
      params: { c1Nf, esl1Nh, esr1Mohm, enableC2, c2Nf, esl2Nh, esr2Mohm },
      srf1Hz,
      srf2Hz,
      zAtSrf1Ohm: esr1Ohm,
      antiResonance,
      points,
    };
  }

  /**
   * Lab 02: Half-Bridge MOSFET Miller dv/dt Parasitic Turn-On Simulator
   */
  function simulateMillerDvdt(rawParams = {}) {
    const vBus = clamp(rawParams.vBus ?? 48, 3, 800);
    const trNs = clamp(rawParams.trNs ?? 15, 1, 500);
    const rgOhm = clamp(rawParams.rgOhm ?? 15, 0.2, 200);
    const cgdPf = clamp(rawParams.cgdPf ?? 120, 1, 10000);
    const cgsPf = clamp(rawParams.cgsPf ?? 1200, 10, 50000);
    const vth = clamp(rawParams.vth ?? 2.0, 0.4, 10.0);
    const millerClamp = Boolean(rawParams.millerClamp ?? false);
    const clampRohm = clamp(rawParams.clampRohm ?? 1.2, 0.3, 3.0);
    const pointsCount = clamp(rawParams.points ?? 240, 80, 600);

    const rgEff = millerClamp ? (rgOhm * clampRohm) / (rgOhm + clampRohm) : rgOhm;
    const trSec = trNs * 1e-9;
    const cgdF = cgdPf * 1e-12;
    const cgsF = cgsPf * 1e-12;
    const cissF = cgdF + cgsF;
    const tauSec = rgEff * cissF;
    const dvdtVPerNs = vBus / trNs;
    const dvdtVPerSec = vBus / trSec;

    const vSteady = rgEff * cgdF * dvdtVPerSec;
    const vgsPeak = vSteady * (1 - Math.exp(-trSec / tauSec));
    const marginV = vth - vgsPeak;
    const status = vgsPeak >= vth ? 'shoot-through' : vgsPeak >= vth * 0.75 ? 'warning' : 'safe';

    const tDelayNs = Math.max(10, Math.round(trNs * 0.4));
    const tTotalNs = Math.max(120, Math.ceil(tDelayNs + trNs + Math.max(5 * tauSec * 1e9, 60)));
    const points = [];

    for (let i = 0; i < pointsCount; i++) {
      const tNs = (tTotalNs * i) / (pointsCount - 1);
      let vSw = 0;
      let vGs = 0;
      if (tNs <= tDelayNs) {
        vSw = 0;
        vGs = 0;
      } else if (tNs <= tDelayNs + trNs) {
        const uSec = (tNs - tDelayNs) * 1e-9;
        vSw = (vBus * (tNs - tDelayNs)) / trNs;
        vGs = vSteady * (1 - Math.exp(-uSec / tauSec));
      } else {
        const uAfterSec = (tNs - tDelayNs - trNs) * 1e-9;
        vSw = vBus;
        vGs = vgsPeak * Math.exp(-uAfterSec / tauSec);
      }
      points.push({ tNs, vSw, vGs });
    }

    return {
      params: { vBus, trNs, rgOhm, cgdPf, cgsPf, vth, millerClamp, clampRohm },
      rgEff,
      tauNs: tauSec * 1e9,
      dvdtVPerNs,
      vgsPeak,
      marginV,
      status,
      tTotalNs,
      points,
    };
  }

  /**
   * Lab 03: Op-Amp Capacitive Load Loop Stability & Out-of-Loop Riso Compensation
   * Loop gain T(jf) = [A0 / ((1 + jf/fp1)(1 + jf/fp2))] * (1 / Gn) * [(1 + jf/fz) / (1 + jf/fp_load)]
   */
  function simulateOpampStability(rawParams = {}) {
    const gbwMhz = clamp(rawParams.gbwMhz ?? 10, 0.1, 500);
    const roOhm = clamp(rawParams.roOhm ?? 75, 5, 1000);
    const clNf = clamp(rawParams.clNf ?? 10, 0.01, 10000); // default 10 nF
    const risoOhm = clamp(rawParams.risoOhm ?? 0, 0, 1000);
    const noiseGain = clamp(rawParams.noiseGain ?? 1, 1, 100);
    const pointsCount = clamp(rawParams.points ?? 240, 80, 600);

    const gbwHz = gbwMhz * 1e6;
    const clF = clNf * 1e-9;
    const a0 = 1e5; // 100 dB DC open-loop gain
    const fp1Hz = gbwHz / a0;
    const fp2Hz = 2.5 * gbwHz; // internal high-freq pole
    const fpLoadHz = 1 / (TWO_PI * (roOhm + risoOhm) * clF);
    const fzHz = risoOhm > 0.01 ? 1 / (TWO_PI * risoOhm * clF) : Infinity;

    function evalLoop(freqHz) {
      const mAol = a0 / (Math.hypot(1, freqHz / fp1Hz) * Math.hypot(1, freqHz / fp2Hz));
      const mLoad = Math.hypot(1, freqHz / fzHz) / Math.hypot(1, freqHz / fpLoadHz);
      const mag = (mAol / noiseGain) * mLoad;
      const magDb = 20 * Math.log10(Math.max(mag, 1e-12));
      const phaseRad =
        -Math.atan(freqHz / fp1Hz) -
        Math.atan(freqHz / fp2Hz) -
        Math.atan(freqHz / fpLoadHz) +
        (Number.isFinite(fzHz) ? Math.atan(freqHz / fzHz) : 0);
      const phaseDeg = (phaseRad * 180) / Math.PI;
      return { mag, magDb, phaseDeg };
    }

    // Binary search exact 0 dB crossover frequency fc in [1 Hz, 20 * GBW]
    let lo = 1;
    let hi = gbwHz * 20;
    for (let iter = 0; iter < 52; iter++) {
      const mid = Math.sqrt(lo * hi);
      if (evalLoop(mid).mag >= 1) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const fcHz = Math.sqrt(lo * hi);
    const atFc = evalLoop(fcHz);
    const phaseMarginDeg = Math.max(0, 180 + atFc.phaseDeg);

    // Second-order phase-margin to step overshoot approximation
    let overshootPct = 0;
    if (phaseMarginDeg <= 5) {
      overshootPct = 95;
    } else if (phaseMarginDeg < 76) {
      const zeta = Math.max(0.02, phaseMarginDeg / 100);
      overshootPct = Math.min(95, 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(Math.max(0.01, 1 - zeta * zeta))));
    }

    const status = phaseMarginDeg < 25 ? 'shoot-through' : phaseMarginDeg < 45 ? 'warning' : 'safe';

    const fMinLog = 3; // 1 kHz
    const fMaxLog = 8.5; // ~316 MHz
    const points = [];
    for (let i = 0; i < pointsCount; i++) {
      const logF = fMinLog + ((fMaxLog - fMinLog) * i) / (pointsCount - 1);
      const freqHz = Math.pow(10, logF);
      const ev = evalLoop(freqHz);
      points.push({ freqHz, magDb: ev.magDb, phaseDeg: ev.phaseDeg });
    }

    return {
      params: { gbwMhz, roOhm, clNf, risoOhm, noiseGain },
      fpLoadHz,
      fzHz: Number.isFinite(fzHz) ? fzHz : null,
      fcHz,
      phaseMarginDeg,
      overshootPct,
      status,
      points,
    };
  }

  /**
   * Lab 04: Dual-Mode Digital Bus & Switch-Mode Power Hot-Loop Simulator
   * mode = 'i2c' | 'buck'
   */
  function simulateI2cBuck(rawParams = {}) {
    const mode = rawParams.mode === 'buck' ? 'buck' : 'i2c';
    const pointsCount = clamp(rawParams.points ?? 240, 80, 600);

    if (mode === 'i2c') {
      const vdd = clamp(rawParams.vdd ?? 3.3, 1.2, 5.5);
      const rpKohm = clamp(rawParams.rpKohm ?? 4.7, 0.2, 47);
      const cbusPf = clamp(rawParams.cbusPf ?? 250, 10, 2000);
      const iolMaxMa = clamp(rawParams.iolMaxMa ?? 3.0, 0.5, 30);
      const trLimitNs = clamp(rawParams.trLimitNs ?? 300, 30, 2000);

      const vol = 0.4;
      const rpOhm = rpKohm * 1e3;
      const cbusF = cbusPf * 1e-12;
      const tauNs = rpOhm * cbusF * 1e9;
      const trNs = LN_7_3 * tauNs;
      const iSinkMa = ((vdd - vol) / rpOhm) * 1e3;
      const rpMinKohm = (vdd - vol) / iolMaxMa;
      const rpMaxKohm = trLimitNs / (LN_7_3 * cbusPf);
      const hasValidWindow = rpMaxKohm >= rpMinKohm;

      let status = 'safe';
      if (trNs > trLimitNs || iSinkMa > iolMaxMa) {
        status = 'shoot-through';
      } else if (trNs > trLimitNs * 0.85 || iSinkMa > iolMaxMa * 0.85) {
        status = 'warning';
      }

      const tTotalNs = Math.max(trLimitNs * 2.2, Math.min(4000, Math.ceil(tauNs * 3.6)));
      const tStartNs = tTotalNs * 0.08;
      const points = [];
      for (let i = 0; i < pointsCount; i++) {
        const tNs = (tTotalNs * i) / (pointsCount - 1);
        const vSda = tNs <= tStartNs ? vol * 0.5 : vol * 0.5 + (vdd - vol * 0.5) * (1 - Math.exp(-(tNs - tStartNs) / tauNs));
        points.push({ tNs, vSda });
      }

      return {
        mode: 'i2c',
        params: { mode: 'i2c', vdd, rpKohm, cbusPf, iolMaxMa, trLimitNs },
        tauNs,
        trNs,
        iSinkMa,
        rpMinKohm,
        rpMaxKohm,
        hasValidWindow,
        tStartNs,
        tTotalNs,
        status,
        points,
      };
    }

    // mode === 'buck': SW node parasitic RLC ringing + RC Snubber RK4 solver
    const vin = clamp(rawParams.vin ?? 24, 3, 100);
    const lParNh = clamp(rawParams.lParNh ?? 6.0, 0.5, 50);
    const cParPf = clamp(rawParams.cParPf ?? 130, 10, 5000);
    const fswKhz = clamp(rawParams.fswKhz ?? 500, 50, 3000);
    const enableSnub = Boolean(rawParams.enableSnub ?? false);
    const rSnubOhm = clamp(rawParams.rSnubOhm ?? 6.8, 0.5, 200);
    const cSnubPf = clamp(rawParams.cSnubPf ?? 470, 20, 20000);

    const lH = lParNh * 1e-9;
    const cF = cParPf * 1e-12;
    const csF = cSnubPf * 1e-12;
    const rLoop = 0.35; // intrinsic MOSFET + copper HF damping
    const fRingMhz = 1 / (TWO_PI * Math.sqrt(lH * cF)) / 1e6;
    const z0Ohm = Math.sqrt(lH / cF);
    const pSnubW = enableSnub ? csF * vin * vin * (fswKhz * 1e3) : 0;

    const periodNs = 1e3 / fRingMhz;
    const tTotalNs = clamp(Math.ceil(periodNs * 5.5), 18, 220);

    function solveSw(withSnub) {
      const steps = pointsCount * 4;
      const dt = (tTotalNs * 1e-9) / (steps - 1);
      let iL = 0;
      let vSw = 0;
      let vCs = 0;
      const trace = [];
      const stride = 4;

      function deriv(il, vsw, vcs) {
        const iSnub = withSnub ? (vsw - vcs) / rSnubOhm : 0;
        const dil = (vin - vsw - il * rLoop) / lH;
        const dvsw = (il - iSnub) / cF;
        const dvcs = withSnub ? iSnub / csF : 0;
        return [dil, dvsw, dvcs];
      }

      for (let s = 0; s < steps; s++) {
        if (s % stride === 0 && trace.length < pointsCount) {
          trace.push({ tNs: (s * dt) * 1e9, vSw });
        }
        const [k1i, k1v, k1c] = deriv(iL, vSw, vCs);
        const [k2i, k2v, k2c] = deriv(iL + 0.5 * dt * k1i, vSw + 0.5 * dt * k1v, vCs + 0.5 * dt * k1c);
        const [k3i, k3v, k3c] = deriv(iL + 0.5 * dt * k2i, vSw + 0.5 * dt * k2v, vCs + 0.5 * dt * k2c);
        const [k4i, k4v, k4c] = deriv(iL + dt * k3i, vSw + dt * k3v, vCs + dt * k3c);
        iL += (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i);
        vSw += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
        vCs += (dt / 6) * (k1c + 2 * k2c + 2 * k3c + k4c);
      }
      while (trace.length < pointsCount) {
        trace.push({ tNs: tTotalNs, vSw });
      }
      return trace;
    }

    const rawTrace = solveSw(false);
    const activeTrace = enableSnub ? solveSw(true) : rawTrace;
    let vPeak = 0;
    let vRawPeak = 0;
    const points = activeTrace.map((pt, idx) => {
      const vRaw = rawTrace[idx].vSw;
      if (pt.vSw > vPeak) vPeak = pt.vSw;
      if (vRaw > vRawPeak) vRawPeak = vRaw;
      return { tNs: pt.tNs, vSw: pt.vSw, vRaw };
    });

    const overshootPct = ((vPeak - vin) / vin) * 100;
    const status = overshootPct > 45 ? 'shoot-through' : overshootPct > 20 ? 'warning' : 'safe';

    return {
      mode: 'buck',
      params: { mode: 'buck', vin, lParNh, cParPf, fswKhz, enableSnub, rSnubOhm, cSnubPf },
      fRingMhz,
      z0Ohm,
      vPeak,
      vRawPeak,
      overshootPct,
      pSnubW,
      tTotalNs,
      status,
      points,
    };
  }

  /**
   * Lab 05: Battery Duty-Cycle Power Ledger & Inductive Flyback Clamp Simulator
   * mode = 'battery' | 'flyback'
   */
  function simulateBatteryFlyback(rawParams = {}) {
    const mode = rawParams.mode === 'flyback' ? 'flyback' : 'battery';
    const pointsCount = clamp(rawParams.points ?? 200, 60, 500);

    if (mode === 'battery') {
      const capMah = clamp(rawParams.capMah ?? 600, 20, 50000);
      const deratePct = clamp(rawParams.deratePct ?? 85, 50, 100);
      const iSleepUa = clamp(rawParams.iSleepUa ?? 5, 0.2, 5000);
      const iLeakUa = clamp(rawParams.iLeakUa ?? 85, 0, 10000);
      const iActiveMa = clamp(rawParams.iActiveMa ?? 45, 0.5, 2000);
      const tActiveMs = clamp(rawParams.tActiveMs ?? 120, 0.5, 60000);
      const tCycleSec = clamp(rawParams.tCycleSec ?? 60, 0.5, 86400);

      const duty = Math.min(1, tActiveMs / (tCycleSec * 1000));
      const sleepUaAvg = iSleepUa * (1 - duty);
      const activeUaAvg = iActiveMa * 1000 * duty;
      const totalUa = sleepUaAvg + activeUaAvg + iLeakUa;
      const cleanUa = Math.max(0.1, sleepUaAvg + activeUaAvg);
      const effMah = capMah * (deratePct / 100);

      const lifeDays = (effMah * 1000) / (totalUa * 24);
      const cleanLifeDays = (effMah * 1000) / (cleanUa * 24);
      const leakSharePct = (iLeakUa / totalUa) * 100;
      const status = leakSharePct > 45 ? 'shoot-through' : leakSharePct > 15 ? 'warning' : 'safe';

      const maxDays = Math.max(1, Math.min(1500, cleanLifeDays * 1.08));
      const points = [];
      for (let i = 0; i < pointsCount; i++) {
        const day = (maxDays * i) / (pointsCount - 1);
        const socActual = Math.max(0, 100 * (1 - day / lifeDays));
        const socClean = Math.max(0, 100 * (1 - day / cleanLifeDays));
        points.push({ day, socActual, socClean });
      }

      return {
        mode: 'battery',
        params: { mode: 'battery', capMah, deratePct, iSleepUa, iLeakUa, iActiveMa, tActiveMs, tCycleSec },
        duty,
        totalUa,
        cleanUa,
        leakSharePct,
        lifeDays,
        cleanLifeDays,
        maxDays,
        status,
        points,
      };
    }

    // mode === 'flyback'
    const vSupply = clamp(rawParams.vSupply ?? 24, 3.3, 100);
    const lCoilMh = clamp(rawParams.lCoilMh ?? 40, 0.5, 2000);
    const rCoilOhm = clamp(rawParams.rCoilOhm ?? 120, 1, 2000);
    const vClamp = clamp(rawParams.vClamp ?? 0.7, 0.3, 150);
    const vdsLimit = clamp(rawParams.vdsLimit ?? 60, 15, 300);

    const lH = lCoilMh * 1e-3;
    const i0Amp = vSupply / rCoilOhm;
    const energyMj = 0.5 * lH * i0Amp * i0Amp * 1e3;
    const tauSec = lH / rCoilOhm;

    const tDemagMs = tauSec * Math.log(1 + (i0Amp * rCoilOhm) / vClamp) * 1e3;
    const tDiodeMs = tauSec * Math.log(1 + (i0Amp * rCoilOhm) / 0.7) * 1e3;
    const vdsPeak = vSupply + vClamp;

    let status = 'safe';
    if (vdsPeak >= vdsLimit * 0.95) {
      status = 'shoot-through';
    } else if (vdsPeak >= vdsLimit * 0.8 || tDemagMs > 12) {
      status = 'warning';
    }

    const tTotalMs = Math.max(tDemagMs, tDiodeMs) * 1.15;
    const points = [];
    for (let i = 0; i < pointsCount; i++) {
      const tMs = (tTotalMs * i) / (pointsCount - 1);
      const tSec = tMs * 1e-3;
      const iClamp = Math.max(0, (i0Amp + vClamp / rCoilOhm) * Math.exp(-tSec / tauSec) - vClamp / rCoilOhm);
      const iDiode = Math.max(0, (i0Amp + 0.7 / rCoilOhm) * Math.exp(-tSec / tauSec) - 0.7 / rCoilOhm);
      points.push({ tMs, iClampMa: iClamp * 1e3, iDiodeMa: iDiode * 1e3 });
    }

    return {
      mode: 'flyback',
      params: { mode: 'flyback', vSupply, lCoilMh, rCoilOhm, vClamp, vdsLimit },
      i0Ma: i0Amp * 1e3,
      energyMj,
      tDemagMs,
      tDiodeMs,
      vdsPeak,
      tTotalMs,
      status,
      points,
    };
  }

  /**
   * Lab 06: Transmission-Line Bounce Diagram & IC Thermal Resistance Network
   * mode = 'si' | 'thermal'
   */
  function simulateSiThermal(rawParams = {}) {
    const mode = rawParams.mode === 'thermal' ? 'thermal' : 'si';
    const pointsCount = clamp(rawParams.points ?? 240, 80, 600);

    if (mode === 'si') {
      const vdd = clamp(rawParams.vdd ?? 3.3, 1.0, 5.5);
      const rOutOhm = clamp(rawParams.rOutOhm ?? 12, 2, 100);
      const rSeriesOhm = clamp(rawParams.rSeriesOhm ?? 0, 0, 150);
      const z0Ohm = clamp(rawParams.z0Ohm ?? 50, 25, 150);
      const tpdNs = clamp(rawParams.tpdNs ?? 1.2, 0.1, 20);
      const trNs = clamp(rawParams.trNs ?? 0.8, 0.1, 10);
      const rLoadOhm = clamp(rawParams.rLoadOhm ?? 50000, 20, 100000);

      const rSrc = rOutOhm + rSeriesOhm;
      const gammaS = (rSrc - z0Ohm) / (rSrc + z0Ohm);
      const gammaL = (rLoadOhm - z0Ohm) / (rLoadOhm + z0Ohm);
      const vLaunch = (vdd * z0Ohm) / (rSrc + z0Ohm);
      const tlRatio = tpdNs / (trNs / 6);

      const ramp = t => (t <= 0 ? 0 : t >= trNs ? 1 : t / trNs);
      const tTotalNs = Math.max(tpdNs * 7.5 + trNs, 6);
      const points = [];
      let vFarPeak = 0;

      for (let i = 0; i < pointsCount; i++) {
        const tNs = (tTotalNs * i) / (pointsCount - 1);
        let vFar = 0;
        let vNear = vLaunch * ramp(tNs);
        let gsPow = 1;
        let glPow = gammaL;
        for (let k = 0; k < 14; k++) {
          vFar += vLaunch * (1 + gammaL) * Math.pow(gammaS * gammaL, k) * ramp(tNs - (2 * k + 1) * tpdNs);
          if (k >= 1) {
            glPow = Math.pow(gammaL, k);
            gsPow = Math.pow(gammaS, k - 1);
            vNear += vLaunch * glPow * gsPow * (1 + gammaS) * ramp(tNs - 2 * k * tpdNs);
          }
        }
        if (vFar > vFarPeak) vFarPeak = vFar;
        points.push({ tNs, vFar, vNear });
      }

      const vSteady = (vdd * rLoadOhm) / (rSrc + rLoadOhm);
      const overshootPct = vSteady > 0 ? Math.max(0, ((vFarPeak - vSteady) / vSteady) * 100) : 0;
      const status = overshootPct > 28 ? 'shoot-through' : overshootPct > 10 ? 'warning' : 'safe';

      return {
        mode: 'si',
        params: { mode: 'si', vdd, rOutOhm, rSeriesOhm, z0Ohm, tpdNs, trNs, rLoadOhm },
        gammaS,
        gammaL,
        vLaunch,
        vFarPeak,
        vSteady,
        overshootPct,
        tlRatio,
        tTotalNs,
        status,
        points,
      };
    }

    // mode === 'thermal'
    const taDeg = clamp(rawParams.taDeg ?? 55, -40, 115);
    const powerW = clamp(rawParams.powerW ?? 2.2, 0.05, 30);
    const rThetaJa = clamp(rawParams.rThetaJa ?? 48, 5, 200);
    const psiJt = clamp(rawParams.psiJt ?? 1.2, 0.1, 30);
    const tjMax = clamp(rawParams.tjMax ?? 125, 85, 175);

    const tjDeg = taDeg + powerW * rThetaJa;
    const tTopDeg = tjDeg - powerW * psiJt;
    const pMaxAtTa = Math.max(0, (tjMax - taDeg) / rThetaJa);
    const marginDeg = tjMax - tjDeg;
    const status = tjDeg >= tjMax ? 'shoot-through' : marginDeg < 20 ? 'warning' : 'safe';

    const tMin = 0;
    const tMax = Math.max(140, tjMax + 15);
    const points = [];
    for (let i = 0; i < pointsCount; i++) {
      const ta = tMin + ((tMax - tMin) * i) / (pointsCount - 1);
      const pLimit = Math.max(0, (tjMax - ta) / rThetaJa);
      const pDerated = Math.max(0, (tjMax - 20 - ta) / rThetaJa);
      points.push({ ta, pLimit, pDerated });
    }

    return {
      mode: 'thermal',
      params: { mode: 'thermal', taDeg, powerW, rThetaJa, psiJt, tjMax },
      tjDeg,
      tTopDeg,
      pMaxAtTa,
      marginDeg,
      tMax,
      status,
      points,
    };
  }

  /**
   * Lab 07: First Power-On Current-Limited PSU Ramp & Probe Ground-Lead Resonance Sandbox
   * mode = 'psu' | 'probe'
   */
  function simulateBringupSandbox(rawParams = {}) {
    const mode = rawParams.mode === 'probe' ? 'probe' : 'psu';
    const pointsCount = clamp(rawParams.points ?? 240, 80, 600);

    if (mode === 'psu') {
      const vSet = clamp(rawParams.vSet ?? 24, 1.8, 60);
      const iLimMa = clamp(rawParams.iLimMa ?? 120, 10, 5000);
      const cInUf = clamp(rawParams.cInUf ?? 470, 1, 10000);
      const rLoadOhm = clamp(rawParams.rLoadOhm ?? 600, 0.5, 20000);
      const tWindowMs = clamp(rawParams.tWindowMs ?? 200, 5, 2000);

      const iLimA = iLimMa * 1e-3;
      const cF = cInUf * 1e-6;
      const rInt = 0.05;
      const steps = pointsCount * 4;
      const dt = (tWindowMs * 1e-3) / (steps - 1);

      let v = 0;
      let tReachMs = null;
      const points = [];
      for (let s = 0; s < steps; s++) {
        const iPsu = Math.min(iLimA, Math.max(0, (vSet - v) / rInt));
        const iLoad = v / rLoadOhm;
        if (s % 4 === 0 && points.length < pointsCount) {
          points.push({ tMs: s * dt * 1e3, vRail: v, iPsuMa: iPsu * 1e3 });
        }
        v = Math.max(0, Math.min(vSet, v + ((iPsu - iLoad) / cF) * dt));
        if (tReachMs === null && v >= vSet * 0.98) {
          tReachMs = s * dt * 1e3;
        }
      }
      while (points.length < pointsCount) {
        points.push({ tMs: tWindowMs, vRail: v, iPsuMa: Math.min(iLimA, Math.max(0, (vSet - v) / rInt)) * 1e3 });
      }

      const vFinal = v;
      const pLoadW = (vFinal * vFinal) / rLoadOhm;
      const ccLatched = iLimA * rLoadOhm < vSet * 0.98;
      let status = 'safe';
      if (ccLatched && pLoadW > 0.5) {
        status = 'shoot-through';
      } else if (ccLatched || tReachMs === null) {
        status = 'warning';
      }

      return {
        mode: 'psu',
        params: { mode: 'psu', vSet, iLimMa, cInUf, rLoadOhm, tWindowMs },
        vFinal,
        tReachMs,
        pLoadW,
        ccLatched,
        status,
        points,
      };
    }

    // mode === 'probe': Oscilloscope ground-clip inductance RLC ringing
    const vStep = clamp(rawParams.vStep ?? 3.3, 0.5, 60);
    const trNs = clamp(rawParams.trNs ?? 4.0, 0.5, 100);
    const lGndNh = clamp(rawParams.lGndNh ?? 110, 1, 300);
    const cProbePf = clamp(rawParams.cProbePf ?? 12, 2, 200);
    const rDampOhm = clamp(rawParams.rDampOhm ?? 6, 0.5, 100);

    const lH = lGndNh * 1e-9;
    const cF = cProbePf * 1e-12;
    const fProbeMhz = 1 / (TWO_PI * Math.sqrt(lH * cF)) / 1e6;
    const periodNs = 1e3 / fProbeMhz;
    const tTotalNs = clamp(Math.ceil(trNs * 1.5 + periodNs * 4.5), 30, 500);
    const tDelayNs = tTotalNs * 0.08;

    const steps = pointsCount * 4;
    const dt = (tTotalNs * 1e-9) / (steps - 1);
    let iLoop = 0;
    let vMeas = 0;
    let vPeak = 0;
    const points = [];

    function trueWave(tSec) {
      const tNs = tSec * 1e9;
      if (tNs <= tDelayNs) return 0;
      if (tNs >= tDelayNs + trNs) return vStep;
      return (vStep * (tNs - tDelayNs)) / trNs;
    }

    function deriv(tSec, il, vm) {
      const vt = trueWave(tSec);
      const dil = (vt - vm - il * rDampOhm) / lH;
      const dvm = il / cF;
      return [dil, dvm];
    }

    for (let s = 0; s < steps; s++) {
      const tSec = s * dt;
      const vt = trueWave(tSec);
      if (vmCheck(vMeas) > vPeak) vPeak = vMeas;
      if (s % 4 === 0 && points.length < pointsCount) {
        points.push({ tNs: tSec * 1e9, vTrue: vt, vMeas });
      }
      const [k1i, k1v] = deriv(tSec, iLoop, vMeas);
      const [k2i, k2v] = deriv(tSec + 0.5 * dt, iLoop + 0.5 * dt * k1i, vMeas + 0.5 * dt * k1v);
      const [k3i, k3v] = deriv(tSec + 0.5 * dt, iLoop + 0.5 * dt * k2i, vMeas + 0.5 * dt * k2v);
      const [k4i, k4v] = deriv(tSec + dt, iLoop + dt * k3i, vMeas + dt * k3v);
      iLoop += (dt / 6) * (k1i + 2 * k2i + 2 * k3i + k4i);
      vMeas += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    }
    function vmCheck(val) {
      return Number.isFinite(val) ? val : 0;
    }
    while (points.length < pointsCount) {
      points.push({ tNs: tTotalNs, vTrue: vStep, vMeas });
    }

    const phantomMv = Math.max(0, (vPeak - vStep) * 1e3);
    const overshootPct = (phantomMv / (vStep * 1e3)) * 100;
    const status = overshootPct > 25 ? 'shoot-through' : overshootPct > 8 ? 'warning' : 'safe';

    return {
      mode: 'probe',
      params: { mode: 'probe', vStep, trNs, lGndNh, cProbePf, rDampOhm },
      fProbeMhz,
      vPeak,
      phantomMv,
      overshootPct,
      tTotalNs,
      status,
      points,
    };
  }

  function formatCapSrfCsv(result) {
    const header = result.params.enableC2
      ? 'freq_hz,z_parallel_ohm,z1_ohm,z2_ohm,phase_deg'
      : 'freq_hz,z1_ohm,phase_deg';
    const rows = result.points.map(p =>
      result.params.enableC2
        ? `${p.freqHz.toExponential(4)},${p.zMag.toExponential(4)},${p.z1Mag.toExponential(4)},${p.z2Mag.toExponential(4)},${p.phaseDeg.toFixed(2)}`
        : `${p.freqHz.toExponential(4)},${p.zMag.toExponential(4)},${p.phaseDeg.toFixed(2)}`
    );
    return [header, ...rows].join('\n');
  }

  function formatMillerCsv(result) {
    const header = 'time_ns,v_sw_v,v_gs_v';
    const rows = result.points.map(p => `${p.tNs.toFixed(3)},${p.vSw.toFixed(4)},${p.vGs.toFixed(4)}`);
    return [header, ...rows].join('\n');
  }

  function formatOpampCsv(result) {
    const header = 'freq_hz,loop_gain_db,loop_phase_deg';
    const rows = result.points.map(p => `${p.freqHz.toExponential(4)},${p.magDb.toFixed(3)},${p.phaseDeg.toFixed(2)}`);
    return [header, ...rows].join('\n');
  }

  function formatI2cBuckCsv(result) {
    if (result.mode === 'i2c') {
      const rows = result.points.map(p => `${p.tNs.toFixed(2)},${p.vSda.toFixed(4)}`);
      return ['time_ns,v_sda_v', ...rows].join('\n');
    }
    const rows = result.points.map(p => `${p.tNs.toFixed(3)},${p.vSw.toFixed(4)},${p.vRaw.toFixed(4)}`);
    return ['time_ns,v_sw_active_v,v_sw_unsnubbed_v', ...rows].join('\n');
  }

  function formatBatteryFlybackCsv(result) {
    if (result.mode === 'battery') {
      const rows = result.points.map(p => `${p.day.toFixed(2)},${p.socActual.toFixed(2)},${p.socClean.toFixed(2)}`);
      return ['time_days,soc_actual_pct,soc_clean_pct', ...rows].join('\n');
    }
    const rows = result.points.map(p => `${p.tMs.toFixed(3)},${p.iClampMa.toFixed(3)},${p.iDiodeMa.toFixed(3)}`);
    return ['time_ms,i_coil_clamped_ma,i_coil_diode_ref_ma', ...rows].join('\n');
  }

  function formatSiThermalCsv(result) {
    if (result.mode === 'si') {
      const rows = result.points.map(p => `${p.tNs.toFixed(3)},${p.vFar.toFixed(4)},${p.vNear.toFixed(4)}`);
      return ['time_ns,v_receiver_v,v_driver_line_v', ...rows].join('\n');
    }
    const rows = result.points.map(p => `${p.ta.toFixed(1)},${p.pLimit.toFixed(3)},${p.pDerated.toFixed(3)}`);
    return ['ambient_deg_c,p_max_tj_limit_w,p_derated_20c_margin_w', ...rows].join('\n');
  }

  function formatBringupCsv(result) {
    if (result.mode === 'psu') {
      const rows = result.points.map(p => `${p.tMs.toFixed(2)},${p.vRail.toFixed(4)},${p.iPsuMa.toFixed(2)}`);
      return ['time_ms,v_rail_v,i_psu_ma', ...rows].join('\n');
    }
    const rows = result.points.map(p => `${p.tNs.toFixed(3)},${p.vTrue.toFixed(4)},${p.vMeas.toFixed(4)}`);
    return ['time_ns,v_true_board_v,v_probe_measured_v', ...rows].join('\n');
  }

  return {
    simulateCapSrf,
    simulateMillerDvdt,
    simulateOpampStability,
    simulateI2cBuck,
    simulateBatteryFlyback,
    simulateSiThermal,
    simulateBringupSandbox,
    formatCapSrfCsv,
    formatMillerCsv,
    formatOpampCsv,
    formatI2cBuckCsv,
    formatBatteryFlybackCsv,
    formatSiThermalCsv,
    formatBringupCsv,
  };
});
