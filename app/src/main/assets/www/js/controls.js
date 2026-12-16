(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  AW.createControls = function (callbacks) {
    var state = {
      joyX: 0,
      joyY: 0,
      runActive: false,
      jumpPressed: false,
      camYawDelta: 0,
      camPitchDelta: 0,
      camYaw: 0,
      camPitch: 0.34
    };

    var keys = {};
    var joyTouchId = null;
    var camTouchId = null;
    var camLastX = 0;
    var camLastY = 0;
    var camButtonDir = 0;

    var joyZone = document.getElementById('joystick-zone');
    var joyBase = document.getElementById('joystick-base');
    var joyKnob = document.getElementById('joystick-knob');
    var canvas = document.getElementById('game-canvas');

    var btnRun = document.getElementById('btn-run');
    var btnJump = document.getElementById('btn-jump');
    var btnVehicle = document.getElementById('btn-vehicle');
    var btnCamLeft = document.getElementById('btn-cam-left');
    var btnCamRight = document.getElementById('btn-cam-right');
    var btnCamReset = document.getElementById('btn-cam-reset');

    function updateJoystickVisual(nx, ny) {
      var maxR = 34;
      joyKnob.style.transform = 'translate(' + (nx * maxR) + 'px, ' + (ny * maxR) + 'px)';
    }

    function computeJoyFromClient(clientX, clientY) {
      var rect = joyBase.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var maxR = rect.width * 0.42;
      var dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      state.joyX = dx / maxR;
      state.joyY = dy / maxR;
      updateJoystickVisual(state.joyX, state.joyY);
    }

    // Touch Joystick
    joyZone.addEventListener('touchstart', function (e) {
      AW.Audio.unlock();
      if (joyTouchId === null && e.changedTouches.length > 0) {
        var t = e.changedTouches[0];
        joyTouchId = t.identifier;
        computeJoyFromClient(t.clientX, t.clientY);
      }
      e.preventDefault();
    }, { passive: false });

    joyZone.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          computeJoyFromClient(t.clientX, t.clientY);
          break;
        }
      }
      e.preventDefault();
    }, { passive: false });

    function endJoy(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          joyTouchId = null;
          state.joyX = 0;
          state.joyY = 0;
          updateJoystickVisual(0, 0);
          break;
        }
      }
    }
    joyZone.addEventListener('touchend', endJoy);
    joyZone.addEventListener('touchcancel', endJoy);

    // Mouse fallback on joystick for desktop/emulator pointer testing
    var joyMouseDown = false;
    joyZone.addEventListener('mousedown', function (e) {
      AW.Audio.unlock();
      joyMouseDown = true;
      computeJoyFromClient(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', function (e) {
      if (joyMouseDown) computeJoyFromClient(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', function () {
      if (joyMouseDown) {
        joyMouseDown = false;
        state.joyX = 0;
        state.joyY = 0;
        updateJoystickVisual(0, 0);
      }
    });

    // Touch-drag Camera Rotation on Canvas
    canvas.addEventListener('touchstart', function (e) {
      AW.Audio.unlock();
      if (camTouchId === null && e.changedTouches.length > 0) {
        var t = e.changedTouches[0];
        camTouchId = t.identifier;
        camLastX = t.clientX;
        camLastY = t.clientY;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === camTouchId) {
          var dx = t.clientX - camLastX;
          var dy = t.clientY - camLastY;
          camLastX = t.clientX;
          camLastY = t.clientY;
          state.camYaw -= dx * 0.0065;
          state.camPitch = Math.max(0.12, Math.min(1.05, state.camPitch + dy * 0.005));
          break;
        }
      }
    }, { passive: true });

    function endCam(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === camTouchId) {
          camTouchId = null;
          break;
        }
      }
    }
    canvas.addEventListener('touchend', endCam);
    canvas.addEventListener('touchcancel', endCam);

    // Mouse drag camera on desktop
    var camDrag = false;
    canvas.addEventListener('mousedown', function (e) {
      AW.Audio.unlock();
      camDrag = true;
      camLastX = e.clientX;
      camLastY = e.clientY;
    });
    window.addEventListener('mousemove', function (e) {
      if (!camDrag) return;
      var dx = e.clientX - camLastX;
      var dy = e.clientY - camLastY;
      camLastX = e.clientX;
      camLastY = e.clientY;
      state.camYaw -= dx * 0.006;
      state.camPitch = Math.max(0.12, Math.min(1.05, state.camPitch + dy * 0.005));
    });
    window.addEventListener('mouseup', function () {
      camDrag = false;
    });

    // Action Buttons
    btnRun.addEventListener('click', function () {
      AW.Audio.unlock();
      state.runActive = !state.runActive;
      btnRun.classList.toggle('active', state.runActive);
      AW.Audio.playClick();
    });

    function triggerJump(e) {
      if (e) e.preventDefault();
      AW.Audio.unlock();
      state.jumpPressed = true;
    }
    btnJump.addEventListener('touchstart', triggerJump, { passive: false });
    btnJump.addEventListener('mousedown', triggerJump);

    btnVehicle.addEventListener('click', function () {
      AW.Audio.unlock();
      if (callbacks.onVehicleToggle) callbacks.onVehicleToggle();
    });

    // Camera Rotation Buttons
    function bindHold(el, dir) {
      el.addEventListener('touchstart', function (e) { e.preventDefault(); camButtonDir = dir; }, { passive: false });
      el.addEventListener('touchend', function () { camButtonDir = 0; });
      el.addEventListener('mousedown', function () { camButtonDir = dir; });
      el.addEventListener('mouseup', function () { camButtonDir = 0; });
      el.addEventListener('mouseleave', function () { camButtonDir = 0; });
    }
    bindHold(btnCamLeft, 1);
    bindHold(btnCamRight, -1);
    btnCamReset.addEventListener('click', function () {
      if (callbacks.onCamReset) callbacks.onCamReset();
    });

    // Keyboard Support
    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (e.code === 'Space') {
        state.jumpPressed = true;
      } else if (e.code === 'KeyE' || e.code === 'KeyF') {
        if (callbacks.onVehicleToggle) callbacks.onVehicleToggle();
      } else if (e.code === 'KeyM') {
        if (callbacks.onMapToggle) callbacks.onMapToggle();
      } else if (e.code === 'Escape') {
        if (callbacks.onMenuToggle) callbacks.onMenuToggle();
      }
    });

    window.addEventListener('keyup', function (e) {
      keys[e.code] = false;
    });

    return {
      state: state,
      sampleInput: function (dt) {
        if (camButtonDir !== 0) {
          state.camYaw += camButtonDir * dt * 2.1;
        }
        if (keys.KeyQ) state.camYaw += dt * 2.1;
        if (keys.KeyR) state.camYaw -= dt * 2.1;

        var kx = 0;
        var ky = 0;
        if (keys.KeyA || keys.ArrowLeft) kx -= 1;
        if (keys.KeyD || keys.ArrowRight) kx += 1;
        if (keys.KeyW || keys.ArrowUp) ky -= 1;
        if (keys.KeyS || keys.ArrowDown) ky += 1;

        var mx = Math.abs(state.joyX) > 0.05 ? state.joyX : kx;
        var my = Math.abs(state.joyY) > 0.05 ? state.joyY : ky;
        var mag = Math.hypot(mx, my);
        if (mag > 1) {
          mx /= mag;
          my /= mag;
        }
        var isRunning = state.runActive || !!keys.ShiftLeft || !!keys.ShiftRight;
        var wantJump = state.jumpPressed;
        state.jumpPressed = false;

        return {
          moveX: mx,
          moveY: my,
          isRunning: isRunning,
          jump: wantJump
        };
      }
    };
  };
})();
