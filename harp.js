(() => {
  'use strict';
  const T = THREE, V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const tau = Math.PI * 2;
  const sat = x => Math.max(0, Math.min(1, x));
  const ease = x => x * x * (3 - 2 * x);
  const ringPoint = (angle, r, y) => V(r * Math.sin(angle), y, r * Math.cos(angle));
  const finish = group => {
    if (window.batchModel) window.batchModel(group);
    return group;
  };

  function workshop(group) {
    function mesh(geometry, material, center) {
      const o = new T.Mesh(geometry, material);
      if (center) o.position.copy(center);
      group.add(o);
      return o;
    }
    function oval(point, rx, ry, rz, material, n = 12) {
      const obj = mesh(new T.SphereGeometry(1, n, Math.max(4, n >> 1)), material, point);
      obj.scale.set(rx, ry, rz);
      return obj;
    }
    function rod(a, b, r, material, r2 = r, n = 10) {
      const v = b.clone().sub(a);
      const obj = mesh(new T.CylinderGeometry(r2, r, v.length(), n), material, a.clone().lerp(b, 0.5));
      obj.quaternion.setFromUnitVectors(V(0, 1), v.normalize());
      return obj;
    }
    function turn(center, profile, material, n = 24) {
      return mesh(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), n), material, center);
    }
    function line(path, r, material, count = path.length * 2, sides = 6) {
      const curve = new T.CatmullRomCurve3(path);
      return mesh(new T.TubeGeometry(curve, count, r, sides), material);
    }
    function plate(outline, depth, edge, material, z = 0) {
      const shape = new T.Shape(outline.map(v => new T.Vector2(v.x, v.y)));
      const geo = new T.ExtrudeGeometry(shape, {
        depth, bevelEnabled: !!edge, bevelThickness: edge, bevelSize: edge, bevelSegments: 2,
      });
      return mesh(geo, material, V(0, 0, z - depth / 2));
    }
    // A slender, ribbed relief. The two stepped notches give the taller leaves
    // their acanthus silhouette. Smaller leaves have an uninterrupted edge.
    function leaf(base, tip, front, width, height, material, lobed = false) {
      const edge = lobed ? [0.06, 0.63, 1, 0.54, 0.93, 0.48, 0.72, 0.025] :
        [0.025, 0.7, 1, 0.76, 0.025];
      const across = tip.clone().sub(base).cross(front).normalize();
      const vertices = [], indices = [];
      for (let i = 0; i < edge.length; i++) {
        const t = i / (edge.length - 1);
        const rise = Math.sin(Math.PI * t);
        const center = base.clone().lerp(tip, t);
        for (let j = -1; j <= 1; j++) {
          const p = center.clone().addScaledVector(across, width * edge[i] * j)
            .addScaledVector(front, height * (j ? 0.14 : 1) * rise);
          vertices.push(p.x, p.y, p.z);
        }
        if (!i) continue;
        const k = 3 * i;
        indices.push(k-3,k-2,k, k-2,k+1,k, k-2,k-1,k+1, k-1,k+2,k+1);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return mesh(geo, material);
    }
    return {mesh, oval, rod, turn, line, plate, leaf};
  }

  window.makeHarp = function (m) {
    const g = new T.Group();
    const {oval, rod, turn, line, plate, leaf} = workshop(g);
    const {ivory, gold, white, silver} = m;
    const column = -0.285;
    const base = V(column, 0);
    const plinth = (r, h, y, material) => {
      const o = rod(V(-0.216, y), V(-0.216, y + h), r, material, r * 0.98, 32);
      o.scale.z = 0.66;
    };
    for (const x of [-0.315, -0.117]) {
      for (const sign of [-1, 1]) {
        rod(V(x, 0, sign * 0.06), V(x, 0.032, sign * 0.06), 0.022, silver, 0.016);
        oval(V(x, 0.023, sign * 0.06), 0.025, 0.013, 0.024, gold);
      }
    }
    plinth(0.158, 0.009, 0.026, gold);
    plinth(0.155, 0.032, 0.035, ivory);
    plinth(0.154, 0.004, 0.067, silver);
    plinth(0.15, 0.013, 0.071, white);
    for (let k = 0; k < 7; k++) {
      const pos = V(-0.286 + k * 0.026, 0.048, 0.083);
      rod(pos, pos.clone().add(V(0.009, -0.026, 0.037)), 0.005, gold);
    }

    // Moulded column, flutes, applied gold fillets and a turned crown.
    turn(base, [
      [0.046, 0.076], [0.046, 0.098], [0.039, 0.111], [0.032, 0.122], [0.027, 0.161],
      [0.025, 0.4], [0.024, 0.793], [0.027, 0.828], [0.037, 0.858],
      [0.047, 0.87], [0.047, 0.88], [0.034, 0.894], [0.033, 0.944],
      [0.04, 0.955], [0.038, 0.966], [0.024, 0.974], [0, 0.974]
    ], ivory);
    for (const [y, radius, h] of [
      [0.093, 0.049, 0.009], [0.122, 0.035, 0.005], [0.151, 0.03, 0.007],
      [0.81, 0.027, 0.005], [0.83, 0.031, 0.007], [0.866, 0.049, 0.01],
      [0.882, 0.044, 0.004], [0.949, 0.041, 0.008], [0.964, 0.04, 0.004]
    ]) rod(V(column, y), V(column, y + h), radius, gold, radius, 20);
    oval(V(column, 0.982), 0.016, 0.018, 0.016, gold);
    for (let j = 0; j < 12; j++) {
      const a = j * tau / 12;
      rod(ringPoint(a, 0.026, 0.156).add(base), ringPoint(a, 0.024, 0.812).add(base),
          0.0025, j % 3 ? white : gold, 0.0023, 6);
      const face = ringPoint(a, 1, 0);
      const point = (r, y) => ringPoint(a, r, y).add(base);
      leaf(point(0.024, j % 2 ? 0.788 : 0.769), point(0.049, 0.865), face,
           0.012, 0.013, j % 2 ? white : gold, true);
      leaf(point(0.043, 0.108), point(0.027, j % 2 ? 0.168 : 0.214), face,
           0.009, 0.009, j % 2 ? ivory : gold, true);
      leaf(point(0.042, 0.966), point(0.013, 0.986), face, 0.008, 0.004, gold);
    }
    // Paired volutes roll outwards under the neck.
    for (const sign of [-1, 1]) {
      const curl = [[0.017, 0.808], [0.033, 0.836], [0.055, 0.845], [0.06, 0.861],
                    [0.051, 0.868], [0.044, 0.863], [0.048, 0.856]];
      for (const front of [-1, 1]) {
        line(curl.map(([dx, y]) => V(column + sign * dx, y, front * 0.021)),
             0.0051, gold, 13, 5);
      }
    }

    // Tapered sound chest. The straight upper edge is the bridge for the strings.
    const start = V(-0.246, 0.135), end = V(0.296, 0.797);
    const side = V(0.774, -0.634);
    const bridge = t => start.clone().lerp(end, t);
    const back = t => bridge(t).addScaledVector(side, 0.143 - t * 0.087);
    const chest = [start, end, back(1), back(0.73), back(0.45), back(0.14), back(0), V(-0.221, 0.078)];
    plate(chest, 0.083, 0.008, ivory);
    rod(start, end, 0.013, white, 0.006, 12);
    for (let s of [-1, 1]) {
      const face = (t, r) => bridge(t).addScaledVector(side, r).add(V(0, 0, 0.05 * s));
      rod(face(0.01, 0.005), face(1, 0.005), 0.0036, gold);
      rod(face(0.02, 0.018), face(0.98, 0.018), 0.0022, silver);
      rod(face(0.04, 0.128), face(0.98, 0.046), 0.0029, gold);
      for (let j = 0; j < 4; j++) {
        const t = 0.15 + j * 0.178, r = 0.073 - 0.038 * t;
        const width = 0.016 - t * 0.01;
        const rim = oval(face(t, r), width + 0.004, width * 2.75, 0.003, gold);
        const slot = oval(face(t, r).add(V(0, 0, s * 0.002)), width, width * 2.4, 0.003, m.dark);
        slot.rotation.z = rim.rotation.z = -0.686;
      }
    }

    // The neck has a double curve. Derive the pin positions from the same curve
    // as its carved edge to keep every string connected at both ends.
    const spline = new T.CatmullRomCurve3([
      V(column, 0.915), V(-0.21, 0.937), V(-0.145, 0.92), V(0.012, 0.8),
      V(0.098, 0.783), V(0.23, 0.848), V(0.288, 0.842), V(0.332, 0.793)
    ]);
    const neck = spline.getPoints(42);
    const border = h => neck.map(p => p.clone().add(V(0, h)));
    plate([...border(0.029), ...border(-0.029).reverse()], 0.055, 0.004, ivory);
    for (const h of [-0.024, 0.025]) {
      for (const s of [-1, 1]) {
        line(neck.map(p => p.clone().add(V(0, h, s * 0.032))), 0.0036, gold, 44);
      }
    }
    // A continuous gilt laurel frieze follows the wave of the neck above the pins.
    for (const s of [-1, 1]) {
      const relief = (t, lift) => spline.getPointAt(t).add(V(0, lift, s * 0.032));
      for (let i = 0; i < 15; i++) {
        const u = 0.057 + i * 0.061;
        const forward = i < 8 ? 1 : -1;
        leaf(relief(u, 0.009), relief(u + 0.044 * forward, 0.019),
             V(0, 0, s), 0.0057, 0.005, gold);
      }
    }
    const strings = [];
    for (let i = 0; i < 47; i++) {
      const t = 0.048 + i * 0.873 / 46;
      const bottom = bridge(t);
      const k = neck.findIndex(p => p.x >= bottom.x);
      const a = neck[k - 1], b = neck[k];
      const pin = a.clone().lerp(b, (bottom.x - a.x) / (b.x - a.x));
      pin.y -= 0.005;
      const midi = i + 43;
      const tone = midi % 12 === 0 ? gold : midi % 12 === 5 ? silver : m.string;
      strings.push({bottom, pin, midi, color: tone.color, start: -Infinity, strength: 0, life: 1});
      rod(pin.clone().add(V(0, 0, -0.037)), pin.clone().add(V(0, 0, 0.037)),
          0.0039, i % 2 === 0 ? gold : silver, 0.0039, 8);
    }
    for (const s of [-1, 1]) {
      const disk = V(column, 0.914, s * 0.035);
      oval(disk, 0.032, 0.032, 0.008, gold);
      oval(disk.add(V(0, 0, s * 0.006)), 0.028, 0.028, 0.005, ivory);
      disk.z += 0.005 * s;
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8;
        leaf(disk, disk.clone().add(V(0.027 * Math.cos(a), 0.027 * Math.sin(a))),
             V(0, 0, s), 0.0066, 0.006, gold);
      }
      oval(disk.add(V(0, 0, s * 0.005)), 0.008, 0.008, 0.005, white);
    }
    finish(g);
    addStrings(g, strings, m);
    return g;
  };

  // A single dynamic mesh for the full 43–89 range of this sample bank.
  // Endpoints stay attached to the soundboard and tuning pins at all times.
  const courses = 12, sides = 5;
  function addStrings(g, strings, materials) {
    const geo = new T.BufferGeometry();
    const size = strings.length * (courses + 1) * sides;
    for (const name of ['position', 'normal', 'color']) {
      const attr = new T.BufferAttribute(new Float32Array(size * 3), 3);
      if (name !== 'normal') attr.setUsage(T.DynamicDrawUsage);
      geo.setAttribute(name, attr);
    }
    const indices = [];
    for (let i = 0; i < strings.length; i++) {
      const offset = i * (courses + 1) * sides;
      const wire = strings[i];
      wire.offset = offset;
      for (let h = 0; h <= courses; h++) {
        for (let j = 0; j < sides; j++) {
          const k = offset + h * sides + j;
          geo.attributes.normal.setXYZ(k, Math.cos(tau * j / sides), 0, Math.sin(tau * j / sides));
          if (h === courses) continue;
          const next = offset + h * sides + (j + 1) % sides;
          indices.push(k, k + sides, next, next, k + sides, next + sides);
        }
      }
      deformString(geo, wire, 0, 0, 0);
    }
    geo.setIndex(indices);
    const mat = materials.string.clone();
    mat.vertexColors = true;
    mat.color.set(0xffffff);
    mat.metalness = 0.35;
    g.add(new T.Mesh(geo, mat));
    g.userData.harp = {strings, geo, last: null};
  }

  function deformString(geo, wire, swing, glow, age) {
    const {position, normal, color} = geo.attributes;
    const {bottom, pin, offset, midi, color: base} = wire;
    for (let i = 0; i <= courses; i++) {
      const t = i / courses;
      const bow = Math.sin(Math.PI * t);
      const deflection = swing * bow * (1 + 0.19 * Math.cos(Math.PI * t));
      const radius = 0.0015 - 0.00048 * (midi - 43) / 46 + 0.0029 * glow * bow;
      const y = bottom.y + (pin.y - bottom.y) * t;
      const light = glow * (0.65 + 0.65 * bow + 1.9 * Math.exp(-54 * (t - age * 3.1) ** 2));
      for (let j = 0; j < sides; j++) {
        const k = offset + i * sides + j;
        position.setXYZ(k, bottom.x + deflection * 0.58 + normal.getX(k) * radius, y,
          deflection + normal.getZ(k) * radius);
        color.setXYZ(k, base.r + light * 2.7, base.g + light * 1.23, base.b + light * 0.31);
      }
    }
  }

  window.animateHarp = (body, state) => {
    const h = body.userData.harp;
    const {time, hit, velocity, duration, midi, age, upcoming} = state;
    if (age >= 0 && age < 2 && hit !== h.last) {
      const wire = h.strings[Math.round(midi) - 43];
      if (wire) {
        wire.start = time - age;
        wire.life = 0.6 + Math.min(1, duration) * 0.65;
        wire.strength = Math.sqrt(sat(velocity));
        wire.phase = wire.pull || 0;
      }
      h.last = hit;
    }
    let dirty = false;
    for (const wire of h.strings) {
      const elapsed = time - wire.start;
      const moving = elapsed >= 0 && elapsed < wire.life;
      const lead = upcoming?.midi === wire.midi ? upcoming.at - time : Infinity;
      const pull = lead >= 0 ? ease(sat(1 - lead / 0.064)) : 0;
      const active = moving || pull > 0;
      if (!active && !wire.active) continue;
      const decay = moving ? wire.strength * Math.exp(-elapsed * 4.6 / wire.life) : 0;
      // A slowed first mode plus a shorter second mode keeps motion legible at 60 Hz.
      const a = moving ? tau * elapsed * (5.3 + (wire.midi - 43) * 0.12) : 0;
      const wave = Math.sin(a + 1.57 * (wire.phase || 0)) + 0.17 * Math.sin(2 * a);
      const deflection = 0.0125 * (wave * decay + pull * Math.sqrt(sat(upcoming?.velocity || 0)));
      deformString(h.geo, wire, deflection, decay + pull * 0.4, elapsed);
      wire.active = active;
      wire.pull = pull;
      dirty = true;
    }
    if (dirty) {
      h.geo.attributes.position.needsUpdate = true;
      h.geo.attributes.color.needsUpdate = true;
    }
  };

  window.makeDrum = function (m) {
    const g = new T.Group();
    const {mesh, turn, rod, oval, line, leaf} = workshop(g);
    const {white, ivory, gold, silver, dark} = m;
    const origin = V(0, 0);
    const tier = (r, y, height, mat, n = 48) =>
      rod(V(0, y), V(0, y + height), r, mat, r, n);
    // The kettle floats in its cradle, below a separate tension hoop and skin.
    turn(origin, [
      [0, 0.237], [0.089, 0.243], [0.165, 0.264], [0.248, 0.314],
      [0.311, 0.38], [0.365, 0.467], [0.391, 0.565], [0.406, 0.691],
      [0.412, 0.818], [0.412, 0.903], [0.42, 0.95], [0.42, 0.975]
    ], ivory, 48);
    tier(0.424, 0.899, 0.024, gold);
    tier(0.427, 0.923, 0.024, dark);
    tier(0.44, 0.947, 0.029, silver);
    tier(0.445, 0.976, 0.009, gold);
    turn(origin, [[0.432, 0.985], [0.432, 0.992]], ivory, 64);
    turn(origin, [[0.434, 0.992], [0.434, 0.999], [0.431, 1]], gold, 64);
    tier(0.412, 0.625, 0.032, silver);
    tier(0.414, 0.653, 0.009, gold);
    turn(origin, [[0.41, 0.617], [0.412, 0.625]], gold, 48);
    turn(origin, [[0.414, 0.872], [0.414, 0.88]], gold, 48);
    tier(0.13, 0.232, 0.024, gold, 24);
    tier(0.11, 0.172, 0.06, silver, 24);
    tier(0.12, 0.166, 0.018, dark, 24);
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * tau / 8;
      const p = (r, y) => ringPoint(a, r, y);
      rod(p(0.422, 0.64), p(0.456, 0.965), 0.009, gold, 0.009, 8);
      rod(p(0.425, 0.654), p(0.431, 0.718), 0.016, silver, 0.012, 8);
      rod(p(0.393, 0.64), p(0.428, 0.64), 0.023, silver, 0.022, 8);
      rod(p(0.423, 0.96), p(0.461, 0.96), 0.022, silver, 0.019, 8);
      rod(p(0.456, 0.973), p(0.456, 0.998), 0.014, gold, 0.014, 6);
      rod(p(0.444, 0.855), p(0.448, 0.897), 0.015, silver, 0.018, 8);
      rod(p(0.448, 0.897), p(0.449, 0.908), 0.02, gold, 0.02, 6);
      rod(p(0.427, 0.64), p(0.441, 0.64), 0.014, gold, 0.014, 6);
      const mid = a - tau / 16;
      const outward = ringPoint(mid, 1, 0);
      const center = ringPoint(mid, 0.416, 0.793);
      // Chased fan ornaments between the tuning bolts, in alternating sizes.
      for (let k = -2; k <= 2; k++) {
        const length = k === 0 ? 0.073 : 0.07 - Math.abs(k) * 0.015;
        const tip = ringPoint(mid + k * 0.078, 0.417, 0.793 + length);
        leaf(center, tip, outward, 0.011, 0.009, k % 2 ? white : gold);
      }
      rod(center, ringPoint(mid, 0.428, 0.793), 0.015, gold, 0.009, 8);
      leaf(center, ringPoint(mid, 0.409, 0.718), outward, 0.012, 0.009, gold);
      if (i % 2 === 0) {
        line([p(0.095, 0.192), p(0.276, 0.285), p(0.396, 0.445), p(0.428, 0.655)], 0.018, silver, 14, 8);
        line([p(0.067, 0.204), p(0.189, 0.15), p(0.333, 0.087), p(0.367, 0.07)], 0.023, silver, 10, 8);
        rod(p(0.367, 0.047), p(0.367, 0.083), 0.023, gold);
        const axle = V(Math.cos(a), 0, -Math.sin(a));
        const wheel = (half, r, mat) => rod(p(0.367, 0.045).addScaledVector(axle, -half),
          p(0.367, 0.045).addScaledVector(axle, half), r, mat, r, 16);
        wheel(0.019, 0.045, dark);
        wheel(0.022, 0.029, silver);
        wheel(0.025, 0.012, gold);
      }
    }
    rod(V(0, 0.18), V(0, 0.073, 0.344), 0.022, silver);
    const pedal = mesh(new T.BoxGeometry(0.108, 0.023, 0.2), dark, V(0, 0.074, 0.375));
    pedal.rotation.x = 0.24;
    for (let k = -2; k <= 2; k++) {
      const tread = mesh(new T.BoxGeometry(0.096, 0.007, 0.014), gold, V(0, 0.089 - k * 0.008, 0.375 + k * 0.033));
      tread.rotation.x = 0.24;
    }
    finish(g);
    const membrane = new T.RingGeometry(0, 0.432, 56, 14);
    membrane.rotateX(-Math.PI / 2);
    const skin = new T.Mesh(membrane, white.clone());
    skin.position.y = 1;
    membrane.attributes.position.setUsage(T.DynamicDrawUsage);
    g.add(skin);
    const sticks = [];
    for (const s of [-1, 1]) {
      const stick = new T.Group();
      const w = workshop(stick);
      w.rod(V(0, 0, -0.064), V(0, 0, 0.551), 0.014, ivory, 0.009);
      w.rod(V(0, 0, -0.067), V(0, 0, 0.056), 0.015, silver);
      w.rod(V(0, 0, 0.449), V(0, 0, 0.483), 0.013, gold);
      w.rod(V(0, 0, 0.466), V(0, 0, 0.486), 0.016, silver);
      w.oval(V(0, 0, 0.538), 0.055, 0.055, 0.055, white, 20);
      finish(stick);
      stick.position.set(s * 0.272, 1.174, -0.406);
      stick.rotation.order = 'YXZ';
      stick.rotation.y = -s * 0.26;
      stick.rotation.x = -0.101 + 0.018 * s;
      stick.userData.rest = stick.rotation.x;
      sticks.push(stick);
      g.add(stick);
    }
    g.userData.mallets = sticks;
    g.userData.drum = {skin, last: null, nextHand: 0, strokes: [null, null], ringing: false};
    return g;
  };

  // Rotation about the handle brings the felt exactly to the skin at y = 1.
  const contact = Math.asin((1.174 - 1 - 0.055) / 0.538);
  function strokeAngle(stroke, rest, time) {
    if (!stroke) return rest;
    const t = time - stroke.at;
    if (t < 0) {
      const travel = stroke.at - stroke.begin;
      const p = sat(1 + t / Math.max(0.001, travel));
      const lift = sat((travel - 0.055) / 0.075) * (0.08 + stroke.power * 0.18);
      return stroke.from + (contact - stroke.from) * p * p - lift * Math.sin(Math.PI * p) ** 2;
    }
    if (t > 0.88) return rest;
    const power = stroke.power;
    const omega = 17 + 7 * power;
    return rest + (contact - rest) * Math.exp(-(10 - 3.1 * power) * t) *
      (Math.cos(omega * t) - 0.28 * Math.sin(omega * t));
  }

  function flexSkin(drum, age, velocity, midi) {
    const {geometry, material} = drum.skin;
    const pos = geometry.attributes.position;
    const active = age >= 0 && age < 0.69;
    if (!active && !drum.ringing) return;
    const amplitude = active ? Math.sqrt(sat(velocity)) * Math.exp(-9.4 * age) : 0;
    const phase = active ? tau * (9 + (midi - 34) * 0.31) * age : 0;
    const impulse = amplitude * ease(sat(age / 0.012));
    const x0 = drum.nextHand === 1 ? -0.137 : 0.137;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const r = Math.sqrt(x * x + z * z) / 0.432;
      const path = Math.hypot(x - x0, z - 0.1);
      const wave = Math.cos(phase - path * 14) * Math.exp(-path * 2.8);
      const flex = -impulse * (1 - r * r) * (0.003 * Math.cos(phase) + 0.009 * wave);
      pos.setY(i, flex);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    material.emissive.setRGB(0.39 * amplitude, 0.175 * amplitude, 0.041 * amplitude);
    drum.ringing = active;
  }

  window.animateDrum = (body, state) => {
    const {drum, mallets} = body.userData;
    const {hit, age, time, velocity, midi, upcoming} = state;
    if (hit !== drum.last && age >= 0 && age < 0.9) {
      const hand = drum.nextHand;
      drum.strokes[hand] = {hit, at: time - age, power: Math.sqrt(sat(velocity))};
      drum.last = hit;
      drum.nextHand = 1 - hand;
    }
    const index = drum.nextHand;
    if (upcoming && upcoming.hit !== drum.last && upcoming.hit !== drum.strokes[index]?.hit &&
        upcoming.at - time <= 0.163 && upcoming.at > time) {
      drum.strokes[index] = {
        hit: upcoming.hit, at: upcoming.at, begin: time, from: mallets[index].rotation.x,
        power: Math.sqrt(sat(upcoming.velocity))
      };
    }
    for (let i = 0; i < mallets.length; i++) {
      const stick = mallets[i];
      const stroke = drum.strokes[i];
      if (stroke && stroke.at > time && stroke.hit !== upcoming?.hit) drum.strokes[i] = null;
      stick.rotation.x = strokeAngle(drum.strokes[i], stick.userData.rest, time);
    }
    flexSkin(drum, age, velocity, midi);
  };
})();
