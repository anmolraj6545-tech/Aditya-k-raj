(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  AW.MISSIONS = [
    {
      id: 'city_neon_sprint',
      title: 'City Neon Sprint',
      type: 'race',
      biome: 'Modern City',
      timeLimit: 75,
      rewardCoins: 180,
      rewardXp: 140,
      desc: 'Race through 5 downtown avenues and beat the clock.',
      points: [
        { x: 0, z: 75 },
        { x: 95, z: 75 },
        { x: 95, z: -95 },
        { x: -95, z: -95 },
        { x: 0, z: 0 }
      ]
    },
    {
      id: 'jungle_supply_drop',
      title: 'Jungle River Courier',
      type: 'delivery',
      biome: 'Green Jungle',
      timeLimit: 90,
      rewardCoins: 240,
      rewardXp: 190,
      desc: 'Collect supply crate at City East Gate and deliver across the Jungle Bridge.',
      points: [
        { x: 110, z: 0 },
        { x: 225, z: -15 },
        { x: 225, z: -135 }
      ]
    },
    {
      id: 'coastal_highway_gp',
      title: 'Ocean Pier Grand Prix',
      type: 'race',
      biome: 'Beach & Ocean',
      timeLimit: 85,
      rewardCoins: 280,
      rewardXp: 230,
      desc: 'Blast south from the plaza to the golden coastline and onto the Ocean Pier.',
      points: [
        { x: 0, z: 120 },
        { x: 0, z: 225 },
        { x: 25, z: 265 },
        { x: 25, z: 325 }
      ]
    },
    {
      id: 'desert_dune_dash',
      title: 'Desert Canyon Rally',
      type: 'race',
      biome: 'Desert Mountains',
      timeLimit: 95,
      rewardCoins: 320,
      rewardXp: 270,
      desc: 'Speed west along the desert highway and weave past the sandstone mesas.',
      points: [
        { x: -165, z: 0 },
        { x: -260, z: -30 },
        { x: -340, z: 30 },
        { x: -245, z: 135 }
      ]
    },
    {
      id: 'temple_relic_express',
      title: 'Ancient Relic Delivery',
      type: 'delivery',
      biome: 'Ancient Temple',
      timeLimit: 100,
      rewardCoins: 380,
      rewardXp: 340,
      desc: 'Carry the golden artifact from the Beach Shore up to the Ancient Temple summit.',
      points: [
        { x: 115, z: 215 },
        { x: 205, z: 165 },
        { x: 245, z: 155 }
      ]
    },
    {
      id: 'alpine_ridge_rally',
      title: 'Snow Peak Expedition',
      type: 'race',
      biome: 'Snow Mountains',
      timeLimit: 110,
      rewardCoins: 460,
      rewardXp: 420,
      desc: 'Climb the northern mountain pass through falling snow to the Alpine Ridge.',
      points: [
        { x: -45, z: -150 },
        { x: -45, z: -240 },
        { x: 45, z: -305 },
        { x: -115, z: -320 }
      ]
    }
  ];

  AW.spawnCollectibles = function (scene) {
    var items = [];
    var coinGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.16, 14);
    coinGeo.rotateX(Math.PI / 2);
    var coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2
    });

    var gemGeo = new THREE.OctahedronGeometry(0.95, 0);
    var gemMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b4d8,
      emissiveIntensity: 0.65,
      metalness: 0.7,
      roughness: 0.15
    });

    // Ring of coins in City + trails into all 6 biomes
    var spots = [];
    for (var a = 0; a < 16; a++) {
      var ang = (a / 16) * Math.PI * 2;
      spots.push({ x: Math.cos(ang) * 28, z: Math.sin(ang) * 28, gem: a % 4 === 0 });
    }
    // Roads & Biome trails
    for (var r = -320; r <= 320; r += 38) {
      if (Math.abs(r) > 20) {
        spots.push({ x: r, z: 0, gem: false });
        spots.push({ x: 0, z: r, gem: false });
      }
    }
    // Jungle bridge & riverbanks
    [[195, -20], [225, -45], [225, -75], [225, -110], [265, -125], [305, -40]].forEach(function (p, i) {
      spots.push({ x: p[0], z: p[1], gem: i === 2 || i === 5 });
    });
    // Snow peaks
    [[-45, -210], [-45, -270], [-90, -310], [45, -295], [110, -260]].forEach(function (p, i) {
      spots.push({ x: p[0], z: p[1], gem: i % 2 === 1 });
    });
    // Desert dunes
    [[-210, 45], [-265, -55], [-310, 40], [-290, 120], [-235, -120]].forEach(function (p, i) {
      spots.push({ x: p[0], z: p[1], gem: i === 2 });
    });
    // Beach & Pier
    [[25, 255], [25, 285], [25, 315], [-60, 240], [95, 240]].forEach(function (p, i) {
      spots.push({ x: p[0], z: p[1], gem: i === 2 });
    });
    // Ancient Temple summit & courtyard
    [[245, 155], [225, 155], [265, 155], [245, 135], [245, 175]].forEach(function (p, i) {
      spots.push({ x: p[0], z: p[1], gem: i === 0 });
    });

    spots.forEach(function (sp, idx) {
      var y = AW.getTerrainHeight(sp.x, sp.z) + 1.45;
      var mesh = new THREE.Mesh(sp.gem ? gemGeo : coinGeo, sp.gem ? gemMat : coinMat);
      mesh.position.set(sp.x, y, sp.z);
      mesh.rotation.y = idx * 0.4;
      scene.add(mesh);
      items.push({
        mesh: mesh,
        baseY: y,
        isGem: !!sp.gem,
        value: sp.gem ? 35 : 10,
        xp: sp.gem ? 55 : 15,
        collected: false,
        respawnTimer: 0
      });
    });

    return items;
  };

  AW.createMissionController = function (scene) {
    // Glowing 3D target beacon ring + vertical light beam
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.32, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb800 })
    );
    ring.rotation.x = Math.PI / 2;

    var beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.8, 38, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide
      })
    );
    beam.position.y = 19;

    var marker = new THREE.Group();
    marker.add(ring, beam);
    marker.visible = false;
    scene.add(marker);

    // World Mission Start Beacons
    var startPads = [];
    var padGeo = new THREE.CylinderGeometry(2.8, 3.2, 0.35, 20);
    var padMat = new THREE.MeshBasicMaterial({ color: 0x2ee59d, transparent: true, opacity: 0.75 });
    AW.MISSIONS.forEach(function (m) {
      var p0 = m.points[0];
      var py = AW.getTerrainHeight(p0.x, p0.z);
      var pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(p0.x, py + 0.2, p0.z);
      scene.add(pad);
      startPads.push({ mission: m, mesh: pad, x: p0.x, z: p0.z });
    });

    return {
      active: null,
      stepIndex: 0,
      timeLeft: 0,
      marker: marker,
      ring: ring,
      startPads: startPads,
      start: function (missionId) {
        var found = AW.MISSIONS.find(function (m) { return m.id === missionId; });
        if (!found) return null;
        this.active = found;
        this.stepIndex = 0;
        this.timeLeft = found.timeLimit;
        this.updateMarkerPos();
        marker.visible = true;
        return found;
      },
      abandon: function () {
        this.active = null;
        marker.visible = false;
      },
      updateMarkerPos: function () {
        if (!this.active) return;
        var pt = this.active.points[this.stepIndex];
        var y = AW.getTerrainHeight(pt.x, pt.z);
        marker.position.set(pt.x, y + 0.6, pt.z);
      },
      getCurrentTarget: function () {
        if (!this.active) return null;
        return this.active.points[this.stepIndex];
      },
      update: function (dt, playerPos, onComplete, onFail, onStep) {
        if (!this.active) return;
        this.timeLeft -= dt;
        ring.rotation.z += dt * 2.5;
        if (this.timeLeft <= 0) {
          var failed = this.active;
          this.abandon();
          if (onFail) onFail(failed);
          return;
        }
        var pt = this.active.points[this.stepIndex];
        var dist = Math.hypot(playerPos.x - pt.x, playerPos.z - pt.z);
        if (dist < 6.2) {
          this.stepIndex += 1;
          if (this.stepIndex >= this.active.points.length) {
            var done = this.active;
            this.abandon();
            if (onComplete) onComplete(done);
          } else {
            this.updateMarkerPos();
            if (onStep) onStep(this.active, this.stepIndex);
          }
        }
      }
    };
  };
})();
