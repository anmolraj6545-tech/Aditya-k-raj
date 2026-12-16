(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  function makeCapsule(r, len, capSegs, radSegs) {
    if (THREE.CapsuleGeometry) {
      return new THREE.CapsuleGeometry(r, len, capSegs || 8, radSegs || 20);
    }
    return new THREE.CylinderGeometry(r, r * 0.92, len + r * 2, radSegs || 20);
  }

  function createSkinFaceTexture(baseHex) {
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    var ctx = c.getContext('2d');
    var base = new THREE.Color(baseHex);
    ctx.fillStyle = '#' + base.getHexString();
    ctx.fillRect(0, 0, 256, 256);
    // Warm cheek & nose subsurface flush
    var blush = ctx.createRadialGradient(128, 138, 10, 128, 138, 95);
    blush.addColorStop(0, 'rgba(215, 110, 95, 0.22)');
    blush.addColorStop(1, 'rgba(215, 110, 95, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(60,30,15,0.03)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  AW.buildCharacterMesh = function (charDef, textures) {
    var root = new THREE.Group();
    var fabricBump = textures && textures.fabricBump ? textures.fabricBump : null;

    // Realistic Fabric, Denim, Leather & Skin PBR Materials
    var jacketMat = new THREE.MeshStandardMaterial({
      color: charDef.primaryColor,
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: charDef.id === 'anmol' || charDef.infinite ? 0.28 : 0.62,
      metalness: charDef.id === 'anmol' || charDef.infinite ? 0.58 : 0.08,
      emissive: charDef.infinite ? new THREE.Color(0x00b4d8) : new THREE.Color(0x000000),
      emissiveIntensity: charDef.infinite ? 0.24 : 0,
      envMapIntensity: 1.15
    });

    var trimMat = new THREE.MeshStandardMaterial({
      color: charDef.secondaryColor,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.32,
      metalness: 0.45,
      envMapIntensity: 1.25
    });

    var skinMat = new THREE.MeshStandardMaterial({
      map: createSkinFaceTexture(charDef.skinColor),
      roughness: 0.52,
      metalness: 0.02,
      envMapIntensity: 0.45
    });

    var hairMat = new THREE.MeshStandardMaterial({
      color: charDef.hairColor,
      bumpMap: fabricBump,
      bumpScale: 0.018,
      roughness: 0.76,
      metalness: 0.05
    });

    var pantsMat = new THREE.MeshStandardMaterial({
      color: 0x1e2638,
      bumpMap: fabricBump,
      bumpScale: 0.022,
      roughness: 0.82,
      metalness: 0.04
    });

    var beltMat = new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.36,
      metalness: 0.2
    });

    var shoeMat = new THREE.MeshStandardMaterial({
      color: 0xe9eef5,
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.48,
      metalness: 0.06
    });

    var soleMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88
    });

    // Upper body pivot for natural human spine motion & breathing
    var upperBody = new THREE.Group();
    upperBody.position.y = 0.98;
    root.add(upperBody);

    // Pelvis & Leather Belt
    var pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.245, 0.2, 20), pantsMat);
    pelvis.position.y = 0.02;
    pelvis.scale.set(1.12, 1, 0.78);
    pelvis.castShadow = true;
    upperBody.add(pelvis);

    var belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.065, 20), beltMat);
    belt.position.y = 0.11;
    belt.scale.set(1.13, 1, 0.8);
    upperBody.add(belt);

    var buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.072, 0.035), trimMat);
    buckle.position.set(0, 0.11, 0.22);
    upperBody.add(buckle);

    // Sculpted Athletic Torso & Jacket Collar
    var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.25, 0.62, 24), jacketMat);
    torso.position.y = 0.45;
    torso.scale.set(1.12, 1, 0.76);
    torso.castShadow = true;
    upperBody.add(torso);

    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.042, 12, 24), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.76;
    upperBody.add(collar);

    var chestZipper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.03), trimMat);
    chestZipper.position.set(0, 0.45, 0.238);
    upperBody.add(chestZipper);

    [-0.33, 0.33].forEach(function (sx) {
      var sh = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 16), jacketMat);
      sh.position.set(sx, 0.68, 0);
      sh.castShadow = true;
      upperBody.add(sh);
    });

    // Explorer Pack
    var pack = new THREE.Mesh(makeCapsule(0.125, 0.26, 6, 16), trimMat);
    pack.position.set(0, 0.47, -0.23);
    pack.scale.set(1.25, 1, 0.66);
    pack.castShadow = true;
    upperBody.add(pack);

    // Neck
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.16, 16), skinMat);
    neck.position.y = 0.82;
    upperBody.add(neck);

    // Realistic Human Head with Eyes, Eyelids (Blinking), Mouth Expression, Nose & Layered Hair
    var headGroup = new THREE.Group();
    headGroup.position.y = 1.05;
    upperBody.add(headGroup);

    var cranium = new THREE.Mesh(new THREE.SphereGeometry(0.215, 28, 22), skinMat);
    cranium.scale.set(0.9, 1.08, 0.96);
    cranium.castShadow = true;
    headGroup.add(cranium);

    var jaw = new THREE.Mesh(new THREE.SphereGeometry(0.158, 20, 16), skinMat);
    jaw.position.set(0, -0.075, 0.032);
    jaw.scale.set(0.9, 0.88, 0.94);
    headGroup.add(jaw);

    var nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 10), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, -0.008, 0.205);
    headGroup.add(nose);

    // Subtle natural calm smile mouth
    var mouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.009, 6, 14, Math.PI * 0.72),
      new THREE.MeshStandardMaterial({ color: 0x9b5a4d, roughness: 0.6 })
    );
    mouth.position.set(0, -0.075, 0.182);
    mouth.rotation.z = Math.PI * 1.14;
    headGroup.add(mouth);

    [-0.195, 0.195].forEach(function (ex) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), skinMat);
      ear.scale.set(0.5, 1.1, 0.78);
      ear.position.set(ex, -0.01, 0);
      headGroup.add(ear);
    });

    // Natural Layered Hair + Front Waves
    var hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.228, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hairCrown.position.y = 0.032;
    hairCrown.scale.set(0.94, 1.06, 1.01);
    hairCrown.castShadow = true;
    headGroup.add(hairCrown);

    var hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), hairMat);
    hairBack.position.set(0, -0.01, -0.07);
    hairBack.scale.set(0.95, 0.9, 0.85);
    headGroup.add(hairBack);

    var hairBangs = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.205, 0.07, 16, 1, true, -0.9, 1.8), hairMat);
    hairBangs.position.set(0, 0.135, 0.045);
    hairBangs.rotation.x = 0.28;
    headGroup.add(hairBangs);

    // Realistic Eyes with Sclera, Colored Iris, Pupil, Catchlight & Blinking Eyelids
    var eyelids = [];
    if (charDef.id === 'anmol' || charDef.infinite) {
      var visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.205, 0.205, 0.082, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        new THREE.MeshStandardMaterial({
          color: 0x00e5ff,
          emissive: 0x00e5ff,
          emissiveIntensity: 0.75,
          roughness: 0.08,
          metalness: 0.92,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide
        })
      );
      visor.position.set(0, 0.022, 0.02);
      headGroup.add(visor);
    } else {
      var scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
      var irisMat = new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.3 });
      var pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0d14 });
      var catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      [-0.072, 0.072].forEach(function (ox) {
        var eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), scleraMat);
        eye.position.set(ox, 0.024, 0.186);
        eye.scale.set(1.12, 0.78, 0.55);

        var iris = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), irisMat);
        iris.position.set(ox, 0.024, 0.197);
        iris.scale.set(1, 1, 0.55);

        var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), pupilMat);
        pupil.position.set(ox, 0.024, 0.203);

        var catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), catchMat);
        catchLight.position.set(ox + 0.006, 0.029, 0.207);

        var brow = new THREE.Mesh(makeCapsule(0.008, 0.052, 4, 8), hairMat);
        brow.rotation.z = Math.PI / 2;
        brow.position.set(ox, 0.066, 0.188);

        var lid = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.03), skinMat);
        lid.position.set(ox, 0.035, 0.188);
        lid.scale.y = 0.05;
        eyelids.push(lid);

        headGroup.add(eye, iris, pupil, catchLight, brow, lid);
      });
    }

    // Articulated Arms
    function buildArm(side) {
      var shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.38, 0.66, 0);

      var upperArm = new THREE.Mesh(makeCapsule(0.088, 0.24, 6, 16), jacketMat);
      upperArm.position.y = -0.17;
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      var elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.34;
      shoulderPivot.add(elbowPivot);

      var foreArm = new THREE.Mesh(makeCapsule(0.072, 0.22, 6, 16), skinMat);
      foreArm.position.y = -0.15;
      foreArm.castShadow = true;
      elbowPivot.add(foreArm);

      var wristWatch = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.036, 14), trimMat);
      wristWatch.position.y = -0.25;
      elbowPivot.add(wristWatch);

      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), skinMat);
      hand.position.y = -0.32;
      hand.scale.set(0.82, 1.15, 0.88);
      elbowPivot.add(hand);

      return { shoulder: shoulderPivot, elbow: elbowPivot };
    }

    var leftArm = buildArm(-1);
    var rightArm = buildArm(1);
    upperBody.add(leftArm.shoulder, rightArm.shoulder);

    // Articulated Legs
    function buildLeg(side) {
      var hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.165, 0.96, 0);

      var thigh = new THREE.Mesh(makeCapsule(0.11, 0.28, 6, 16), pantsMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      var kneePivot = new THREE.Group();
      kneePivot.position.y = -0.45;
      hipPivot.add(kneePivot);

      var shin = new THREE.Mesh(makeCapsule(0.086, 0.28, 6, 16), pantsMat);
      shin.position.y = -0.22;
      shin.castShadow = true;
      kneePivot.add(shin);

      var sneaker = new THREE.Mesh(makeCapsule(0.09, 0.16, 6, 14), shoeMat);
      sneaker.rotation.x = Math.PI / 2;
      sneaker.position.set(0, -0.45, 0.055);
      sneaker.castShadow = true;
      kneePivot.add(sneaker);

      var sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.33), soleMat);
      sole.position.set(0, -0.495, 0.055);
      kneePivot.add(sole);

      return { hip: hipPivot, knee: kneePivot };
    }

    var leftLeg = buildLeg(-1);
    var rightLeg = buildLeg(1);
    root.add(leftLeg.hip, rightLeg.hip);

    var auraGroup = null;
    if (charDef.id === 'anmol' || charDef.infinite) {
      auraGroup = new THREE.Group();
      auraGroup.position.y = 1.45;
      var ringMat = new THREE.MeshBasicMaterial({
        color: charDef.infinite ? 0x00e5ff : 0xffd166,
        transparent: true,
        opacity: 0.65
      });
      var ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.032, 10, 40), ringMat);
      ring1.rotation.x = Math.PI / 2.4;
      auraGroup.add(ring1);
      if (charDef.infinite) {
        var ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.03, 10, 40),
          new THREE.MeshBasicMaterial({ color: 0xffb800, transparent: true, opacity: 0.6 })
        );
        ring2.rotation.y = Math.PI / 3;
        auraGroup.add(ring2);
      }
      root.add(auraGroup);
    }

    return {
      root: root,
      upperBody: upperBody,
      head: headGroup,
      eyelids: eyelids,
      blinkTimer: 2.5,
      leftArm: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightArm: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftLeg: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightLeg: rightLeg.hip,
      rightKnee: rightLeg.knee,
      aura: auraGroup,
      animPhase: 0
    };
  };

  AW.animateCharacter = function (rig, speed, isGrounded, dt) {
    if (rig.aura) {
      rig.aura.rotation.y += dt * 2.2;
      rig.aura.rotation.z += dt * 0.8;
    }

    // Natural eye blinking expression
    if (rig.eyelids && rig.eyelids.length > 0) {
      rig.blinkTimer -= dt;
      var lidScale = 0.05;
      if (rig.blinkTimer <= 0) {
        if (rig.blinkTimer > -0.14) lidScale = 1.05;
        else rig.blinkTimer = 2.6 + Math.random() * 2.8;
      }
      for (var e = 0; e < rig.eyelids.length; e++) {
        rig.eyelids[e].scale.y = lidScale;
      }
    }

    if (!isGrounded) {
      rig.upperBody.rotation.x = 0.14;
      rig.leftArm.rotation.x = -0.85;
      rig.rightArm.rotation.x = -0.85;
      rig.leftElbow.rotation.x = -0.5;
      rig.rightElbow.rotation.x = -0.5;
      rig.leftLeg.rotation.x = -0.45;
      rig.leftKnee.rotation.x = 0.75;
      rig.rightLeg.rotation.x = 0.35;
      rig.rightKnee.rotation.x = 0.25;
      return;
    }

    if (speed > 0.4) {
      rig.animPhase += dt * (4.8 + speed * 0.46);
      var s = Math.sin(rig.animPhase);
      var c = Math.cos(rig.animPhase);
      var amp = Math.min(0.95, 0.36 + speed * 0.036);

      rig.upperBody.rotation.x = Math.min(0.24, speed * 0.011);
      rig.upperBody.rotation.y = s * 0.09;
      rig.upperBody.position.y = 0.98 + Math.abs(c) * 0.055;
      rig.head.rotation.y = -s * 0.05;

      rig.leftLeg.rotation.x = s * amp;
      rig.rightLeg.rotation.x = -s * amp;
      rig.leftKnee.rotation.x = Math.max(0, -c * 0.75);
      rig.rightKnee.rotation.x = Math.max(0, c * 0.75);

      rig.leftArm.rotation.x = -s * amp * 0.85;
      rig.rightArm.rotation.x = s * amp * 0.85;
      rig.leftElbow.rotation.x = -0.45 - Math.max(0, s * 0.4);
      rig.rightElbow.rotation.x = -0.45 - Math.max(0, -s * 0.4);
    } else {
      rig.animPhase += dt * 1.9;
      var breath = Math.sin(rig.animPhase);
      rig.upperBody.rotation.x *= 0.82;
      rig.upperBody.rotation.y *= 0.82;
      rig.upperBody.position.y = 0.98 + breath * 0.015;
      rig.head.rotation.y = Math.sin(rig.animPhase * 0.45) * 0.08;
      rig.leftLeg.rotation.x *= 0.82;
      rig.rightLeg.rotation.x *= 0.82;
      rig.leftKnee.rotation.x *= 0.8;
      rig.rightKnee.rotation.x *= 0.8;
      rig.leftArm.rotation.x = breath * 0.04;
      rig.rightArm.rotation.x = -breath * 0.04;
      rig.leftElbow.rotation.x = -0.18;
      rig.rightElbow.rotation.x = -0.18;
    }
  };
})();
