(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  AW.boot = function () {
    var canvas = document.getElementById('game-canvas');
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x56cfe1, 0.0024);

    var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.4, 620);

    var state = AW.loadState();
    AW.Audio.setEnabled(state.settings.sound);

    var maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 8);
    var maxTexSize = renderer.capabilities.maxTextureSize || 2048;
    var isSoftwareRenderer = false;
    try {
      var gl = renderer.getContext();
      var dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      var rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      isSoftwareRenderer = /swiftshader|llvmpipe|software/i.test(rName);
    } catch (e) {}

    function applyGraphicsSettings(worldRef) {
      var dpr = window.devicePixelRatio || 1;
      var longEdge = Math.max(window.innerWidth, window.innerHeight) || 1280;
      var target4kRatio = Math.min(isSoftwareRenderer ? 1.5 : 3.5, Math.max(dpr, 3840 / longEdge));
      var chosenRatio = 1;
      var shadowSize = 1024;
      if (state.settings.quality === 'eco') {
        chosenRatio = 1;
        shadowSize = 1024;
      } else if (state.settings.quality === 'high') {
        chosenRatio = Math.min(Math.max(dpr, 1.5), 2.0);
        shadowSize = isSoftwareRenderer ? 1024 : 2048;
      } else {
        chosenRatio = target4kRatio;
        shadowSize = isSoftwareRenderer ? 1024 : Math.min(4096, maxTexSize);
      }
      renderer.setPixelRatio(chosenRatio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.shadowMap.enabled = !!state.settings.shadows;

      if (worldRef && worldRef.sunLight) {
        if (worldRef.sunLight.shadow.mapSize.width !== shadowSize) {
          worldRef.sunLight.shadow.mapSize.width = shadowSize;
          worldRef.sunLight.shadow.mapSize.height = shadowSize;
          if (worldRef.sunLight.shadow.map) {
            worldRef.sunLight.shadow.map.dispose();
            worldRef.sunLight.shadow.map = null;
          }
        }
      }

      var resEl = document.getElementById('quality-res-info');
      if (resEl) {
        var rw = Math.round(window.innerWidth * chosenRatio);
        var rh = Math.round(window.innerHeight * chosenRatio);
        resEl.textContent = 'Render buffer: ' + rw + ' × ' + rh + ' px (' + state.settings.quality.toUpperCase() + ')';
      }
    }

    // Build World, Vehicles, Collectibles, Missions
    var envMap = AW.createEnvironmentMap(renderer);
    if (envMap) scene.environment = envMap;
    var textures = AW.createTextures(maxAniso);
    var world = AW.buildWorld(scene, textures);
    applyGraphicsSettings(world);

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      applyGraphicsSettings(world);
    });
    var vehicles = AW.spawnVehicles(scene);
    var collectibles = AW.spawnCollectibles(scene);
    var missionCtrl = AW.createMissionController(scene);

    // Player state
    var playerPos = new THREE.Vector3(
      state.playerPos.x || 0,
      AW.getTerrainHeight(state.playerPos.x || 0, state.playerPos.z || 22),
      state.playerPos.z || 22
    );
    var playerVelY = 0;
    var isGrounded = true;
    var playerHeading = 0;
    var activeVehicle = null;
    var vehVelY = 0;
    var vehAirTime = 0;
    var paused = true; // Start paused behind Main Menu with live 3D camera orbit!

    // Contact shadow, vehicle night headlight spotlight, 3D mission arrow & pooled particles
    var contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 20),
      new THREE.MeshBasicMaterial({ color: 0x050811, transparent: true, opacity: 0.42, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    scene.add(contactShadow);

    var headSpot = new THREE.SpotLight(0xfff4d2, 0, 62, Math.PI / 5, 0.45, 1.2);
    scene.add(headSpot);
    scene.add(headSpot.target);

    var navArrowGroup = new THREE.Group();
    var navCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.1, 8),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    navCone.rotation.x = Math.PI / 2;
    navArrowGroup.add(navCone);
    navArrowGroup.visible = false;
    scene.add(navArrowGroup);

    var particles = [];
    var particleGeo = new THREE.SphereGeometry(0.32, 6, 6);
    for (var pi = 0; pi < 64; pi++) {
      var pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
      var pMesh = new THREE.Mesh(particleGeo, pMat);
      pMesh.visible = false;
      scene.add(pMesh);
      particles.push({ mesh: pMesh, mat: pMat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4 });
    }
    var particleCursor = 0;
    function emitParticle(x, y, z, vx, vy, vz, colorHex, scale, life) {
      var pt = particles[particleCursor];
      particleCursor = (particleCursor + 1) % particles.length;
      pt.mesh.position.set(x, y, z);
      pt.mesh.scale.setScalar(scale || 1);
      pt.mat.color.setHex(colorHex || 0xffffff);
      pt.mat.opacity = 0.85;
      pt.vx = vx;
      pt.vy = vy;
      pt.vz = vz;
      pt.life = life || 0.35;
      pt.maxLife = pt.life;
      pt.mesh.visible = true;
    }

    var currentRig = null;
    function rebuildPlayerRig() {
      if (currentRig) scene.remove(currentRig.root);
      var ch = AW.CHARACTERS.find(function (c) { return c.id === state.selectedCharacter; }) || AW.CHARACTERS[0];
      currentRig = AW.buildCharacterMesh(ch, textures);
      currentRig.root.position.copy(playerPos);
      scene.add(currentRig.root);
    }
    rebuildPlayerRig();

    // Forward declarations for UI & Controls
    var ui = null;
    var controls = null;

    function grantProgress(coinsEarned, xpEarned) {
      var ch = AW.CHARACTERS.find(function (c) { return c.id === state.selectedCharacter; }) || AW.CHARACTERS[0];
      state.coins += Math.round(coinsEarned * ch.coinMul);
      state.xp += xpEarned;

      var leveledUp = false;
      while (state.xp >= AW.xpRequiredForLevel(state.level)) {
        state.xp -= AW.xpRequiredForLevel(state.level);
        state.level += 1;
        leveledUp = true;

        // Announce Character Unlocks
        AW.CHARACTERS.forEach(function (hero) {
          if (!hero.infinite && hero.unlockLevel === state.level) {
            setTimeout(function () {
              ui.showToast('HERO UNLOCKED: ' + hero.name.toUpperCase() + '!');
            }, 1400);
          }
        });
      }
      if (leveledUp) {
        AW.Audio.playLevelUp();
        ui.showToast('LEVEL UP! REACHED LEVEL ' + state.level);
      }
      ui.updateStats(state);
    }

    function getNearVehicle() {
      var best = null;
      var bestDist = 5.4;
      for (var i = 0; i < vehicles.length; i++) {
        var v = vehicles[i];
        var d = playerPos.distanceTo(v.mesh.position);
        if (d < bestDist) {
          bestDist = d;
          best = v;
        }
      }
      return best;
    }

    function toggleVehicle() {
      if (paused) return;
      if (activeVehicle) {
        // Exit vehicle cleanly beside it
        AW.Audio.playVehicleToggle();
        AW.Audio.updateEngine(false, 0);
        playerPos.x = activeVehicle.mesh.position.x + Math.cos(activeVehicle.heading) * 2.8;
        playerPos.z = activeVehicle.mesh.position.z - Math.sin(activeVehicle.heading) * 2.8;
        playerPos.y = AW.getTerrainHeight(playerPos.x, playerPos.z);
        activeVehicle.speed = 0;
        activeVehicle = null;
        currentRig.root.visible = true;
        ui.showToast('Exited Vehicle');
      } else {
        var near = getNearVehicle();
        if (near) {
          AW.Audio.playVehicleToggle();
          activeVehicle = near;
          currentRig.root.visible = false;
          ui.showToast('Driving ' + near.name);
        }
      }
    }

    function syncPropertyVisuals() {
      if (!world.propertyVisuals) return;
      (AW.PROPERTIES || []).forEach(function (prop) {
        var pv = world.propertyVisuals[prop.id];
        if (!pv) return;
        var owned = state.ownedProperties.indexOf(prop.id) !== -1;
        var tier = owned ? ((state.propertyTiers && state.propertyTiers[prop.id]) || 1) : 0;
        if (owned) {
          pv.signMat.color.setHex(0x2ee59d);
          pv.signMat.emissive.setHex(0x10b981);
          pv.trimMat.emissiveIntensity = 0.28 + tier * 0.22;
          pv.porchLightMat.emissiveIntensity = 1.25;
        } else {
          pv.signMat.color.setHex(0xffb800);
          pv.signMat.emissive.setHex(0xff9f1c);
          pv.trimMat.emissiveIntensity = 0.12;
          pv.porchLightMat.emissiveIntensity = 0.5;
        }
      });
    }
    syncPropertyVisuals();

    function getNearProperty() {
      var list = AW.PROPERTIES || [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) < 15.0) {
          return p;
        }
      }
      return null;
    }

    var gameApi = {
      getState: function () { return state; },
      getMissionCtrl: function () { return missionCtrl; },
      setPaused: function (p) {
        paused = !!p;
        if (paused) AW.Audio.updateEngine(false, 0);
      },
      selectCharacter: function (charId) {
        state.selectedCharacter = charId;
        rebuildPlayerRig();
        ui.updateStats(state);
        AW.saveState(state);
      },
      buyProperty: function (propId) {
        var prop = (AW.PROPERTIES || []).find(function (p) { return p.id === propId; });
        if (!prop) return;
        if (state.ownedProperties.indexOf(propId) !== -1) return;
        if (state.coins < prop.price) {
          ui.showToast('Need ' + (prop.price - state.coins) + ' more Coins!');
          return;
        }
        state.coins -= prop.price;
        state.ownedProperties.push(propId);
        state.propertyTiers[propId] = 1;
        AW.Audio.playLevelUp();
        grantProgress(0, 50);
        syncPropertyVisuals();
        AW.saveState(state);
        ui.showToast('OWNED: ' + prop.name + '! Earning +' + prop.rent + 'c / 20s');
      },
      upgradeProperty: function (propId) {
        var prop = (AW.PROPERTIES || []).find(function (p) { return p.id === propId; });
        if (!prop || state.ownedProperties.indexOf(propId) === -1) return;
        var tier = state.propertyTiers[propId] || 1;
        if (tier >= 3) return;
        var cost = Math.round(prop.price * 0.65 * tier);
        if (state.coins < cost) {
          ui.showToast('Need ' + (cost - state.coins) + ' more Coins to Upgrade!');
          return;
        }
        state.coins -= cost;
        state.propertyTiers[propId] = tier + 1;
        AW.Audio.playLevelUp();
        grantProgress(0, 65);
        syncPropertyVisuals();
        AW.saveState(state);
        ui.showToast(prop.name + ' Upgraded to Tier ' + (tier + 1) + '!');
      },
      collectRent: function () {
        if (state.pendingRent <= 0) return;
        var earned = state.pendingRent;
        state.pendingRent = 0;
        state.coins += earned;
        AW.Audio.playCoin();
        ui.updateStats(state);
        ui.showRewardPopup('RENT COLLECTED +' + earned + ' COINS');
        ui.showToast('Collected +' + earned + ' Coins from Real Estate!');
        AW.saveState(state);
      },
      visitProperty: function (propId) {
        var prop = (AW.PROPERTIES || []).find(function (p) { return p.id === propId; });
        if (!prop) return;
        if (activeVehicle) toggleVehicle();
        var tx = prop.x + Math.sin(prop.rotY) * 11.5;
        var tz = prop.z + Math.cos(prop.rotY) * 11.5;
        playerPos.set(tx, AW.getTerrainHeight(tx, tz) + 0.4, tz);
        playerHeading = prop.rotY + Math.PI;
        if (controls && controls.state) controls.state.camYaw = prop.rotY;
        playerVelY = 0;
        paused = false;
        ui.showToast('Welcome to ' + prop.name + ' — Walk straight inside!');
      },
      startMission: function (missionId) {
        var m = missionCtrl.start(missionId);
        if (m) {
          paused = false;
          ui.showToast('Mission Started: ' + m.title);
        }
      },
      abandonMission: function () {
        missionCtrl.abandon();
        ui.showToast('Mission Cancelled');
      },
      teleportTo: function (x, z, biomeName) {
        if (activeVehicle) toggleVehicle();
        playerPos.set(x, AW.getTerrainHeight(x, z) + 0.5, z);
        playerVelY = 0;
        paused = false;
        ui.showToast('Fast Travelled to ' + biomeName);
      },
      summonVehicle: function () {
        if (paused) return;
        if (activeVehicle) {
          toggleVehicle();
          return;
        }
        var nearest = vehicles[0];
        var minDist = Infinity;
        for (var vi = 0; vi < vehicles.length; vi++) {
          var d = playerPos.distanceTo(vehicles[vi].mesh.position);
          if (d < minDist) {
            minDist = d;
            nearest = vehicles[vi];
          }
        }
        if (nearest) {
          var sx = playerPos.x + Math.sin(playerHeading) * 4.5;
          var sz = playerPos.z + Math.cos(playerHeading) * 4.5;
          nearest.mesh.position.set(sx, AW.getTerrainHeight(sx, sz), sz);
          resolveWorldBoundsAndColliders(nearest.mesh.position, 2.2);
          nearest.mesh.position.y = Math.max(-0.2, AW.getTerrainHeight(nearest.mesh.position.x, nearest.mesh.position.z));
          nearest.speed = 0;
          nearest.heading = playerHeading;
          nearest.mesh.rotation.y = playerHeading;
          ui.showToast(nearest.name + ' arrived nearby!');
        }
      },
      updateSettings: function (patch) {
        Object.assign(state.settings, patch);
        applyGraphicsSettings(world);
        AW.Audio.setEnabled(state.settings.sound);
        AW.saveState(state);
      },
      resetProgress: function () {
        state = AW.defaultState();
        rebuildPlayerRig();
        syncPropertyVisuals();
        applyGraphicsSettings(world);
        ui.syncSettingsUI(state.settings);
        ui.updateStats(state);
        AW.saveState(state);
      },
      getMapSnapshot: function () {
        return {
          playerPos: playerPos,
          heading: activeVehicle ? activeVehicle.heading : playerHeading,
          vehicles: vehicles,
          collectibles: collectibles,
          targetPt: missionCtrl.getCurrentTarget()
        };
      }
    };

    ui = AW.createUI(gameApi);
    ui.syncSettingsUI(state.settings);
    ui.updateStats(state);

    controls = AW.createControls({
      onVehicleToggle: toggleVehicle,
      onCamReset: function () {
        controls.state.camYaw = activeVehicle ? activeVehicle.heading + Math.PI : playerHeading + Math.PI;
        controls.state.camPitch = 0.34;
      },
      onMapToggle: function () {
        document.getElementById('btn-hud-map').click();
      },
      onMenuToggle: function () {
        if (paused) {
          document.getElementById('btn-play').click();
        } else {
          document.getElementById('btn-hud-menu').click();
        }
      }
    });

    // Collision Resolver against City Skyscrapers & World Bounds
    function resolveWorldBoundsAndColliders(pos, radius) {
      var limit = AW.WORLD_HALF - 8;
      if (pos.x < -limit) pos.x = -limit;
      if (pos.x > limit) pos.x = limit;
      if (pos.z < -limit) pos.z = -limit;
      if (pos.z > limit) pos.z = limit;

      for (var i = 0; i < world.colliders.length; i++) {
        var b = world.colliders[i];
        if (pos.x + radius > b.minX && pos.x - radius < b.maxX && pos.z + radius > b.minZ && pos.z - radius < b.maxZ) {
          var dLeft = Math.abs((pos.x + radius) - b.minX);
          var dRight = Math.abs(b.maxX - (pos.x - radius));
          var dTop = Math.abs((pos.z + radius) - b.minZ);
          var dBot = Math.abs(b.maxZ - (pos.z - radius));
          var m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) pos.x = b.minX - radius;
          else if (m === dRight) pos.x = b.maxX + radius;
          else if (m === dTop) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }

    // Auto-save every 12 seconds
    setInterval(function () {
      state.playerPos = { x: Math.round(playerPos.x * 10) / 10, z: Math.round(playerPos.z * 10) / 10 };
      AW.saveState(state);
    }, 12000);

    // Expose lifecycle pause & Android back button hooks
    AW.onHostPause = function () {
      AW.Audio.updateEngine(false, 0);
      state.playerPos = { x: Math.round(playerPos.x * 10) / 10, z: Math.round(playerPos.z * 10) / 10 };
      AW.saveState(state);
    };

    AW.handleBack = function () {
      var openModals = document.querySelectorAll('.modal-backdrop:not(.hidden)');
      if (openModals.length > 0) {
        openModals.forEach(function (m) { m.classList.add('hidden'); });
        return true;
      }
      if (!paused) {
        document.getElementById('btn-hud-menu').click();
        return true;
      }
      return false;
    };

    // Hide loading screen and reveal Main Menu!
    document.getElementById('loading-bar').style.width = '100%';
    setTimeout(function () {
      document.getElementById('loading-screen').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
    }, 280);

    var lastTime = performance.now();
    var hudTimer = 0;
    var rentTimer = 0;
    var camTarget = new THREE.Vector3();
    var desiredCamPos = new THREE.Vector3();
    var weatherCycle = ['clear', 'cloudy', 'rain', 'storm'];
    var autoWeatherIdx = 0;
    var weatherTimer = 70;

    function animate(now) {
      requestAnimationFrame(animate);
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Update Day/Night Time & Dynamic Weather
      if (state.settings.timeMode === 'day') state.timeOfDay = 12.5;
      else if (state.settings.timeMode === 'night') state.timeOfDay = 23.0;
      else {
        var tSpeed = state.settings.timeMode === 'fast' ? 0.55 : 0.12;
        state.timeOfDay = (state.timeOfDay + dt * tSpeed) % 24;
      }

      var activeWeather = state.settings.weather || 'auto';
      if (activeWeather === 'auto') {
        if (!paused) {
          weatherTimer -= dt;
          if (weatherTimer <= 0) {
            autoWeatherIdx = (autoWeatherIdx + 1) % weatherCycle.length;
            weatherTimer = 60 + Math.random() * 35;
          }
        }
        activeWeather = weatherCycle[autoWeatherIdx];
      }

      AW.updateDayNight(world, scene, state.timeOfDay, playerPos, dt, activeWeather);

      var isNight = state.timeOfDay < 6.5 || state.timeOfDay > 18.2;
      for (var vhIdx = 0; vhIdx < vehicles.length; vhIdx++) {
        vehicles[vhIdx].headlightMat.emissiveIntensity = isNight ? 1.8 : 0.3;
      }

      if (paused) {
        // Cinematic slow orbit around player while in Main Menu
        var orbitAng = now * 0.00025;
        camera.position.set(
          playerPos.x + Math.sin(orbitAng) * 26,
          playerPos.y + 13,
          playerPos.z + Math.cos(orbitAng) * 26
        );
        camera.lookAt(playerPos.x, playerPos.y + 2.5, playerPos.z);
        renderer.render(scene, camera);
        return;
      }

      var input = controls.sampleInput(dt);
      var ch = AW.CHARACTERS.find(function (c) { return c.id === state.selectedCharacter; }) || AW.CHARACTERS[0];
      var speedBonus = ch.infinite ? (ch.speedMul + Math.min(0.8, (state.level - 1) * 0.02)) : ch.speedMul;
      var jumpBonus = ch.infinite ? (ch.jumpMul + Math.min(0.7, (state.level - 1) * 0.015)) : ch.jumpMul;

      var speedKmh = 0;

      if (activeVehicle) {
        // Vehicle Physics
        var throttle = -input.moveY; // up on joystick = forward
        var steer = -input.moveX;
        var boostMul = input.isRunning ? 1.35 : 1.0;

        if (input.jump) {
          // Handbrake
          activeVehicle.speed *= Math.pow(0.06, dt);
        } else if (Math.abs(throttle) > 0.05) {
          activeVehicle.speed += throttle * activeVehicle.accel * boostMul * dt;
        } else {
          activeVehicle.speed *= Math.pow(0.28, dt);
        }

        var top = activeVehicle.maxSpeed * boostMul;
        activeVehicle.speed = Math.max(-top * 0.45, Math.min(top, activeVehicle.speed));

        if (Math.abs(activeVehicle.speed) > 0.6) {
          var dirSign = activeVehicle.speed >= 0 ? 1 : -1;
          activeVehicle.heading += steer * activeVehicle.turnRate * dirSign * dt;
        }

        activeVehicle.mesh.position.x += Math.sin(activeVehicle.heading) * activeVehicle.speed * dt;
        activeVehicle.mesh.position.z += Math.cos(activeVehicle.heading) * activeVehicle.speed * dt;
        resolveWorldBoundsAndColliders(activeVehicle.mesh.position, 2.2);

        // Check Stunt Ramps
        var vhGround = Math.max(-0.2, AW.getTerrainHeight(activeVehicle.mesh.position.x, activeVehicle.mesh.position.z));
        if (world.ramps && Math.abs(activeVehicle.speed) > 18 && activeVehicle.mesh.position.y <= vhGround + 0.3) {
          for (var ri = 0; ri < world.ramps.length; ri++) {
            var rmp = world.ramps[ri];
            if (Math.hypot(activeVehicle.mesh.position.x - rmp.x, activeVehicle.mesh.position.z - rmp.z) < rmp.radius) {
              vehVelY = Math.min(22, Math.abs(activeVehicle.speed) * 0.42);
              AW.Audio.playJump();
              break;
            }
          }
        }

        vehVelY -= 30 * dt;
        activeVehicle.mesh.position.y += vehVelY * dt;
        if (activeVehicle.mesh.position.y <= vhGround) {
          if (vehAirTime > 0.75) {
            grantProgress(25, 40);
            ui.showRewardPopup('STUNT AIR +25 COINS • +40 XP');
          }
          activeVehicle.mesh.position.y = vhGround;
          vehVelY = 0;
          vehAirTime = 0;
        } else {
          vehAirTime += dt;
        }

        activeVehicle.mesh.rotation.y = activeVehicle.heading;
        if (activeVehicle.isBike) {
          activeVehicle.mesh.rotation.z = -steer * Math.min(0.38, Math.abs(activeVehicle.speed) * 0.008);
        }

        // Spin wheels & emit Nitro / Tire particles
        for (var w = 0; w < activeVehicle.wheels.length; w++) {
          activeVehicle.wheels[w].rotation.x += activeVehicle.speed * dt * 1.4;
        }
        if (Math.abs(activeVehicle.speed) > 12) {
          var backX = activeVehicle.mesh.position.x - Math.sin(activeVehicle.heading) * 2.1;
          var backZ = activeVehicle.mesh.position.z - Math.cos(activeVehicle.heading) * 2.1;
          var pCol = input.isRunning ? 0x00e5ff : 0xd6ccc2;
          emitParticle(backX, activeVehicle.mesh.position.y + 0.4, backZ, (Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2, pCol, input.isRunning ? 1.3 : 0.85, 0.35);
        }

        // Night Spotlight Beam
        if (isNight) {
          headSpot.intensity = 2.6;
          headSpot.position.set(
            activeVehicle.mesh.position.x + Math.sin(activeVehicle.heading) * 2.2,
            activeVehicle.mesh.position.y + 1.4,
            activeVehicle.mesh.position.z + Math.cos(activeVehicle.heading) * 2.2
          );
          headSpot.target.position.set(
            activeVehicle.mesh.position.x + Math.sin(activeVehicle.heading) * 28,
            activeVehicle.mesh.position.y + 0.2,
            activeVehicle.mesh.position.z + Math.cos(activeVehicle.heading) * 28
          );
          headSpot.target.updateMatrixWorld();
        } else {
          headSpot.intensity = 0;
        }

        playerPos.copy(activeVehicle.mesh.position);
        speedKmh = Math.abs(activeVehicle.speed) * 2.3;
        AW.Audio.updateEngine(true, activeVehicle.speed / activeVehicle.maxSpeed);

        // Smooth camera gentle follow behind vehicle
        var camDelta = ((activeVehicle.heading + Math.PI) - controls.state.camYaw);
        while (camDelta > Math.PI) camDelta -= Math.PI * 2;
        while (camDelta < -Math.PI) camDelta += Math.PI * 2;
        if (Math.abs(activeVehicle.speed) > 4 && Math.abs(steer) < 0.2) {
          controls.state.camYaw += camDelta * dt * 0.85;
        }
      } else {
        // On-Foot Walking, Running & Jumping
        headSpot.intensity = 0;
        AW.Audio.updateEngine(false, 0);
        var moveLen = Math.hypot(input.moveX, input.moveY);
        var horizSpeed = 0;

        if (moveLen > 0.08) {
          var camForwardX = -Math.sin(controls.state.camYaw);
          var camForwardZ = -Math.cos(controls.state.camYaw);
          var camRightX = Math.cos(controls.state.camYaw);
          var camRightZ = -Math.sin(controls.state.camYaw);

          var dirX = camRightX * input.moveX + camForwardX * (-input.moveY);
          var dirZ = camRightZ * input.moveX + camForwardZ * (-input.moveY);
          var norm = Math.hypot(dirX, dirZ) || 1;
          dirX /= norm;
          dirZ /= norm;

          var baseSpd = (input.isRunning ? 21.5 : 11.5) * speedBonus;
          horizSpeed = baseSpd * Math.min(1, moveLen);
          playerPos.x += dirX * horizSpeed * dt;
          playerPos.z += dirZ * horizSpeed * dt;
          resolveWorldBoundsAndColliders(playerPos, 0.75);

          playerHeading = Math.atan2(dirX, dirZ);

          if (input.isRunning && isGrounded && Math.random() < 0.35) {
            emitParticle(playerPos.x, playerPos.y + 0.2, playerPos.z, (Math.random() - 0.5) * 1.5, 1.0, (Math.random() - 0.5) * 1.5, 0xcbd5e1, 0.65, 0.32);
          }
        }

        if (input.jump && isGrounded) {
          playerVelY = 14.2 * jumpBonus;
          isGrounded = false;
          AW.Audio.playJump();
        }

        playerVelY -= 32 * dt;
        playerPos.y += playerVelY * dt;
        var groundY = Math.max(-0.25, AW.getTerrainHeight(playerPos.x, playerPos.z));
        if (playerPos.y <= groundY) {
          playerPos.y = groundY;
          playerVelY = 0;
          isGrounded = true;
        }

        currentRig.root.position.copy(playerPos);
        currentRig.root.rotation.y = playerHeading;
        AW.animateCharacter(currentRig, horizSpeed, isGrounded, dt);
      }

      // Update Ground Contact Shadow & 3D Mission Arrow
      var shadowGnd = Math.max(-0.2, AW.getTerrainHeight(playerPos.x, playerPos.z));
      contactShadow.position.set(playerPos.x, shadowGnd + 0.06, playerPos.z);
      contactShadow.scale.setScalar(activeVehicle ? 2.1 : 1.0);

      var mTarget = missionCtrl.getCurrentTarget();
      if (mTarget) {
        navArrowGroup.visible = true;
        navArrowGroup.position.set(playerPos.x, playerPos.y + (activeVehicle ? 2.8 : 3.2), playerPos.z);
        navArrowGroup.lookAt(mTarget.x, navArrowGroup.position.y, mTarget.z);
      } else {
        navArrowGroup.visible = false;
      }

      // Simulate Particles
      for (var pIdx = 0; pIdx < particles.length; pIdx++) {
        var pt = particles[pIdx];
        if (!pt.mesh.visible) continue;
        pt.life -= dt;
        if (pt.life <= 0) {
          pt.mesh.visible = false;
          continue;
        }
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.mat.opacity = (pt.life / pt.maxLife) * 0.85;
      }

      // Collectibles spin & magnetic pickup
      for (var ci = 0; ci < collectibles.length; ci++) {
        var col = collectibles[ci];
        if (col.collected) {
          col.respawnTimer -= dt;
          if (col.respawnTimer <= 0) {
            col.collected = false;
            col.mesh.visible = true;
          }
          continue;
        }
        col.mesh.rotation.y += dt * 2.6;
        col.mesh.position.y = col.baseY + Math.sin(now * 0.004 + ci) * 0.25;
        if (playerPos.distanceTo(col.mesh.position) < 3.4) {
          col.collected = true;
          col.mesh.visible = false;
          col.respawnTimer = 45;
          AW.Audio.playCoin();
          grantProgress(col.value, col.xp);
          ui.showRewardPopup('+' + col.value + ' COINS • +' + col.xp + ' XP');
        }
      }

      // Mission Beacons & Active Mission Check
      if (!missionCtrl.active) {
        for (var sp = 0; sp < missionCtrl.startPads.length; sp++) {
          var pad = missionCtrl.startPads[sp];
          if (Math.hypot(playerPos.x - pad.x, playerPos.z - pad.z) < 3.2) {
            gameApi.startMission(pad.mission.id);
            break;
          }
        }
      } else {
        missionCtrl.update(
          dt,
          playerPos,
          function onComplete(done) {
            AW.Audio.playMissionComplete();
            if (state.completedMissions.indexOf(done.id) === -1) {
              state.completedMissions.push(done.id);
            }
            grantProgress(done.rewardCoins, done.rewardXp);
            ui.showToast('MISSION COMPLETE! +' + done.rewardCoins + ' COINS • +' + done.rewardXp + ' XP');
            AW.saveState(state);
          },
          function onFail(failed) {
            ui.showToast('Time Up! Retry ' + failed.title);
          },
          function onStep() {
            AW.Audio.playCoin();
          }
        );
      }

      // Biome Discovery Check
      var biome = AW.getBiomeAt(playerPos.x, playerPos.z);
      if (state.discoveredBiomes.indexOf(biome.id) === -1) {
        state.discoveredBiomes.push(biome.id);
        grantProgress(50, 75);
        ui.showToast('DISCOVERED ' + biome.name.toUpperCase() + '! +75 XP');
      }

      // Smooth 3rd-Person Follow Camera with Terrain Protection
      var camDist = activeVehicle ? 13.5 : 9.5;
      var yaw = controls.state.camYaw;
      var pitch = controls.state.camPitch;
      var horizDist = Math.cos(pitch) * camDist;
      desiredCamPos.set(
        playerPos.x + Math.sin(yaw) * horizDist,
        playerPos.y + 2.2 + Math.sin(pitch) * camDist,
        playerPos.z + Math.cos(yaw) * horizDist
      );
      var camGround = AW.getTerrainHeight(desiredCamPos.x, desiredCamPos.z) + 1.4;
      if (desiredCamPos.y < camGround) desiredCamPos.y = camGround;

      camera.position.lerp(desiredCamPos, Math.min(1, dt * 10));
      camTarget.set(playerPos.x, playerPos.y + (activeVehicle ? 1.8 : 2.1), playerPos.z);
      camera.lookAt(camTarget);

      renderer.render(scene, camera);

      // Passive Real Estate Rent Accrual every 20 seconds
      if (state.ownedProperties.length > 0) {
        rentTimer += dt;
        if (rentTimer >= 20) {
          rentTimer = 0;
          var earnedCycle = 0;
          (AW.PROPERTIES || []).forEach(function (p) {
            if (state.ownedProperties.indexOf(p.id) !== -1) {
              earnedCycle += p.rent * ((state.propertyTiers && state.propertyTiers[p.id]) || 1);
            }
          });
          if (earnedCycle > 0) {
            state.pendingRent = Math.min(3000, state.pendingRent + earnedCycle);
            ui.refreshRealEstateIfOpen();
          }
        }
      }

      // Throttled HUD & Minimap (~15fps)
      hudTimer += dt;
      if (hudTimer >= 0.066) {
        hudTimer = 0;
        ui.updateHUDFrame(
          biome.name,
          state.timeOfDay,
          speedKmh,
          !!activeVehicle,
          getNearVehicle(),
          missionCtrl,
          playerPos,
          activeVehicle ? activeVehicle.heading : playerHeading,
          vehicles,
          collectibles,
          activeWeather,
          getNearProperty()
        );
      }
    }

    requestAnimationFrame(animate);
  };
})();
