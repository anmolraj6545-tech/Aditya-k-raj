(function () {
  var AW = window.AdityaWorld = window.AdityaWorld || {};

  AW.WORLD_HALF = 420;
  AW.SAVE_KEY = 'aditya_world_save_v1';

  AW.BIOMES = [
    {
      id: 'city',
      name: 'Modern City',
      color: '#3a4a6b',
      spawn: { x: 0, z: 0 },
      desc: 'Neon avenues, towering skyscrapers, plaza & parked street rides.'
    },
    {
      id: 'jungle',
      name: 'Green Jungle',
      color: '#1b6e3c',
      spawn: { x: 215, z: -60 },
      desc: 'Dense emerald canopy, winding river bridge & firefly trails.'
    },
    {
      id: 'desert',
      name: 'Desert Mountains',
      color: '#c98a3b',
      spawn: { x: -245, z: 25 },
      desc: 'Golden dunes, towering sandstone mesas & canyon highway.'
    },
    {
      id: 'snow',
      name: 'Snow Mountains',
      color: '#cce6ff',
      spawn: { x: -45, z: -265 },
      desc: 'High alpine peaks, snow-dusted pines & frozen ice basin.'
    },
    {
      id: 'beach',
      name: 'Beach & Ocean',
      color: '#2596be',
      spawn: { x: 25, z: 245 },
      desc: 'Golden shoreline, ocean pier, palm trees & sparkling waves.'
    },
    {
      id: 'temple',
      name: 'Ancient Temple',
      color: '#9b7b44',
      spawn: { x: 235, z: 190 },
      desc: 'Stepped stone ziggurat, carved pillars & glowing golden torches.'
    }
  ];

  AW.CHARACTERS = [
    {
      id: 'aditya',
      name: 'Aditya',
      title: 'Lead Explorer',
      unlockLevel: 1,
      infinite: false,
      primaryColor: 0x00e5ff,
      secondaryColor: 0xffb800,
      skinColor: 0xd99b72,
      hairColor: 0x161925,
      speedMul: 1.0,
      jumpMul: 1.0,
      coinMul: 1.0,
      desc: 'Main playable hero. Balanced agility, speed, and all-terrain vehicle mastery.'
    },
    {
      id: 'anupam',
      name: 'Anupam',
      title: 'Jungle Trailblazer',
      unlockLevel: 3,
      infinite: false,
      primaryColor: 0x2ee59d,
      secondaryColor: 0x183d2e,
      skinColor: 0xd19168,
      hairColor: 0x1e1b18,
      speedMul: 1.15,
      jumpMul: 1.05,
      coinMul: 1.1,
      desc: 'Unlocks at Level 3. Built for rapid sprinting through jungles and city alleys.'
    },
    {
      id: 'prithvi',
      name: 'Prithvi',
      title: 'Alpine Guardian',
      unlockLevel: 10,
      infinite: false,
      primaryColor: 0xff4d6d,
      secondaryColor: 0x222940,
      skinColor: 0xc98a63,
      hairColor: 0x10131c,
      speedMul: 1.22,
      jumpMul: 1.22,
      coinMul: 1.25,
      desc: 'Unlocks at Level 10. High-power leap and peak mountain driving control.'
    },
    {
      id: 'anmol',
      name: 'Anmol',
      title: 'Apex Sovereign',
      unlockLevel: 104,
      infinite: false,
      primaryColor: 0x6a5cff,
      secondaryColor: 0xffd166,
      skinColor: 0xd89c74,
      hairColor: 0x0f1221,
      speedMul: 1.4,
      jumpMul: 1.32,
      coinMul: 1.6,
      desc: 'Unlocks at Level 104. Cyber-royal suit with holographic visor and mega coin multiplier.'
    },
    {
      id: 'abhishek',
      name: 'Abhishek',
      title: 'Infinite Ascendant',
      unlockLevel: 1,
      infinite: true,
      primaryColor: 0xffffff,
      secondaryColor: 0x00e5ff,
      skinColor: 0xd4966e,
      hairColor: 0x182038,
      speedMul: 1.35,
      jumpMul: 1.35,
      coinMul: 2.0,
      desc: 'Infinite Level Character. Cosmic aura & speed scale endlessly with every level you gain!'
    }
  ];

  AW.PROPERTIES = [
    {
      id: 'starter_cottage',
      name: 'Aditya Studio Villa',
      biome: 'Modern City',
      x: -28,
      z: 185,
      rotY: 0,
      price: 100,
      rent: 25,
      wallColor: 0xf1ebe1,
      roofColor: 0x6b3b2b,
      accentColor: 0x00e5ff,
      desc: 'Cozy starter home with glass patio, living lounge, warm lighting & private driveway.'
    },
    {
      id: 'suburb_duplex',
      name: 'Greenview Modern House',
      biome: 'Modern City',
      x: 28,
      z: 185,
      rotY: 0,
      price: 260,
      rent: 55,
      wallColor: 0xe2e8f0,
      roofColor: 0x263447,
      accentColor: 0x2ee59d,
      desc: 'Two-bay suburban residence near City South Park with hardwood floors & lounge.'
    },
    {
      id: 'beach_villa',
      name: 'Oceanfront Sunset Villa',
      biome: 'Beach & Ocean',
      x: -55,
      z: 215,
      rotY: 0,
      price: 480,
      rent: 95,
      wallColor: 0xfff8ee,
      roofColor: 0x1d6fa5,
      accentColor: 0xffb800,
      desc: 'Luxury coastal house overlooking the ocean waves with panoramic glass facade.'
    },
    {
      id: 'jungle_cabin',
      name: 'Emerald River Lodge',
      biome: 'Green Jungle',
      x: 182,
      z: -32,
      rotY: Math.PI / 2,
      price: 650,
      rent: 130,
      wallColor: 0xd7c0a3,
      roofColor: 0x2d5a3c,
      accentColor: 0x38b000,
      desc: 'Scenic timber lodge nestled beside the jungle river and waterfall cliffs.'
    },
    {
      id: 'desert_oasis',
      name: 'Sandstone Canyon Estate',
      biome: 'Desert Mountains',
      x: -205,
      z: -28,
      rotY: -Math.PI / 2,
      price: 880,
      rent: 175,
      wallColor: 0xf2d6b3,
      roofColor: 0x9c4a2d,
      accentColor: 0xff9f1c,
      desc: 'Adobe desert residence with shaded veranda overlooking sandstone mesas.'
    },
    {
      id: 'alpine_chalet',
      name: 'Royal Alpine Chalet',
      biome: 'Snow Mountains',
      x: -18,
      z: -195,
      rotY: 0,
      price: 1200,
      rent: 260,
      wallColor: 0xe6eef7,
      roofColor: 0x1e293b,
      accentColor: 0x60a5fa,
      desc: 'Prestigious snow-peak mountain chalet with cozy fireplace glow & ski terrace.'
    }
  ];

  AW.xpRequiredForLevel = function (lvl) {
    return Math.round(120 + (lvl - 1) * 85);
  };

  AW.defaultState = function () {
    return {
      coins: 50,
      xp: 0,
      level: 1,
      selectedCharacter: 'aditya',
      discoveredBiomes: ['city'],
      completedMissions: [],
      ownedProperties: [],
      propertyTiers: {},
      pendingRent: 0,
      playerPos: { x: 0, z: 22 },
      timeOfDay: 10.5, // 0..24 hours
      settings: {
        quality: 'ultra',
        shadows: true,
        timeMode: 'normal',
        weather: 'auto',
        sound: true
      }
    };
  };

  AW.loadState = function () {
    var base = AW.defaultState();
    try {
      var raw = null;
      if (window.AndroidBridge && typeof window.AndroidBridge.loadProgress === 'function') {
        raw = window.AndroidBridge.loadProgress();
      }
      if (!raw) {
        raw = localStorage.getItem(AW.SAVE_KEY);
      }
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          base.coins = Number(parsed.coins) || 0;
          base.xp = Number(parsed.xp) || 0;
          base.level = Math.max(1, Number(parsed.level) || 1);
          base.selectedCharacter = parsed.selectedCharacter || 'aditya';
          base.discoveredBiomes = Array.isArray(parsed.discoveredBiomes) ? parsed.discoveredBiomes : ['city'];
          base.completedMissions = Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [];
          base.ownedProperties = Array.isArray(parsed.ownedProperties) ? parsed.ownedProperties : [];
          base.propertyTiers = (parsed.propertyTiers && typeof parsed.propertyTiers === 'object') ? parsed.propertyTiers : {};
          base.pendingRent = Number(parsed.pendingRent) || 0;
          if (parsed.playerPos && typeof parsed.playerPos.x === 'number') {
            base.playerPos = parsed.playerPos;
          }
          if (typeof parsed.timeOfDay === 'number') {
            base.timeOfDay = parsed.timeOfDay;
          }
          if (parsed.settings) {
            base.settings = Object.assign(base.settings, parsed.settings);
          }
        }
      }
    } catch (e) {
      // Fallback cleanly to default state
    }
    return base;
  };

  AW.saveState = function (state) {
    try {
      var payload = JSON.stringify(state);
      localStorage.setItem(AW.SAVE_KEY, payload);
      if (window.AndroidBridge && typeof window.AndroidBridge.saveProgress === 'function') {
        window.AndroidBridge.saveProgress(payload);
      }
    } catch (e) {
      // Ignore storage quota errors
    }
  };

  AW.isCharacterUnlocked = function (charObj, state) {
    if (charObj.infinite) return true; // Abhishek is the Infinite Level character
    return state.level >= charObj.unlockLevel;
  };
})();
