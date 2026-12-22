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
    // Z1 * Z2 / (Z1 + Z2)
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
   * Inputs:
   * - c1Nf: primary capacitance in nF (10 .. 10000)
   * - esl1Nh: primary ESL in nH (0.3 .. 5.0)
   * - esr1Mohm: primary ESR in mOhm (5 .. 200)
   * - enableC2: boolean (parallel high-freq capacitor)
   * - c2Nf: secondary capacitance in nF (1 .. 1000)
   * - esl2Nh: secondary ESL in nH (0.2 .. 3.0)
   * - esr2Mohm: secondary ESR in mOhm (5 .. 200)
   */
  function simulateCapSrf(rawParams = {}) {
    const c1Nf = clamp(rawParams.c1Nf ?? 100, 10, 10000);
    const esl1Nh = clamp(rawParams.esl1Nh ?? 1.0, 0.3, 5.0);
    const esr1Mohm = clamp(rawParams.esr1Mohm ?? 20, 5, 200);
    const enableC2 = Boolean(rawParams.enableC2 ?? false);
    const c2Nf = clamp(rawParams.c2Nf ?? 10, 1, 1000);
    const esl2Nh = clamp(rawParams.esl2Nh ?? 0.5, 0.2, 3.0);
    const esr2Mohm = clamp(rawParams.esr2Mohm ?? 15, 5, 200);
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

    // Locate anti-resonance peak strictly between min(srf1, srf2) and max(srf1, srf2)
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
   * ODE: (Cgd + Cgs) * dVgs/dt + Vgs / Rg_eff = Cgd * dVsw/dt
   * Driven by a linear ramp Vsw(t) from 0 to Vbus over [tDelay, tDelay + tr].
   * Exact analytical solution per segment:
   * - During ramp (0 <= u <= tr): Vgs(u) = Rg_eff * Cgd * (Vbus / tr) * (1 - exp(-u / tau))
   * - After ramp (u > tr): Vgs(u) = Vgs(tr) * exp(-(u - tr) / tau)
   * where tau = Rg_eff * (Cgd + Cgs).
   */
  function simulateMillerDvdt(rawParams = {}) {
    const vBus = clamp(rawParams.vBus ?? 48, 12, 80);
    const trNs = clamp(rawParams.trNs ?? 15, 5, 80);
    const rgOhm = clamp(rawParams.rgOhm ?? 15, 1, 47);
    const cgdPf = clamp(rawParams.cgdPf ?? 120, 10, 600);
    const cgsPf = clamp(rawParams.cgsPf ?? 1200, 200, 6000);
    const vth = clamp(rawParams.vth ?? 2.0, 0.8, 4.5);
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

  return {
    simulateCapSrf,
    simulateMillerDvdt,
    formatCapSrfCsv,
    formatMillerCsv,
  };
});
