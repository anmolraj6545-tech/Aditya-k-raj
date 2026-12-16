(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  function smoothstep(edge0, edge1, x) {
    var t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  AW.getRiverZ = function (x) {
    return -75 + Math.sin(x * 0.022) * 32;
  };

  AW.getBiomeAt = function (x, z) {
    if (z > 225) return AW.BIOMES[4]; // Beach & Ocean
    if (z < -175) return AW.BIOMES[3]; // Snow Mountains
    if (x < -165 && z >= -175 && z <= 225) return AW.BIOMES[2]; // Desert Mountains
    if (x > 135 && z > 75 && z <= 225) return AW.BIOMES[5]; // Ancient Temple
    if (x > 135 && z >= -175 && z <= 75) return AW.BIOMES[1]; // Green Jungle
    return AW.BIOMES[0]; // Modern City
  };

  AW.getTerrainHeight = function (x, z) {
    // Base city level
    var h = 1.5;

    // Snow Mountains (North: z < -160)
    if (z < -150) {
      var snowBlend = smoothstep(-150, -210, z);
      var ridge = Math.sin(x * 0.022) * Math.cos(z * 0.025) * 14 +
                  Math.abs(Math.sin(x * 0.012 + z * 0.01)) * 20;
      // Keep a central mountain pass road relatively smooth around x = -45
      var passFactor = 1 - smoothstep(32, 0, Math.abs(x + 45)) * 0.65;
      h += snowBlend * ridge * passFactor;
    }

    // Desert with Mountains (West: x < -150)
    if (x < -140 && z >= -180 && z <= 230) {
      var desBlend = smoothstep(-140, -195, x) * (1 - smoothstep(190, 235, z));
      var dunes = Math.sin(x * 0.045) * 2.2 + Math.cos(z * 0.05) * 1.8;
      var mesaDist = Math.hypot(x + 310, z - 40);
      var mesa = mesaDist < 75 ? smoothstep(75, 25, mesaDist) * 24 : 0;
      var mesa2Dist = Math.hypot(x + 280, z + 110);
      var mesa2 = mesa2Dist < 60 ? smoothstep(60, 18, mesa2Dist) * 20 : 0;
      h += desBlend * (dunes + mesa + mesa2);
    }

    // Green Jungle & River (East-North: x > 125, z < 85)
    if (x > 120 && z >= -180 && z <= 95) {
      var junBlend = smoothstep(120, 165, x) * (1 - smoothstep(65, 95, z));
      var hills = Math.sin(x * 0.032) * Math.cos(z * 0.032) * 3.5 + 1.2;
      h += junBlend * hills;

      // River carving
      var rz = AW.getRiverZ(x);
      var distRiver = Math.abs(z - rz);
      // Bridge at x = 215..235 keeps road height = 2.6
      if (Math.abs(x - 225) < 12 && distRiver < 22) {
        return 2.6;
      }
      if (distRiver < 17) {
        var carve = smoothstep(17, 4, distRiver);
        h = h * (1 - carve) + (-1.4) * carve;
      }
    }

    // Ancient Temple plateau (East-South: x > 135, z > 75..225)
    if (x > 135 && z > 75 && z <= 225) {
      var templeDist = Math.max(Math.abs(x - 245), Math.abs(z - 155));
      if (templeDist < 58) {
        h = 3.2;
        if (templeDist < 34) h = 5.4;
        if (templeDist < 20) h = 8.2;
        if (templeDist < 10) h = 11.2;
      } else {
        var tBlend = smoothstep(82, 58, templeDist);
        h = 1.5 + tBlend * 1.7;
      }
    }

    // Beach & Ocean (South: z > 205)
    if (z > 205) {
      var beachBlend = smoothstep(205, 315, z);
      h = h * (1 - beachBlend) + (-3.2) * beachBlend;
      // Wooden pier deck at x = 25, z = 240..335
      if (Math.abs(x - 25) < 6 && z >= 240 && z <= 335) {
        return 1.3;
      }
    }

    return h;
  };

  AW.createEnvironmentMap = function (renderer) {
    try {
      var c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      var ctx = c.getContext('2d');
      var grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#1e6091');
      grad.addColorStop(0.44, '#90e0ef');
      grad.addColorStop(0.51, '#fefae0');
      grad.addColorStop(0.55, '#4a5759');
      grad.addColorStop(1.0, '#1b263b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      // Sun specular highlight in reflection map
      var sunGrad = ctx.createRadialGradient(340, 82, 4, 340, 82, 54);
      sunGrad.addColorStop(0, 'rgba(255,250,220,1)');
      sunGrad.addColorStop(0.35, 'rgba(255,225,140,0.65)');
      sunGrad.addColorStop(1, 'rgba(255,225,140,0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(280, 20, 120, 120);

      var tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.encoding = THREE.sRGBEncoding;

      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      var envTex = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      pmrem.dispose();
      return envTex;
    } catch (e) {
      return null;
    }
  };

  AW.buildWorld = function (scene, textures) {
    var colliders = [];
    var nightGlowMaterials = [];
    var cityWindowMat = new THREE.MeshStandardMaterial({
      map: textures.building,
      roughness: 0.22,
      metalness: 0.65,
      envMapIntensity: 1.45,
      emissive: new THREE.Color(0x38b6ff),
      emissiveMap: textures.building,
      emissiveIntensity: 0.22
    });
    nightGlowMaterials.push(cityWindowMat);

    var lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: new THREE.Color(0xffd166),
      emissiveIntensity: 0.3
    });
    nightGlowMaterials.push(lampGlowMat);

    var torchGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: new THREE.Color(0xff5400),
      emissiveIntensity: 0.9
    });
    nightGlowMaterials.push(torchGlowMat);

    // 1. Unified Vertex-Colored 3D Terrain Mesh (192x192 grid over 860m)
    var size = AW.WORLD_HALF * 2 + 40;
    var segs = 192;
    var terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);

    var posAttr = terrainGeo.attributes.position;
    var colors = new Float32Array(posAttr.count * 3);
    var c = new THREE.Color();

    for (var i = 0; i < posAttr.count; i++) {
      var vx = posAttr.getX(i);
      var vz = posAttr.getZ(i);
      var vy = AW.getTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      var biome = AW.getBiomeAt(vx, vz);
      if (biome.id === 'snow') {
        c.setHex(vy > 14 ? 0xf2f8ff : 0xcfe4f7);
      } else if (biome.id === 'desert') {
        c.setHex(vy > 9 ? 0xb85d38 : 0xe3b261);
      } else if (biome.id === 'jungle') {
        c.setHex(vy < 0 ? 0x3b4d2b : 0x267339);
      } else if (biome.id === 'beach') {
        c.setHex(vy < 0.2 ? 0xd9b87c : 0xf0d290);
      } else if (biome.id === 'temple') {
        c.setHex(0x8c7752);
      } else {
        // City grass / concrete base
        c.setHex(0x334155);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    var terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: textures.terrainBump,
      bumpScale: 0.35,
      roughness: 0.9,
      metalness: 0.04
    });
    var terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // 2. Ocean & Jungle River Water Planes
    var oceanGeo = new THREE.PlaneGeometry(size + 300, 360, 24, 12);
    oceanGeo.rotateX(-Math.PI / 2);
    var waterMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      bumpMap: textures.waterBump,
      bumpScale: 0.25,
      color: 0x1693d1,
      roughness: 0.08,
      metalness: 0.52,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.88
    });
    var oceanMesh = new THREE.Mesh(oceanGeo, waterMat);
    oceanMesh.position.set(0, -0.35, 360);
    oceanMesh.receiveShadow = true;
    scene.add(oceanMesh);

    // River water ribbon in Jungle
    var riverGeo = new THREE.PlaneGeometry(310, 34, 24, 4);
    riverGeo.rotateX(-Math.PI / 2);
    var rPos = riverGeo.attributes.position;
    for (var ri = 0; ri < rPos.count; ri++) {
      var rx = rPos.getX(ri) + 275;
      var rzOff = rPos.getZ(ri);
      rPos.setX(ri, rx);
      rPos.setZ(ri, AW.getRiverZ(rx) + rzOff);
    }
    riverGeo.computeVertexNormals();
    var riverMesh = new THREE.Mesh(riverGeo, waterMat);
    riverMesh.position.y = -0.15;
    scene.add(riverMesh);

    // Jungle Cliff Waterfall at head of river (x = 345)
    var wfZ = AW.getRiverZ(345);
    var cliffMat = new THREE.MeshStandardMaterial({ color: 0x4b5349, bumpMap: textures.templeBump, bumpScale: 0.4, roughness: 0.92 });
    var cliffRock = new THREE.Mesh(new THREE.BoxGeometry(24, 26, 36), cliffMat);
    cliffRock.position.set(358, 12, wfZ);
    cliffRock.castShadow = true;
    cliffRock.receiveShadow = true;
    scene.add(cliffRock);

    var waterfallMat = new THREE.MeshStandardMaterial({
      map: textures.water,
      color: 0xbef2ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85
    });
    var waterfallSheet = new THREE.Mesh(new THREE.PlaneGeometry(14, 22, 4, 8), waterfallMat);
    waterfallSheet.position.set(345.6, 10.5, wfZ);
    waterfallSheet.rotation.y = -Math.PI / 2;
    scene.add(waterfallSheet);

    var waterfallFoam = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 11.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
    );
    waterfallFoam.rotation.x = -Math.PI / 2;
    waterfallFoam.position.set(343, 0.25, wfZ);
    scene.add(waterfallFoam);

    // Wooden/Stone Bridge over Jungle River at x = 225
    var bridgeMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, map: textures.bark, roughness: 0.85 });
    var bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 44), bridgeMat);
    bridgeDeck.position.set(225, 2.2, AW.getRiverZ(225));
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    scene.add(bridgeDeck);

    // Beach Wooden Pier at x = 25, z = 240..335
    var pierDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 95), bridgeMat);
    pierDeck.position.set(25, 1.0, 287.5);
    pierDeck.castShadow = true;
    pierDeck.receiveShadow = true;
    scene.add(pierDeck);

    // 3. Road Network across Biomes
    var roadMat = new THREE.MeshStandardMaterial({
      map: textures.road,
      bumpMap: textures.roadBump,
      bumpScale: 0.12,
      roughness: 0.78,
      metalness: 0.1,
      envMapIntensity: 1.2
    });

    var sidewalkMat = new THREE.MeshStandardMaterial({
      map: textures.sidewalk,
      roughness: 0.85,
      metalness: 0.04
    });

    function addRoadStrip(x1, z1, x2, z2, width) {
      var dx = x2 - x1;
      var dz = z2 - z1;
      var len = Math.hypot(dx, dz);
      var geo = new THREE.PlaneGeometry(width, len, 1, Math.max(4, Math.floor(len / 14)));
      geo.rotateX(-Math.PI / 2);
      var angle = Math.atan2(dx, dz);
      var mesh = new THREE.Mesh(geo, roadMat);
      mesh.position.set((x1 + x2) / 2, 1.62, (z1 + z2) / 2);
      mesh.rotation.y = angle;
      mesh.receiveShadow = true;
      scene.add(mesh);

      if (width >= 12) {
        [-1, 1].forEach(function (side) {
          var sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, len), sidewalkMat);
          var perpX = Math.cos(angle) * (width / 2 + 1.6) * side;
          var perpZ = -Math.sin(angle) * (width / 2 + 1.6) * side;
          sw.position.set((x1 + x2) / 2 + perpX, 1.65, (z1 + z2) / 2 + perpZ);
          sw.rotation.y = angle;
          sw.receiveShadow = true;
          scene.add(sw);
        });
      }
    }

    // Main North-South & East-West city avenues
    addRoadStrip(0, -170, 0, 225, 15);
    addRoadStrip(-170, 0, 145, 0, 15);
    addRoadStrip(-95, -135, -95, 135, 12);
    addRoadStrip(95, -135, 95, 135, 12);
    addRoadStrip(-135, -95, 135, -95, 12);
    addRoadStrip(-135, 95, 135, 95, 12);
    // Jungle connector & Desert highway
    addRoadStrip(135, 0, 225, 0, 11);
    addRoadStrip(225, 0, 225, -145, 11);
    addRoadStrip(-165, 0, -340, 0, 12);

    // Real-Life Crosswalk Zebra Stripes & Traffic Signals at City Intersections
    var stripeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
    [[0, 95], [0, -95], [95, 0], [-95, 0]].forEach(function (ic) {
      for (var st = -4; st <= 4; st += 2) {
        var z1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.6), stripeMat);
        z1.rotation.x = -Math.PI / 2;
        z1.position.set(ic[0] + st, 1.65, ic[1] + 9);
        scene.add(z1);
      }
      var sigPole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
      sigPole.position.set(ic[0] + 9.2, 4.7, ic[1] + 9.2);
      var sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.6, 0.65), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      sigBox.position.set(ic[0] + 9.2, 7.2, ic[1] + 9.2);
      var greenLens = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0x2ee59d }));
      greenLens.position.set(ic[0] + 9.2, 6.75, ic[1] + 9.55);
      var redLens = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4d6d }));
      redLens.position.set(ic[0] + 9.2, 7.6, ic[1] + 9.55);
      scene.add(sigPole, sigBox, greenLens, redLens);
    });

    // 4. Modern City Skyscrapers, Plaza Monument & Streetlamps
    var plazaRing = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 20, 0.5, 24),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
    );
    plazaRing.position.set(0, 1.6, 0);
    plazaRing.receiveShadow = true;
    scene.add(plazaRing);

    var monumentMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x0077b6,
      emissiveIntensity: 0.45,
      metalness: 0.7,
      roughness: 0.2
    });
    var monument = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), monumentMat);
    monument.position.set(0, 8.5, 0);
    monument.castShadow = true;
    scene.add(monument);

    var buildingSpots = [
      [-48, -48, 24, 52, 24], [48, -48, 26, 68, 24], [-48, 48, 24, 46, 26], [48, 48, 28, 74, 26],
      [-135, -48, 24, 38, 24], [-135, 48, 24, 44, 24], [128, -48, 22, 42, 22], [128, 48, 22, 50, 22],
      [-48, -135, 26, 56, 22], [48, -135, 26, 48, 22], [-48, 135, 24, 36, 22], [48, 135, 24, 40, 22],
      [-135, -135, 22, 34, 22], [128, -135, 22, 38, 22]
    ];

    var roofColors = [0x1e293b, 0x334155, 0x0f172a];
    buildingSpots.forEach(function (b, idx) {
      var bx = b[0], bz = b[1], bw = b[2], bh = b[3], bd = b[4];
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cityWindowMat);
      mesh.position.set(bx, 1.5 + bh / 2, bz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      // Rooftop cap
      var cap = new THREE.Mesh(
        new THREE.BoxGeometry(bw * 0.85, 2.2, bd * 0.85),
        new THREE.MeshStandardMaterial({ color: roofColors[idx % roofColors.length], roughness: 0.7 })
      );
      cap.position.set(bx, 1.5 + bh + 1.1, bz);
      scene.add(cap);

      colliders.push({ minX: bx - bw / 2 - 1, maxX: bx + bw / 2 + 1, minZ: bz - bd / 2 - 1, maxZ: bz + bd / 2 + 1 });
    });

    // Streetlamps along main avenues
    var poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
    for (var l = -150; l <= 150; l += 50) {
      if (Math.abs(l) < 25) continue;
      [[-10, l], [10, l], [l, -10], [l, 10]].forEach(function (pt) {
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 7, 8), poleMat);
        pole.position.set(pt[0], 5, pt[1]);
        scene.add(pole);
        var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), lampGlowMat);
        bulb.position.set(pt[0], 8.6, pt[1]);
        scene.add(bulb);
      });
    }

    // Real Estate District: 6 Walk-In Furnished Properties Across the World
    var houseGlassMat = new THREE.MeshStandardMaterial({
      color: 0xa5d8ff,
      roughness: 0.08,
      metalness: 0.72,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 1.5
    });
    var interiorWarmMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffb703,
      emissiveIntensity: 0.55
    });
    nightGlowMaterials.push(interiorWarmMat);

    var floorWoodMat = new THREE.MeshStandardMaterial({
      map: textures.woodFloor,
      roughness: 0.42,
      metalness: 0.08
    });
    var lawnMat = new THREE.MeshStandardMaterial({
      color: 0x2d7a47,
      bumpMap: textures.terrainBump,
      bumpScale: 0.2,
      roughness: 0.88
    });
    var propertyVisuals = {};

    function addRotatedWallCollider(cx, cz, localX, localZ, w, d, rotY) {
      var cosR = Math.cos(rotY);
      var sinR = Math.sin(rotY);
      var wx = cx + localX * cosR + localZ * sinR;
      var wz = cz - localX * sinR + localZ * cosR;
      var halfX = (Math.abs(w * cosR) + Math.abs(d * sinR)) / 2;
      var halfZ = (Math.abs(w * sinR) + Math.abs(d * cosR)) / 2;
      colliders.push({ minX: wx - halfX, maxX: wx + halfX, minZ: wz - halfZ, maxZ: wz + halfZ });
    }

    (AW.PROPERTIES || []).forEach(function (prop) {
      var hg = new THREE.Group();
      var hy = AW.getTerrainHeight(prop.x, prop.z);

      var wallMat = new THREE.MeshStandardMaterial({
        color: prop.wallColor,
        bumpMap: textures.fabricBump,
        bumpScale: 0.04,
        roughness: 0.78
      });
      var roofMat = new THREE.MeshStandardMaterial({ color: prop.roofColor, roughness: 0.68, metalness: 0.12 });
      var trimMat = new THREE.MeshStandardMaterial({
        color: prop.accentColor,
        emissive: prop.accentColor,
        emissiveIntensity: 0.12,
        roughness: 0.3,
        metalness: 0.5
      });

      // Garden Lawn, Stone Driveway & Porch Steps
      var yard = new THREE.Mesh(new THREE.BoxGeometry(20, 0.26, 19), lawnMat);
      yard.position.set(0, 0.12, 1.8);
      yard.receiveShadow = true;
      var walkway = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 6.2), sidewalkMat);
      walkway.position.set(0, 0.16, 8.2);
      var floor = new THREE.Mesh(new THREE.BoxGeometry(15, 0.45, 11.4), floorWoodMat);
      floor.position.set(0, 0.24, 0);
      floor.receiveShadow = true;

      // Exterior Walls with Open Walk-In Center Doorway (4.4m wide!)
      var backWall = new THREE.Mesh(new THREE.BoxGeometry(15, 5.4, 0.5), wallMat);
      backWall.position.set(0, 2.9, -5.45);
      backWall.castShadow = true;
      backWall.receiveShadow = true;

      var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 11.4), wallMat);
      leftWall.position.set(-7.25, 2.9, 0);
      leftWall.castShadow = true;

      var rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.4, 11.4), wallMat);
      rightWall.position.set(7.25, 2.9, 0);
      rightWall.castShadow = true;

      // Front flank walls + glass windows leaving center open to walk inside!
      var frontL = new THREE.Mesh(new THREE.BoxGeometry(5.1, 5.4, 0.45), wallMat);
      frontL.position.set(-4.8, 2.9, 5.45);
      var frontR = new THREE.Mesh(new THREE.BoxGeometry(5.1, 5.4, 0.45), wallMat);
      frontR.position.set(4.8, 2.9, 5.45);
      var headerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.3, 0.48), trimMat);
      headerBeam.position.set(0, 4.95, 5.45);

      var winL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 0.55), houseGlassMat);
      winL.position.set(-4.8, 3.0, 5.48);
      var winR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 0.55), houseGlassMat);
      winR.position.set(4.8, 3.0, 5.48);

      // Architectural Pitched Roof & Front Canopy
      var roof = new THREE.Mesh(new THREE.ConeGeometry(11.6, 3.6, 4), roofMat);
      roof.position.set(0, 7.3, 0);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;

      var canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 2.4), trimMat);
      canopy.position.set(0, 4.35, 6.6);

      // Detailed Walk-In Interior Furniture
      var rug = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.06, 4.8), new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.92 }));
      rug.position.set(-1.5, 0.49, -0.5);
      var sofaBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.0, 1.9), new THREE.MeshStandardMaterial({ color: 0x2b3a4f, roughness: 0.85 }));
      sofaBase.position.set(-2.6, 0.96, -3.2);
      var sofaBack = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 0.45), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
      sofaBack.position.set(-2.6, 1.5, -3.95);
      var table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.5), bridgeMat);
      table.position.set(-2.6, 0.78, -0.8);
      var tvConsole = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.9), new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.5 }));
      tvConsole.position.set(3.8, 0.88, -4.6);
      var tvScreen = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 1.65, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.12 })
      );
      tvScreen.position.set(3.8, 2.35, -4.85);
      var bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 3.6), bridgeMat);
      bedFrame.position.set(4.9, 0.8, 0.8);
      var mattress = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 3.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
      mattress.position.set(4.9, 1.25, 0.8);
      var indoorLamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), interiorWarmMat);
      indoorLamp.position.set(0, 4.95, -0.5);

      // Outdoor Real Estate Signpost (Gold = For Sale, Emerald = Owned)
      var signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), poleMat);
      signPost.position.set(-4.6, 1.4, 8.8);
      var signMat = new THREE.MeshStandardMaterial({
        color: 0xffb800,
        emissive: 0xff9f1c,
        emissiveIntensity: 0.75,
        roughness: 0.25
      });
      var signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.22), signMat);
      signBoard.position.set(-4.6, 2.7, 8.8);

      var porchLightMat = new THREE.MeshStandardMaterial({
        color: 0xfff3b0,
        emissive: 0xffd166,
        emissiveIntensity: 0.6
      });
      var porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), porchLightMat);
      porchLamp.position.set(2.2, 4.1, 5.85);

      hg.add(
        yard, walkway, floor, backWall, leftWall, rightWall, frontL, frontR, headerBeam,
        winL, winR, roof, canopy, rug, sofaBase, sofaBack, table, tvConsole, tvScreen,
        bedFrame, mattress, indoorLamp, signPost, signBoard, porchLamp
      );
      hg.position.set(prop.x, hy, prop.z);
      hg.rotation.y = prop.rotY;
      scene.add(hg);

      // Colliders for outer walls only so player can walk inside through the open front doorway!
      addRotatedWallCollider(prop.x, prop.z, 0, -5.45, 15.2, 0.8, prop.rotY);
      addRotatedWallCollider(prop.x, prop.z, -7.25, 0, 0.8, 11.6, prop.rotY);
      addRotatedWallCollider(prop.x, prop.z, 7.25, 0, 0.8, 11.6, prop.rotY);
      addRotatedWallCollider(prop.x, prop.z, -4.8, 5.45, 5.0, 0.7, prop.rotY);
      addRotatedWallCollider(prop.x, prop.z, 4.8, 5.45, 5.0, 0.7, prop.rotY);

      propertyVisuals[prop.id] = {
        signMat: signMat,
        trimMat: trimMat,
        porchLightMat: porchLightMat,
        group: hg
      };
    });

    // Park Benches along Plaza & Residential Boulevard
    [[-16, 22], [16, 22], [-14, 168], [14, 168]].forEach(function (bp) {
      var bg = new THREE.Group();
      var seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 1.0), bridgeMat);
      seat.position.y = 0.75;
      var back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.2), bridgeMat);
      back.position.set(0, 1.25, -0.4);
      bg.add(seat, back);
      bg.position.set(bp[0], AW.getTerrainHeight(bp[0], bp[1]), bp[1]);
      scene.add(bg);
    });

    // 5. Green Jungle Multi-Layered Organic Trees & Ferns
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, map: textures.bark, roughness: 0.92 });
    var leafMat1 = new THREE.MeshStandardMaterial({ color: 0x1e8449, bumpMap: textures.terrainBump, bumpScale: 0.15, roughness: 0.78 });
    var leafMat2 = new THREE.MeshStandardMaterial({ color: 0x2ecc71, bumpMap: textures.terrainBump, bumpScale: 0.15, roughness: 0.76 });
    for (var jt = 0; jt < 68; jt++) {
      var tx = 155 + ((jt * 73) % 235);
      var tz = -165 + ((jt * 131) % 235);
      if (Math.abs(tz - AW.getRiverZ(tx)) < 21 || Math.abs(tx - 225) < 12) continue;
      var ty = AW.getTerrainHeight(tx, tz);
      var scale = 0.85 + (jt % 5) * 0.22;
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4 * scale, 0.72 * scale, 5.8 * scale, 10), trunkMat);
      trunk.position.set(tx, ty + 2.9 * scale, tz);
      trunk.castShadow = true;
      scene.add(trunk);

      var lMat = jt % 2 ? leafMat1 : leafMat2;
      var c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.0 * scale, 1), lMat);
      c1.position.set(tx, ty + 6.4 * scale, tz);
      c1.scale.set(1.15, 0.82, 1.15);
      c1.castShadow = true;
      var c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * scale, 1), lMat);
      c2.position.set(tx + 0.8 * scale, ty + 8.1 * scale, tz - 0.5 * scale);
      c2.castShadow = true;
      scene.add(c1, c2);
    }

    // 6. Snow Mountains Pines & Ice Boulders
    var snowLeafMat = new THREE.MeshStandardMaterial({ color: 0x2c5e4f, roughness: 0.85 });
    var snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.7 });
    for (var st = 0; st < 48; st++) {
      var sx = -320 + ((st * 119) % 580);
      var sz = -370 + ((st * 89) % 180);
      if (Math.abs(sx + 45) < 18) continue; // Keep pass open
      var sy = AW.getTerrainHeight(sx, sz);
      var pTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 4.5, 6), trunkMat);
      pTrunk.position.set(sx, sy + 2.2, sz);
      scene.add(pTrunk);

      var pCone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 6.5, 6), snowLeafMat);
      pCone.position.set(sx, sy + 6.2, sz);
      pCone.castShadow = true;
      scene.add(pCone);

      var sCap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.5, 6), snowCapMat);
      sCap.position.set(sx, sy + 8.3, sz);
      scene.add(sCap);
    }

    // 7. Desert Cacti & Sandstone Arches
    var cactusMat = new THREE.MeshStandardMaterial({ color: 0x3a8f4d, roughness: 0.8 });
    var rockMat = new THREE.MeshStandardMaterial({ color: 0xb56539, roughness: 0.9 });
    for (var dc = 0; dc < 38; dc++) {
      var cx = -385 + ((dc * 97) % 210);
      var cz = -150 + ((dc * 137) % 340);
      if (Math.abs(cz) < 14) continue;
      var cy = AW.getTerrainHeight(cx, cz);
      var cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 7), cactusMat);
      cBody.position.set(cx, cy + 2.1, cz);
      cBody.castShadow = true;
      scene.add(cBody);

      if (dc % 3 === 0) {
        var boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
        boulder.position.set(cx + 6, cy + 1.4, cz + 4);
        boulder.castShadow = true;
        scene.add(boulder);
      }
    }

    // 8. Beach Palm Trees, Colorful Umbrellas, Lounge Chairs & Coastal Yacht
    var palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x38b000, bumpMap: textures.terrainBump, bumpScale: 0.15, roughness: 0.75 });
    for (var bp = 0; bp < 24; bp++) {
      var px = -300 + ((bp * 113) % 620);
      var pz = 222 + (bp % 3) * 14;
      var py = AW.getTerrainHeight(px, pz);
      if (py < 0.3) continue;
      var pStem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 7.8, 8), trunkMat);
      pStem.position.set(px, py + 3.8, pz);
      pStem.rotation.z = 0.12;
      pStem.castShadow = true;
      scene.add(pStem);

      for (var fr = 0; fr < 5; fr++) {
        var frond = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 1.05), palmLeafMat);
        frond.position.set(px - 0.5, py + 7.6, pz);
        frond.rotation.y = (fr / 5) * Math.PI * 2;
        frond.rotation.z = -0.22;
        scene.add(frond);
      }
    }

    var umbrellaColors = [0xff4d6d, 0x00b4d8, 0xffb800, 0x2ee59d];
    [-95, -45, -10, 55, 105].forEach(function (ux, idx) {
      var uz = 236;
      var uy = AW.getTerrainHeight(ux, uz);
      var uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), poleMat);
      uPole.position.set(ux, uy + 1.6, uz);
      var uTop = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.9, 8), new THREE.MeshStandardMaterial({ color: umbrellaColors[idx % umbrellaColors.length], roughness: 0.7 }));
      uTop.position.set(ux, uy + 3.2, uz);
      var lounger = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 2.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
      lounger.position.set(ux + 1.4, uy + 0.35, uz + 0.4);
      scene.add(uPole, uTop, lounger);
    });

    // Coastal Yacht bobbing gently offshore
    var yachtGroup = new THREE.Group();
    var yachtHull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 }));
    var yachtDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 8.2), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.5 }));
    yachtDeck.position.set(0, 1.8, -1.2);
    yachtGroup.add(yachtHull, yachtDeck);
    yachtGroup.position.set(-48, 0.2, 315);
    yachtGroup.rotation.y = 0.65;
    scene.add(yachtGroup);

    // 9. Ancient Temple Stepped Ziggurat, Pillars & Glowing Torches
    var templeMat = new THREE.MeshStandardMaterial({
      map: textures.templeStone,
      bumpMap: textures.templeBump,
      bumpScale: 0.3,
      roughness: 0.86
    });
    var tiers = [
      { w: 68, h: 2.2, y: 4.1 },
      { w: 46, h: 2.8, y: 6.6 },
      { w: 28, h: 3.0, y: 9.5 },
      { w: 14, h: 3.2, y: 12.6 }
    ];
    tiers.forEach(function (t) {
      var tm = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), templeMat);
      tm.position.set(245, t.y, 155);
      tm.castShadow = true;
      tm.receiveShadow = true;
      scene.add(tm);
    });

    // Temple Sanctuary Pillars & Torches
    var pillarOffsets = [[-18, -18], [18, -18], [-18, 18], [18, 18], [-32, -32], [32, -32], [-32, 32], [32, 32]];
    pillarOffsets.forEach(function (po) {
      var px = 245 + po[0], pz = 155 + po[1];
      var py = AW.getTerrainHeight(px, pz);
      var pil = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 8, 8), templeMat);
      pil.position.set(px, py + 4, pz);
      pil.castShadow = true;
      scene.add(pil);

      var flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), torchGlowMat);
      flame.position.set(px, py + 8.7, pz);
      scene.add(flame);
    });

    // 10. Sky Dome, Sun, Moon, Starfield & Snow Particles
    var sunLight = new THREE.DirectionalLight(0xfff5e4, 1.25);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 420;
    var d = 140;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    scene.add(sunLight.target);

    var hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x3b4252, 0.65);
    scene.add(hemiLight);

    var sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(14, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    scene.add(sunDisc);

    var moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(10, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    scene.add(moonDisc);

    // Starfield
    var starGeo = new THREE.BufferGeometry();
    var starVerts = new Float32Array(450 * 3);
    for (var s = 0; s < 450; s++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.42;
      var rad = 460;
      starVerts[s * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starVerts[s * 3 + 1] = rad * Math.cos(phi) + 40;
      starVerts[s * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starVerts, 3));
    var starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, transparent: true, opacity: 0 });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Snowfall particle system
    var snowGeo = new THREE.BufferGeometry();
    var snowCount = 240;
    var snowVerts = new Float32Array(snowCount * 3);
    for (var sn = 0; sn < snowCount; sn++) {
      snowVerts[sn * 3] = (Math.random() - 0.5) * 320;
      snowVerts[sn * 3 + 1] = Math.random() * 45 + 5;
      snowVerts[sn * 3 + 2] = -180 - Math.random() * 220;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowVerts, 3));
    var snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, transparent: true, opacity: 0.78 })
    );
    scene.add(snowPoints);

    // Stunt Jump Ramps across City, Desert, and Beach
    var ramps = [];
    var rampMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.5
    });
    var rampTrimMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    [
      { x: 0, z: 58, ry: 0 },
      { x: -75, z: 0, ry: Math.PI / 2 },
      { x: -245, z: 0, ry: -Math.PI / 2 },
      { x: 25, z: 245, ry: 0 }
    ].forEach(function (rp) {
      var rg = new THREE.Group();
      var wedge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 11), rampMat);
      wedge.rotation.x = -0.26;
      wedge.position.y = 1.1;
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      var strip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 10.6), rampTrimMat);
      strip.rotation.x = -0.26;
      strip.position.y = 1.38;
      rg.add(wedge, strip);
      var ry = AW.getTerrainHeight(rp.x, rp.z);
      rg.position.set(rp.x, ry, rp.z);
      rg.rotation.y = rp.ry;
      scene.add(rg);
      ramps.push({ x: rp.x, z: rp.z, radius: 5.5 });
    });

    // Golden Relic Crystal atop Ancient Temple
    var templeCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.6, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffb800,
        emissiveIntensity: 0.9,
        metalness: 0.85,
        roughness: 0.12
      })
    );
    templeCrystal.position.set(245, 17.8, 155);
    scene.add(templeCrystal);

    // Animated Futuristic Sky Drones over City & Jungle Fireflies
    var drones = [];
    for (var dIdx = 0; dIdx < 4; dIdx++) {
      var dg = new THREE.Group();
      var hull = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.2 })
      );
      hull.scale.set(1.4, 0.55, 1.8);
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({ color: dIdx % 2 ? 0x00e5ff : 0xffb800 })
      );
      ring.rotation.x = Math.PI / 2;
      dg.add(hull, ring);
      scene.add(dg);
      drones.push({ mesh: dg, phase: dIdx * 1.57, radius: 75 + dIdx * 28, height: 34 + dIdx * 8 });
    }

    var fireflyGeo = new THREE.BufferGeometry();
    var ffVerts = new Float32Array(90 * 3);
    for (var ff = 0; ff < 90; ff++) {
      ffVerts[ff * 3] = 155 + Math.random() * 210;
      ffVerts[ff * 3 + 1] = 3 + Math.random() * 7;
      ffVerts[ff * 3 + 2] = -150 + Math.random() * 210;
    }
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffVerts, 3));
    var fireflyMat = new THREE.PointsMaterial({ color: 0xaaff44, size: 0.9, transparent: true, opacity: 0.2 });
    var fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    scene.add(fireflies);

    // Volumetric Drifting Sky Clouds & Weather Rain System
    var cloudMat = new THREE.MeshBasicMaterial({
      map: textures.cloud,
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    var clouds = [];
    for (var cl = 0; cl < 18; cl++) {
      var cm = new THREE.Mesh(new THREE.PlaneGeometry(110 + (cl % 3) * 35, 75 + (cl % 2) * 25), cloudMat);
      cm.rotation.x = Math.PI / 2;
      cm.position.set(
        ((cl * 97) % 680) - 340,
        105 + (cl % 4) * 14,
        ((cl * 149) % 680) - 340
      );
      scene.add(cm);
      clouds.push(cm);
    }

    var rainCount = 460;
    var rainGeo = new THREE.BufferGeometry();
    var rainVerts = new Float32Array(rainCount * 3);
    for (var rn = 0; rn < rainCount; rn++) {
      rainVerts[rn * 3] = (Math.random() - 0.5) * 90;
      rainVerts[rn * 3 + 1] = Math.random() * 42;
      rainVerts[rn * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    var rainMat = new THREE.PointsMaterial({ color: 0xcbe8ff, size: 0.45, transparent: true, opacity: 0 });
    var rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    return {
      colliders: colliders,
      ramps: ramps,
      sunLight: sunLight,
      hemiLight: hemiLight,
      sunDisc: sunDisc,
      moonDisc: moonDisc,
      starMat: starMat,
      nightGlowMaterials: nightGlowMaterials,
      roadMat: roadMat,
      textures: textures,
      oceanMesh: oceanMesh,
      waterfallSheet: waterfallSheet,
      waterfallFoam: waterfallFoam,
      yachtGroup: yachtGroup,
      propertyVisuals: propertyVisuals,
      clouds: clouds,
      cloudMat: cloudMat,
      rainPoints: rainPoints,
      rainMat: rainMat,
      lightningFlash: 0,
      thunderCooldown: 4,
      monument: monument,
      templeCrystal: templeCrystal,
      drones: drones,
      fireflyMat: fireflyMat,
      snowPoints: snowPoints
    };
  };

  AW.updateDayNight = function (world, scene, timeOfDay, playerPos, dt, weatherMode) {
    // 6:00 sunrise, 12:00 noon, 18:00 sunset, 0:00 midnight
    var sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    var elevation = Math.sin(sunAngle); // +1 noon, -1 midnight
    var dayFactor = Math.max(0, Math.min(1, (elevation + 0.18) / 0.55));
    var weather = weatherMode || 'clear';
    var isCloudy = weather === 'cloudy' || weather === 'rain' || weather === 'storm';
    var isRainy = weather === 'rain' || weather === 'storm';

    var px = playerPos.x;
    var pz = playerPos.z;
    var orbitDist = 260;

    world.sunDisc.position.set(
      px + Math.cos(sunAngle) * orbitDist,
      Math.sin(sunAngle) * orbitDist,
      pz - 90
    );
    world.moonDisc.position.set(
      px - Math.cos(sunAngle) * orbitDist,
      -Math.sin(sunAngle) * orbitDist,
      pz + 90
    );
    world.sunDisc.visible = !isRainy;

    var weatherDim = weather === 'storm' ? 0.42 : (weather === 'rain' ? 0.58 : (weather === 'cloudy' ? 0.78 : 1.0));

    // Lightning flash during Thunderstorm
    if (weather === 'storm') {
      world.thunderCooldown -= dt;
      if (world.thunderCooldown <= 0) {
        world.lightningFlash = 1.0;
        world.thunderCooldown = 5 + Math.random() * 8;
        if (AW.Audio && AW.Audio.playThunder) AW.Audio.playThunder();
      }
      if (world.lightningFlash > 0) {
        world.lightningFlash = Math.max(0, world.lightningFlash - dt * 3.8);
      }
    } else {
      world.lightningFlash = 0;
    }

    // Keep directional light on whichever celestial body is above horizon
    if (elevation >= -0.05) {
      world.sunLight.position.set(
        px + Math.cos(sunAngle) * 110,
        Math.max(25, Math.sin(sunAngle) * 130),
        pz - 40
      );
      world.sunLight.intensity = (0.35 + dayFactor * 1.05) * weatherDim + world.lightningFlash * 2.4;
      world.sunLight.color.setHex(world.lightningFlash > 0.2 ? 0xdbeafe : (elevation < 0.25 ? 0xffb26b : 0xfff8ea));
    } else {
      world.sunLight.position.set(
        px - Math.cos(sunAngle) * 100,
        Math.max(30, -Math.sin(sunAngle) * 110),
        pz + 40
      );
      world.sunLight.intensity = 0.38 * weatherDim + world.lightningFlash * 2.4;
      world.sunLight.color.setHex(world.lightningFlash > 0.2 ? 0xdbeafe : 0x88b4ff);
    }
    world.sunLight.target.position.set(px, 0, pz);
    world.sunLight.target.updateMatrixWorld();

    world.hemiLight.intensity = (0.28 + dayFactor * 0.52) * (isCloudy ? 0.85 : 1.0);
    world.hemiLight.color.setHex(dayFactor > 0.4 ? (isCloudy ? 0x94a3b8 : 0x90dbf4) : 0x1d3557);

    // Sky & Fog blend with Cloudy/Storm Atmosphere
    var targetDaySky = isRainy ? 0x475569 : (weather === 'cloudy' ? 0x7c90a8 : (elevation < 0.22 && dayFactor > 0.1 ? 0xf4a261 : 0x56cfe1));
    var skyColor = new THREE.Color(0x091124).lerp(new THREE.Color(targetDaySky), dayFactor);
    if (world.lightningFlash > 0.1) {
      skyColor.lerp(new THREE.Color(0xdbeafe), world.lightningFlash * 0.65);
    }
    scene.background = skyColor;
    if (scene.fog) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = isRainy ? 0.0044 : (weather === 'cloudy' ? 0.0032 : 0.0022);
    }

    world.starMat.opacity = isCloudy ? 0 : Math.max(0, 1 - dayFactor * 1.6);

    // Wet reflective roads during Rain/Storm
    if (world.roadMat) {
      world.roadMat.roughness = isRainy ? 0.18 : 0.78;
      world.roadMat.metalness = isRainy ? 0.45 : 0.1;
    }

    // Night emissive glow for city windows, streetlamps & house interiors
    var nightFactor = 1 - dayFactor;
    world.nightGlowMaterials[0].emissiveIntensity = 0.15 + nightFactor * 0.85;
    world.nightGlowMaterials[1].emissiveIntensity = 0.15 + nightFactor * 1.35;
    if (world.nightGlowMaterials[3]) {
      world.nightGlowMaterials[3].emissiveIntensity = 0.25 + nightFactor * 0.9;
    }
    if (world.fireflyMat) {
      world.fireflyMat.opacity = 0.15 + nightFactor * 0.85;
    }

    // Drifting Clouds & Rain Particles
    if (world.clouds && world.cloudMat) {
      world.cloudMat.opacity = isRainy ? 0.86 : (weather === 'cloudy' ? 0.76 : 0.48);
      world.cloudMat.color.setHex(isRainy ? 0x475569 : (dayFactor > 0.35 ? 0xf8fafc : 0x334155));
      for (var ci = 0; ci < world.clouds.length; ci++) {
        var cl = world.clouds[ci];
        cl.position.x += dt * 4.5;
        if (cl.position.x > 420) cl.position.x = -420;
      }
    }

    if (world.rainPoints && world.rainMat) {
      world.rainPoints.visible = isRainy;
      if (isRainy) {
        world.rainMat.opacity = weather === 'storm' ? 0.75 : 0.5;
        world.rainPoints.position.set(px, 0, pz);
        var rVert = world.rainPoints.geometry.attributes.position;
        for (var rIdx = 0; rIdx < rVert.count; rIdx++) {
          var ry = rVert.getY(rIdx) - dt * (weather === 'storm' ? 42 : 30);
          if (ry < 0) ry = 42;
          rVert.setY(rIdx, ry);
        }
        rVert.needsUpdate = true;
      }
    }

    // Gentle ocean wave, waterfall flow, yacht bobbing, monument & temple crystal spin
    var tNow = performance.now() * 0.001;
    world.oceanMesh.position.y = -0.35 + Math.sin(tNow * 1.8) * 0.16;
    if (world.yachtGroup) {
      world.yachtGroup.position.y = 0.15 + Math.sin(tNow * 1.6) * 0.25;
      world.yachtGroup.rotation.z = Math.sin(tNow * 1.2) * 0.035;
    }
    if (world.waterfallFoam) {
      var fScale = 1.0 + Math.sin(tNow * 4.5) * 0.08;
      world.waterfallFoam.scale.set(fScale, fScale, 1);
    }
    if (world.textures && world.textures.water) {
      world.textures.water.offset.y = -(tNow * 0.08) % 1;
    }
    world.monument.rotation.y += dt * 0.7;
    if (world.templeCrystal) {
      world.templeCrystal.rotation.y -= dt * 1.2;
      world.templeCrystal.position.y = 17.8 + Math.sin(tNow * 2.2) * 0.55;
    }
    if (world.drones) {
      for (var di = 0; di < world.drones.length; di++) {
        var dr = world.drones[di];
        var ang = tNow * 0.32 + dr.phase;
        dr.mesh.position.set(
          Math.cos(ang) * dr.radius,
          dr.height + Math.sin(tNow * 2 + di) * 1.8,
          Math.sin(ang) * dr.radius
        );
        dr.mesh.rotation.y = -ang;
      }
    }

    var sPos = world.snowPoints.geometry.attributes.position;
    for (var i = 0; i < sPos.count; i++) {
      var ny = sPos.getY(i) - dt * 6.5;
      if (ny < 2) ny = 48;
      sPos.setY(i, ny);
    }
    sPos.needsUpdate = true;
  };
})();
