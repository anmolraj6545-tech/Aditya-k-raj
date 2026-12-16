(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function toTexture(canvas, rx, ry, maxAniso, isData) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (rx && ry) tex.repeat.set(rx, ry);
    if (!isData) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = maxAniso || 16;
    tex.needsUpdate = true;
    return tex;
  }

  AW.createTextures = function (maxAniso) {
    // 1. 1024x1024 Photorealistic Road Asphalt + Aggregate Bump Map
    var roadC = makeCanvas(1024, 1024);
    var rctx = roadC.getContext('2d');
    var roadBumpC = makeCanvas(512, 512);
    var rbctx = roadBumpC.getContext('2d');

    rctx.fillStyle = '#242930';
    rctx.fillRect(0, 0, 1024, 1024);
    rbctx.fillStyle = '#808080';
    rbctx.fillRect(0, 0, 512, 512);

    // Tire wear tracks
    var wearGradL = rctx.createLinearGradient(160, 0, 380, 0);
    wearGradL.addColorStop(0, 'rgba(0,0,0,0)');
    wearGradL.addColorStop(0.5, 'rgba(12,14,18,0.28)');
    wearGradL.addColorStop(1, 'rgba(0,0,0,0)');
    rctx.fillStyle = wearGradL;
    rctx.fillRect(160, 0, 220, 1024);
    rctx.fillRect(644, 0, 220, 1024);

    for (var i = 0; i < 16000; i++) {
      var ax = Math.random() * 1024;
      var ay = Math.random() * 1024;
      var shade = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      rctx.fillStyle = shade;
      rctx.fillRect(ax, ay, 2.5, 2.5);
      if (i < 7000) {
        rbctx.fillStyle = i % 2 ? '#a8a8a8' : '#585858';
        rbctx.fillRect((ax * 0.5), (ay * 0.5), 2, 2);
      }
    }
    // Realistic weathered lane markings
    rctx.fillStyle = '#d9a426';
    rctx.fillRect(494, 0, 14, 430);
    rctx.fillRect(516, 0, 14, 430);
    rctx.fillRect(494, 594, 14, 430);
    rctx.fillRect(516, 594, 14, 430);
    rctx.fillStyle = '#d4dae3';
    rctx.fillRect(26, 0, 16, 1024);
    rctx.fillRect(982, 0, 16, 1024);

    // 2. 1024x1024 Photorealistic Architectural Glass & Concrete Tower Facade
    var bldC = makeCanvas(1024, 1024);
    var bctx = bldC.getContext('2d');
    bctx.fillStyle = '#1d2430';
    bctx.fillRect(0, 0, 1024, 1024);

    for (var row = 0; row < 32; row++) {
      // Concrete floor slab band
      bctx.fillStyle = '#2d3748';
      bctx.fillRect(0, row * 32, 1024, 6);
      for (var col = 0; col < 16; col++) {
        var seed = (row * 31 + col * 17) % 11;
        var lit = seed < 5;
        var gx = 10 + col * 64;
        var gy = 7 + row * 32;
        var grad = bctx.createLinearGradient(gx, gy, gx, gy + 22);
        if (lit) {
          grad.addColorStop(0, seed % 2 ? '#ffe5b4' : '#c9ecff');
          grad.addColorStop(1, seed % 2 ? '#d49a58' : '#6cb4d9');
        } else {
          grad.addColorStop(0, '#3a4f6b');
          grad.addColorStop(1, '#1c2838');
        }
        bctx.fillStyle = grad;
        bctx.fillRect(gx, gy, 48, 22);
        // Subtle window mullion & sky reflection streak
        bctx.fillStyle = 'rgba(255,255,255,0.14)';
        bctx.fillRect(gx + 3, gy + 2, 14, 18);
      }
    }

    // 3. 1024x1024 Ancient Carved Sandstone & Mossy Relief
    var stoneC = makeCanvas(1024, 1024);
    var sctx = stoneC.getContext('2d');
    var stoneBumpC = makeCanvas(512, 512);
    var sbctx = stoneBumpC.getContext('2d');
    sctx.fillStyle = '#917852';
    sctx.fillRect(0, 0, 1024, 1024);
    sbctx.fillStyle = '#888888';
    sbctx.fillRect(0, 0, 512, 512);

    for (var g = 0; g < 9000; g++) {
      var sx = Math.random() * 1024;
      var sy = Math.random() * 1024;
      sctx.fillStyle = g % 3 === 0 ? 'rgba(235,215,175,0.08)' : (g % 5 === 0 ? 'rgba(65,85,45,0.08)' : 'rgba(35,24,12,0.09)');
      sctx.fillRect(sx, sy, 5, 5);
      if (g < 4500) {
        sbctx.fillStyle = g % 2 ? '#b0b0b0' : '#555555';
        sbctx.fillRect(sx * 0.5, sy * 0.5, 3, 3);
      }
    }
    sctx.strokeStyle = '#523e24';
    sctx.lineWidth = 10;
    sbctx.strokeStyle = '#303030';
    sbctx.lineWidth = 5;
    for (var y = 0; y < 1024; y += 256) {
      sctx.strokeRect(0, y, 1024, 256);
      sbctx.strokeRect(0, y * 0.5, 512, 128);
      var offset = (y / 256) % 2 === 0 ? 0 : 256;
      for (var x = offset; x < 1024; x += 512) {
        sctx.beginPath();
        sctx.moveTo(x, y);
        sctx.lineTo(x, y + 256);
        sctx.stroke();
      }
    }

    // 4. 1024x1024 Realistic Water Ripples + Bump Map
    var waterC = makeCanvas(1024, 1024);
    var wctx = waterC.getContext('2d');
    var waterBumpC = makeCanvas(512, 512);
    var wbctx = waterBumpC.getContext('2d');
    wctx.fillStyle = '#0e6d96';
    wctx.fillRect(0, 0, 1024, 1024);
    wbctx.fillStyle = '#7f7f7f';
    wbctx.fillRect(0, 0, 512, 512);
    for (var w = 0; w < 650; w++) {
      var wx = Math.random() * 1024;
      var wy = Math.random() * 1024;
      wctx.fillStyle = w % 2 ? 'rgba(130, 215, 240, 0.14)' : 'rgba(6, 52, 85, 0.18)';
      wctx.beginPath();
      wctx.ellipse(wx, wy, 56, 12, 0.15, 0, Math.PI * 2);
      wctx.fill();
      wbctx.fillStyle = w % 2 ? '#b8b8b8' : '#4a4a4a';
      wbctx.beginPath();
      wbctx.ellipse(wx * 0.5, wy * 0.5, 28, 6, 0.15, 0, Math.PI * 2);
      wbctx.fill();
    }

    // 5. 512x512 Woven Fabric & Denim Bump Map for Realistic Clothes
    var fabricC = makeCanvas(512, 512);
    var fctx = fabricC.getContext('2d');
    fctx.fillStyle = '#808080';
    fctx.fillRect(0, 0, 512, 512);
    for (var fy = 0; fy < 512; fy += 4) {
      fctx.fillStyle = fy % 8 === 0 ? '#989898' : '#6c6c6c';
      fctx.fillRect(0, fy, 512, 2);
    }
    for (var fx = 0; fx < 512; fx += 4) {
      fctx.fillStyle = fx % 8 === 0 ? 'rgba(200,200,200,0.35)' : 'rgba(50,50,50,0.35)';
      fctx.fillRect(fx, 0, 2, 512);
    }

    // 6. 512x512 Natural Soil/Grass Micro-Detail Bump Map for Terrain
    var terrainBumpC = makeCanvas(512, 512);
    var tbctx = terrainBumpC.getContext('2d');
    tbctx.fillStyle = '#808080';
    tbctx.fillRect(0, 0, 512, 512);
    for (var tb = 0; tb < 12000; tb++) {
      tbctx.fillStyle = tb % 2 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
      tbctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }

    // 7. 512x512 Tree Bark Texture
    var barkC = makeCanvas(512, 512);
    var bkctx = barkC.getContext('2d');
    bkctx.fillStyle = '#4e3624';
    bkctx.fillRect(0, 0, 512, 512);
    for (var bk = 0; bk < 450; bk++) {
      bkctx.fillStyle = bk % 2 ? '#362316' : '#684a33';
      bkctx.fillRect(Math.random() * 512, Math.random() * 512, 6, 48 + Math.random() * 64);
    }

    // 8. 512x512 Soft Volumetric Cloud Texture
    var cloudC = makeCanvas(512, 512);
    var cctx = cloudC.getContext('2d');
    cctx.clearRect(0, 0, 512, 512);
    for (var cl = 0; cl < 18; cl++) {
      var cx = 140 + Math.cos(cl * 0.9) * 95 + (Math.random() - 0.5) * 60;
      var cy = 190 + Math.sin(cl * 1.1) * 55 + (Math.random() - 0.5) * 40;
      var cr = 65 + Math.random() * 75;
      var cg = cctx.createRadialGradient(cx, cy, cr * 0.1, cx, cy, cr);
      cg.addColorStop(0, 'rgba(255,255,255,0.52)');
      cg.addColorStop(0.55, 'rgba(245,250,255,0.22)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      cctx.fillStyle = cg;
      cctx.beginPath();
      cctx.arc(cx, cy, cr, 0, Math.PI * 2);
      cctx.fill();
    }

    // 9. 512x512 Hardwood Parquet Floor Texture for Real Estate Interiors
    var woodC = makeCanvas(512, 512);
    var wdctx = woodC.getContext('2d');
    wdctx.fillStyle = '#8b5e3c';
    wdctx.fillRect(0, 0, 512, 512);
    for (var py = 0; py < 512; py += 32) {
      for (var px = 0; px < 512; px += 128) {
        var shift = ((py / 32) % 2) * 64;
        var tone = ((px + py) % 3 === 0) ? '#7a5032' : (((px + py) % 2 === 0) ? '#966844' : '#855837');
        wdctx.fillStyle = tone;
        wdctx.fillRect((px + shift) % 512, py, 126, 30);
        wdctx.strokeStyle = 'rgba(40,22,10,0.45)';
        wdctx.strokeRect((px + shift) % 512, py, 126, 30);
      }
    }

    // 10. 512x512 Architectural Stucco & Concrete Sidewalk Pavers
    var sideC = makeCanvas(512, 512);
    var sdctx = sideC.getContext('2d');
    sdctx.fillStyle = '#9aa5b1';
    sdctx.fillRect(0, 0, 512, 512);
    for (var sy2 = 0; sy2 < 512; sy2 += 64) {
      for (var sx2 = 0; sx2 < 512; sx2 += 64) {
        sdctx.fillStyle = ((sx2 + sy2) / 64) % 2 === 0 ? '#a6b1bd' : '#96a1ad';
        sdctx.fillRect(sx2 + 2, sy2 + 2, 60, 60);
      }
    }
    for (var sp = 0; sp < 4000; sp++) {
      sdctx.fillStyle = sp % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      sdctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    return {
      road: toTexture(roadC, 1, 16, maxAniso, false),
      roadBump: toTexture(roadBumpC, 1, 16, maxAniso, true),
      building: toTexture(bldC, 2, 4, maxAniso, false),
      templeStone: toTexture(stoneC, 4, 4, maxAniso, false),
      templeBump: toTexture(stoneBumpC, 4, 4, maxAniso, true),
      water: toTexture(waterC, 18, 18, maxAniso, false),
      waterBump: toTexture(waterBumpC, 22, 22, maxAniso, true),
      fabricBump: toTexture(fabricC, 4, 4, maxAniso, true),
      terrainBump: toTexture(terrainBumpC, 42, 42, maxAniso, true),
      bark: toTexture(barkC, 2, 3, maxAniso, false),
      cloud: toTexture(cloudC, 1, 1, maxAniso, false),
      woodFloor: toTexture(woodC, 3, 3, maxAniso, false),
      sidewalk: toTexture(sideC, 2, 18, maxAniso, false)
    };
  };
})();
