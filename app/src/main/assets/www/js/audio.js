(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  var ctx = null;
  var enabled = true;
  var engineOsc = null;
  var engineGain = null;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    var c = ensureCtx();
    if (!c) return;
    var now = c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(vol || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  AW.Audio = {
    setEnabled: function (val) {
      enabled = !!val;
      if (!enabled && engineGain && ctx) {
        engineGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      }
    },
    unlock: function () {
      ensureCtx();
    },
    playCoin: function () {
      tone(880, 0.11, 'sine', 0.14, 1320);
      setTimeout(function () { tone(1320, 0.14, 'triangle', 0.12, 1760); }, 55);
    },
    playJump: function () {
      tone(220, 0.18, 'sine', 0.11, 520);
    },
    playClick: function () {
      tone(620, 0.06, 'triangle', 0.08, 440);
    },
    playVehicleToggle: function () {
      tone(160, 0.12, 'square', 0.09, 280);
    },
    playLevelUp: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.22, 'triangle', 0.14); }, i * 95);
      });
    },
    playMissionComplete: function () {
      [440, 554, 659, 880].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.28, 'sine', 0.15); }, i * 110);
      });
    },
    playThunder: function () {
      var c = ensureCtx();
      if (!c) return;
      var now = c.currentTime;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 1.4);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      var filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 1.65);
    },
    updateEngine: function (active, speedRatio) {
      if (!enabled || !ctx) return;
      if (!active) {
        if (engineGain) engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        return;
      }
      if (!engineOsc) {
        engineOsc = ctx.createOscillator();
        engineGain = ctx.createGain();
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.value = 65;
        engineGain.gain.value = 0.0001;
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 260;
        engineOsc.connect(filter);
        filter.connect(engineGain);
        engineGain.connect(ctx.destination);
        engineOsc.start();
      }
      var targetFreq = 58 + Math.min(1.3, Math.abs(speedRatio)) * 115;
      engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.08);
    }
  };
})();
