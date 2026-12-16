(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  var VEHICLE_TEMPLATES = [
    {
      type: 'car',
      name: 'Solaris GT',
      color: 0x00b4d8,
      accent: 0xffb800,
      maxSpeed: 56,
      accel: 36,
      turnRate: 2.35,
      spawns: [{ x: 14, z: 24 }, { x: 18, z: 222 }, { x: -120, z: 12 }]
    },
    {
      type: 'suv',
      name: 'Vortex 4x4',
      color: 0x2ec4b6,
      accent: 0x1b263b,
      maxSpeed: 48,
      accel: 30,
      turnRate: 2.15,
      spawns: [{ x: 165, z: -12 }, { x: -215, z: 14 }, { x: -45, z: -195 }]
    },
    {
      type: 'bike',
      name: 'ThunderBolt R1',
      color: 0xff4d6d,
      accent: 0xf8f9fa,
      maxSpeed: 64,
      accel: 44,
      turnRate: 2.95,
      spawns: [{ x: -14, z: 18 }, { x: 205, z: 145 }]
    },
    {
      type: 'dirtbike',
      name: 'TrailRunner MX',
      color: 0xff9f1c,
      accent: 0x111827,
      maxSpeed: 54,
      accel: 40,
      turnRate: 3.1,
      spawns: [{ x: 225, z: -42 }, { x: -260, z: -30 }]
    }
  ];

  function createWheel(radius, width) {
    var w = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 24),
      new THREE.MeshStandardMaterial({ color: 0x12151c, roughness: 0.78, metalness: 0.08 })
    );
    w.rotation.z = Math.PI / 2;
    w.castShadow = true;

    var rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.04, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16, envMapIntensity: 1.55 })
    );
    var spoke1 = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.15, 0.06, width + 0.06), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 }));
    var spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, radius * 1.15, width + 0.06), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 }));
    var hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.25 })
    );
    w.add(rim, spoke1, spoke2, hub);
    return w;
  }

  function buildVehicleMesh(tpl) {
    var group = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({
      color: tpl.color,
      roughness: 0.14,
      metalness: 0.75,
      envMapIntensity: 1.7
    });
    var trimMat = new THREE.MeshStandardMaterial({
      color: tpl.accent,
      roughness: 0.25,
      metalness: 0.65,
      envMapIntensity: 1.4
    });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.52, metalness: 0.24 });
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0x67c7eb,
      roughness: 0.05,
      metalness: 0.94,
      transparent: true,
      opacity: 0.76,
      envMapIntensity: 1.85
    });
    var headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffe066,
      emissiveIntensity: 0.45
    });
    var tailMat = new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      emissive: 0xff0033,
      emissiveIntensity: 0.65
    });

    var wheels = [];
    var isBike = tpl.type === 'bike' || tpl.type === 'dirtbike';

    if (!isBike) {
      var isSuv = tpl.type === 'suv';
      var chH = isSuv ? 0.88 : 0.62;
      var chY = isSuv ? 0.92 : 0.68;

      // Lower chassis + sculpted sloped hood + side skirts
      var chassis = new THREE.Mesh(new THREE.BoxGeometry(2.34, chH, 4.75), bodyMat);
      chassis.position.y = chY;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      group.add(chassis);

      var sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 3.1), darkMat);
      sideSkirt.position.set(0, chY - chH / 2 + 0.06, 0);
      group.add(sideSkirt);

      var hood = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.18, 1.55), bodyMat);
      hood.position.set(0, chY + chH / 2 + 0.02, 1.48);
      hood.rotation.x = 0.09;
      group.add(hood);

      // Front Grille, License Plate & Bumpers
      var grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.12), darkMat);
      grille.position.set(0, chY - 0.08, 2.38);
      group.add(grille);

      var plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      var rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.08), plateMat);
      rearPlate.position.set(0, chY - 0.14, -2.39);
      group.add(rearPlate);

      var frontLip = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 0.32), darkMat);
      frontLip.position.set(0, chY - chH / 2 + 0.05, 2.3);
      group.add(frontLip);

      // Glass Cabin + Pillars + Roof + Side Mirrors
      var cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.98, isSuv ? 0.78 : 0.58, isSuv ? 2.65 : 2.2),
        glassMat
      );
      cabin.position.set(0, chY + chH / 2 + 0.28, isSuv ? -0.22 : -0.25);
      cabin.castShadow = true;
      group.add(cabin);

      var roof = new THREE.Mesh(
        new THREE.BoxGeometry(1.92, 0.12, isSuv ? 2.45 : 1.9),
        bodyMat
      );
      roof.position.set(0, chY + chH / 2 + (isSuv ? 0.68 : 0.58), isSuv ? -0.22 : -0.25);
      group.add(roof);

      [-1.12, 1.12].forEach(function (mx) {
        var mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.28), bodyMat);
        mirror.position.set(mx, chY + chH / 2 + 0.12, 0.68);
        group.add(mirror);
      });

      // Sports Spoiler or SUV Roof Rack
      if (!isSuv) {
        var spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 0.38), trimMat);
        spoilerWing.position.set(0, chY + chH / 2 + 0.26, -2.18);
        group.add(spoilerWing);
      } else {
        var rack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 2.0), darkMat);
        rack.position.set(0, chY + chH / 2 + 0.78, -0.25);
        group.add(rack);
      }

      // Headlights, Taillights & Dual Exhausts
      [-0.78, 0.78].forEach(function (lx) {
        var hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), headlightMat);
        hl.position.set(lx, chY + 0.08, 2.38);
        group.add(hl);
        var tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.1), tailMat);
        tl.position.set(lx, chY + 0.1, -2.38);
        group.add(tl);
        var ex = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10), trimMat);
        ex.rotation.x = Math.PI / 2;
        ex.position.set(lx * 0.75, chY - chH / 2 + 0.08, -2.42);
        group.add(ex);
      });

      var wR = isSuv ? 0.56 : 0.45;
      var wPos = [[-1.18, wR, 1.48], [1.18, wR, 1.48], [-1.18, wR, -1.48], [1.18, wR, -1.48]];
      wPos.forEach(function (wp) {
        var wh = createWheel(wR, 0.36);
        wh.position.set(wp[0], wp[1], wp[2]);
        group.add(wh);
        wheels.push(wh);
      });
    } else {
      // Aerodynamic Superbike / Dirtbike
      var tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 14), bodyMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, 0.98, 0.15);
      tank.castShadow = true;
      group.add(tank);

      var fairing = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 12), bodyMat);
      fairing.rotation.x = Math.PI / 2.2;
      fairing.position.set(0, 1.02, 0.78);
      group.add(fairing);

      var windshield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.08), glassMat);
      windshield.rotation.x = -0.6;
      windshield.position.set(0, 1.28, 0.72);
      group.add(windshield);

      var seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.78), darkMat);
      seat.position.set(0, 1.05, -0.35);
      group.add(seat);

      var fork = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.96, 10), trimMat);
      fork.position.set(0, 0.96, 0.76);
      fork.rotation.x = -0.35;
      group.add(fork);

      var handle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.1), darkMat);
      handle.position.set(0, 1.32, 0.54);
      group.add(handle);

      var bHl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), headlightMat);
      bHl.position.set(0, 1.04, 1.06);
      group.add(bHl);

      var bTl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.1), tailMat);
      bTl.position.set(0, 0.94, -0.92);
      group.add(bTl);

      var fw = createWheel(0.46, 0.24);
      fw.position.set(0, 0.46, 0.98);
      var rw = createWheel(0.46, 0.28);
      rw.position.set(0, 0.46, -0.88);
      group.add(fw, rw);
      wheels.push(fw, rw);
    }

    return {
      mesh: group,
      wheels: wheels,
      headlightMat: headlightMat
    };
  }

  AW.spawnVehicles = function (scene) {
    var list = [];
    VEHICLE_TEMPLATES.forEach(function (tpl) {
      tpl.spawns.forEach(function (sp, idx) {
        var built = buildVehicleMesh(tpl);
        var y = AW.getTerrainHeight(sp.x, sp.z);
        built.mesh.position.set(sp.x, y, sp.z);
        built.mesh.rotation.y = (idx * 1.1) % (Math.PI * 2);
        scene.add(built.mesh);

        list.push({
          id: tpl.name + '_' + idx,
          name: tpl.name,
          type: tpl.type,
          isBike: tpl.type === 'bike' || tpl.type === 'dirtbike',
          maxSpeed: tpl.maxSpeed,
          accel: tpl.accel,
          turnRate: tpl.turnRate,
          mesh: built.mesh,
          wheels: built.wheels,
          headlightMat: built.headlightMat,
          speed: 0,
          heading: built.mesh.rotation.y
        });
      });
    });
    return list;
  };
})();
