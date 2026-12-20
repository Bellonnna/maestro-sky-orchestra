// All measurements are relative to the height of each instrument.
(function () {
  'use strict';
  const mechanisms = new WeakMap();

  function moveBank(bank, strokes, shimmer) {
    const {parts, pivots, axis, travel} = bank;
    for (let i = 0; i < pivots.length; i++) {
      const p = pivots[i];
      p.rotation[axis] = bank.rest + travel * (strokes[i].value + shimmer);
      p.updateMatrix();
      for (const batch of parts) batch.setMatrixAt(i, p.matrix);
    }
    for (const batch of parts) batch.instanceMatrix.needsUpdate = true;
  }

  // Model the key travel of an open-key woodwind across registers. The
  // clarinet's register vent raises a twelfth, the flute overblows an octave.
  function fingering(kind, midi, strokes) {
    if (kind === 'horn') {
      // F side, written G3..F#4. Neighboring partials share valve combinations.
      const written = midi + 7;
      const code = written < 55 ? [0,7,5,6,3,1,2][Math.max(0,written-48)] :
        [0,6,3,1,2,0,3,1,2,0,1,2][(written - 55) % 12];
      for (let i = 0; i < 3; i++) strokes[i].down = !!(code & (1 << i));
      return;
    }
    const flute = kind === 'flute';
    const index = midi - (flute ? 60 : 50);
    const upper = index >= (flute ? 12 : 19);
    const vent = Math.max(0, flute ? index % 12 : index % 19);
    const open = flute ? vent + (vent > 2 ? 1 : 0) : Math.round(vent * .64);
    for (let i = 0; i < strokes.length; i++) {
      const registerKey = i === strokes.length - 1;
      strokes[i].down = registerKey ? !upper : i >= open;
    }
  }

  window.animateWind = function animateWind(body, state) {
    const mech = mechanisms.get(body);
    if (!mech) return;
    const {kind, strokes, banks, gleam} = mech;
    const {age, duration, velocity, time, upcoming} = state;
    const active = age >= 0 && age < duration && velocity > 0;
    // Players prepare the keys just before the air column starts speaking.
    const lead = kind === 'horn' ? .051 : .036;
    const preparing = upcoming && upcoming.at - time < lead;
    const targetNote = preparing ? upcoming : state;
    if ((active || preparing) && targetNote.hit !== mech.hit) {
      fingering(kind, Math.round(targetNote.midi), strokes);
      mech.hit = targetNote.hit;
    }
    // Analytic damped springs retain both position and speed across attacks.
    // There is no reset when two successive notes use the same finger.
    const dt = Math.min(.05, Math.max(0, state.dt));
    const spring = kind === 'horn' ? 53 : 79;
    const decay = Math.exp(-spring * dt);
    let moving = false;
    for (const s of strokes) {
      const target = (active || preparing) && s.down ? 1 : 0;
      const delta = s.value - target;
      if (!delta && !s.speed) continue;
      const slope = s.speed + delta * spring;
      s.value = target + (delta + slope * dt) * decay;
      s.speed = (s.speed - slope * spring * dt) * decay;
      if (Math.abs(s.value - target) < .0002 && Math.abs(s.speed) < .015) {
        s.value = target;
        s.speed = 0;
      }
      moving = true;
    }
    // Let the metal highlights respond to the slower breath envelope, well
    // below the audio frequency, without shaking the instrument itself.
    const strength = active ? velocity * (.82 + .18 * Math.exp(-age * 11)) : 0;
    mech.breath += (strength - mech.breath) * -Math.expm1(-dt * (active ? 24 : 12));
    if (mech.breath < .0005) mech.breath = 0;
    const vibration = Math.sin(time * 28 + mech.phase) * mech.breath;
    if (gleam.emissive) gleam.emissiveIntensity = .13 * mech.breath + .024 * vibration;
    if (moving || mech.breath || mech.vibrating) {
      for (const bank of banks) moveBank(bank, strokes, .009 * vibration);
    }
    mech.vibrating = mech.breath > 0;
  };

  window.makeWind = function makeWind(kind, m) {
    const T = window.THREE, pi = Math.PI, tau = pi * 2;
    const Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
    const vec = p => new T.Vector3(...p);
    const model = new T.Group();
    let assembly = model;
    const gleam = m.gold.clone();
    gleam.emissive.setHex(0xffbf69);
    gleam.emissiveIntensity = 0;
    const mech = {kind, gleam, banks: [], strokes: [], breath: 0, phase: Math.random() * tau};
    // A single instanced draw per surface finish for an entire set of keys.
    // Keep the rigid instrument separate so none of its vertices are re-uploaded.
    function bank(anchors, axis, travel, make, rest=0) {
      const pivots = anchors.map(([x,y,z,twist=0], i) => {
        const p = new T.Object3D();
        p.position.set(x,y,z);
        p.rotation.order = 'ZYX';
        p.rotation.z = twist;
        mech.strokes[i] ??= {value:0, speed:0, down:false};
        return p;
      });
      assembly = new T.Group();
      make();
      if (window.batchModel) window.batchModel(assembly);
      const parts = assembly.children.map(mesh => {
        mesh.updateMatrix();
        mesh.geometry.applyMatrix4(mesh.matrix);
        const copies = new T.InstancedMesh(mesh.geometry,mesh.material,pivots.length);
        copies.instanceMatrix.setUsage(T.DynamicDrawUsage);
        return copies;
      });
      assembly = model;
      const entry = {parts, pivots, axis, travel, rest};
      mech.banks.push(entry);
      moveBank(entry, mech.strokes, 0);
    }
    function add(shape, mat, at = [0, 0, 0]) {
      const part = new T.Mesh(shape, mat);
      part.position.set(...at);
      assembly.add(part);
      return part;
    }
    function rod(a, b, r, mat, n = 8, top = r) {
      const mid = vec(a).lerp(vec(b), .5);
      const axis = vec(b).sub(vec(a));
      const piece = add(new T.CylinderGeometry(top, r, axis.length(), n), mat, mid.toArray());
      piece.quaternion.setFromUnitVectors(Y, axis.normalize());
      return piece;
    }
    function ball(at, r, mat, aspect = [1, 1, 1]) {
      const o = add(new T.SphereGeometry(r, 12, 6), mat, at);
      o.scale.set(...aspect);
      return o;
    }
    function ring(at, r, thickness, mat, axis = Z, sides = 16) {
      const o = add(new T.TorusGeometry(r, thickness, 6, sides), mat, at);
      o.quaternion.setFromUnitVectors(Z, axis);
      return o;
    }
    // Radius and height pairs running from the lower rim to the top.
    function turn(mat, ...profile) {
      return add(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 24), mat);
    }
    function tube(points, r, mat, steps = 20) {
      const path = new T.CatmullRomCurve3(points.map(vec));
      return add(new T.TubeGeometry(path, steps, r, 8, false), mat);
    }
    function frenchHorn() {
      // The main pipe grows from the valve bank into the throat of the bell.
      const coil = [[.085, .055, .018], [.19, .064, .012]];
      for (let i = 0; i <= 86; i++) {
        const t = i / 86, theta = 1.34 - (1 - t) * (2 * tau + 1.08);
        const radius = .266 + t * .179;
        coil.push([Math.cos(theta) * radius, Math.sin(theta) * radius, .007 - .064 * t]);
      }
      tube(coil, .026, m.gold, 147);
      const spine = new T.CatmullRomCurve3([vec(coil.at(-1)),
        vec([-.081, .469, -.044]), vec([-.30, .507, .001]),
        vec([-.47, .535, .092]), vec([-.596, .566, .213])]);
      const count = 34, sides = 48;
      const frame = spine.computeFrenetFrames(count, false);
      const flare = u => .026 + .034 * u + .03 * u * u + .083 * u ** 4 + .171 * u ** 12;
      function spunBell(inside) {
        const position = [], uv = [], index = [];
        for (let j = 0; j <= count; j++) {
          const t = 1 - (1 - j / count) ** 1.58;
          const center = spine.getPointAt(t);
          const tangent = spine.getTangentAt(t);
          const step = Math.min(count - 1, Math.floor(t * count));
          const n = frame.normals[step].clone().lerp(frame.normals[step+1], t * count - step)
            .projectOnPlane(tangent).normalize();
          const b = tangent.clone().cross(n);
          const r = flare(t) - (inside ? .005 : 0);
          for (let k = 0; k < sides; k++) {
            const a = tau * k / sides;
            const v = center.clone().addScaledVector(n, r * Math.cos(a)).addScaledVector(b, r * Math.sin(a));
            position.push(v.x, v.y, v.z);
            uv.push(k / sides, t);
            if (j === count) continue;
            const p = j * sides + k, q = j * sides + (k + 1) % sides;
            if (inside) index.push(p, p + sides, q, q, p + sides, q + sides);
            else index.push(p, q, p + sides, q, q + sides, p + sides);
          }
        }
        const shape = new T.BufferGeometry();
        shape.setAttribute('position', new T.Float32BufferAttribute(position, 3));
        shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        shape.setIndex(index);
        shape.computeVertexNormals();
        add(shape, inside ? gleam : m.gold);
      }
      spunBell(false);
      spunBell(true);
      ring(spine.getPointAt(1).toArray(), flare(1) - .002, .009, m.gold, spine.getTangentAt(1), 64);
      ring(spine.getPointAt(.966).toArray(), flare(.966), .002, m.silver, spine.getTangentAt(.966), 48);
      for (const t of [.022, .047, .35]) {
        ring(spine.getPointAt(t).toArray(), flare(t), .004, m.silver, spine.getTangentAt(t), 20);
      }
      // Leadpipe and the flared mouthpiece, on the player's right.
      tube([[-.135, .025, .068], [-.265, .073, .074], [-.255, .226, .07],
        [-.057, .342, .049], [.185, .429, .027], [.498, .544, .028]], .015, m.gold, 42);
      rod([.44,.523,.028], [.523,.553,.028], .022, m.silver);
      const cup = turn(m.silver,[.019,0],[.021,.025],[.037,.050],[.042,.074],
        [.035,.074],[.030,.056],[.010,.025]);
      cup.position.set(.522,.553,.028);
      cup.quaternion.setFromUnitVectors(Y,vec([1,.37,0]).normalize());
      rod([.541,.560,.028],[.544,.561,.028],.011,m.hole,12);
      ring([.592,.579,.028], .041, .008, m.silver, vec([1,.37,0]).normalize());
      // Return bends, paired tuning slides and braces.
      tube([[-.087,.026,.009],[-.20,.192,-.002],[-.026,.262,-.003],[.221,.255,.011],
        [.325,.20,.026],[.331,.136,.032],[.273,.108,.035],[.076,.088,.031]], .018, m.gold, 36);
      tube([[.084,.006,.057],[.219,-.031,.073],[.248,-.187,.081],[.173,-.249,.075],
        [-.072,-.25,.073],[-.161,-.186,.072],[-.169,-.023,.075]], .018, m.gold, 36);
      rod([-.395,-.132,-.052],[-.252,-.088,.014],.012,m.silver);
      rod([.251,-.103,.006],[.407,-.166,-.054],.013,m.silver);
      rod([.28,.326,-.042],[.315,.476,.031],.012,m.gold);
      const levers = [], rotors = [];
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * .112, y = .01 + .145 * x;
        const d = .125 + .024 * i;
        tube([[x-.031,y,.086],[x-.031,-d,.086],[x,-d-.028,.086],
          [x+.031,-d,.086],[x+.031,y,.086]], .012, m.gold, 16);
        for (const dx of [-.031, .031]) {
          rod([x+dx,y-.044,.086], [x+dx,-d+.025,.086], .015, m.silver);
        }
        rod([x,y,-.01],[x,y,.14],.052,m.gold,18);
        rod([x,y,.14],[x,y,.153],.045,m.silver,18);
        ring([x,y,.154],.04,.005,m.gold);
        rod([x,y,.153],[x,y,.17],.026,m.gold,16);
        rotors.push([x,y,.172]);
        levers.push([x-.016,y+.062,.191,Math.atan(.145)]);
      }
      rod([-.19,.047,.191],[.16,.098,.191],.010,m.gold);
      for (const x of [-.18,.15]) {
        const y = .074 + x*.145;
        rod([x,y,.04],[x,y,.191],.009,m.silver);
        ball([x,y,.191],.014,m.gold);
      }
      bank(levers, 'x', -.47, () => {
        rod([-.023,0,0],[.023,0,0],.014,m.silver);
        rod([.007,-.053,.008], [0,0,0], .008,m.silver);
        rod([0,0,0],[-.014,.083,.028],.009,m.silver,10,.012);
        ball([-.014,.083,.028],.033,m.silver,[1.32,.79,.29]);
        ball([-.014,.083,.033],.030,m.ivory,[1.28,.76,.30]);
      });
      bank(rotors, 'z', -1.45, () => {
        rod([0,0,0],[0,0,.008],.019,m.silver,12);
        rod([-.012,0,.008],[.012,0,.008],.002,m.dark);
      });
      ring([.195,.011,.081],.049,.011,m.gold);
    }

    function woodwind(flute) {
      const radius = flute ? .0148 : .0215;
      const metal = flute ? m.silver : m.gold;
      const accent = flute ? m.gold : m.silver;
      const joint = (h, width, r, mat) => turn(mat,
        [r-.003,h],[r,h+.0015],[r,h+width-.0015],[r-.003,h+width]);
      if (flute) {
        turn(m.silver,[.012,0],[radius,.001],[radius,.66],[.015,.69],[.0137,.984],[0,.984]);
        for (const y of [0,.157,.177,.658,.683,.965,.978]) joint(y,.009,.0176,m.gold);
        joint(.985,.013,.015,m.silver);
        turn(m.gold,[.014,.996],[.012,1],[0,1]);
        ball([0,.923,.013],.022,m.gold,[.68,1,.30]);
        ball([0,.923,.019],.008,m.dark,[.76,1,.19]);
        ring([0,.923,.019],.007,.001,m.silver).scale.y = 1.25;
      } else {
        // Separate the inside of the bell, rim, barrel and beak.
        turn(m.dark,[.009,.168],[.013,.084],[.021,.045],[.035,.013],[.043,0]);
        turn(m.ivory,[.043,0],[.05,.002],[.049,.008],[.038,.025],[.03,.047],
          [.024,.084],[radius,.139],[radius,.745],[.025,.778],[.025,.817],
          [.023,.858],[.018,.875]);
        for (const h of [0,.146,.448,.464,.748,.851]) joint(h,.012,h===0?.051:.0257,m.gold);
        turn(m.dark,[.019,.862],[.022,.875],[.019,.903],[.015,.944],[.01,.995],[.008,1],[0,1]);
        const reed = add(new T.BoxGeometry(.017,.103,.003), m.ivory,[0,.945,.013]);
        reed.rotation.x = -.105;
        for (const y of [.888,.911]) joint(y,.009,.023,m.gold);
        for (const y of [.892,.915]) {
          rod([.019,y,-.005],[.030,y,-.005],.003,m.gold);
          ball([.030,y,-.005],.0045,m.silver,[.75,1.16,1.16]);
        }
      }
      const dx = radius * 1.03, z = radius * .89;
      const low = flute ? .037 : .17, high = flute ? .64 : .732;
      // Axles on both sides. The lifted keywork casts real contact shadows.
      for (const s of [-1, 1]) {
        const p = s * dx;
        rod([p,low,z],[p,high,z],.0025,accent);
        for (let i = 0; i <= 4; i++) {
          const y = low + i * (high - low) / 4;
          rod([p*.74,y,z*.52],[p,y,z+.003],.0033,metal);
          ball([p,y,z],.004,m.silver);
        }
      }
      const keys = flute ? [.052,.095,.132,.208,.249,.283,.32,.357,.401,.449,.493,.529,.574,.613] :
        [.188,.222,.265,.322,.376,.412,.502,.559,.615,.651,.687,.716];
      const r = flute ? .011 : .013;
      const hinges = keys.map((y, i) => {
        const s = i%3===1 ? -1 : 1;
        rod([0,y,radius*.8],[0,y,radius+.005],r,metal,12);
        rod([0,y,radius+.004],[0,y,radius+.0055],r*.81,m.hole,12);
        rod([s*dx,y-.009,z],[s*dx,y+.009,z],.0036,metal);
        return [s*dx,y,z,s > 0 ? 0 : pi];
      });
      const lift = flute ? .42 : .39;
      bank(hinges,'y',-lift, () => {
        const dz = radius + .006 - z;
        rod([0,0,0],[-dx,0,dz+.002],.0028,m.silver);
        rod([-dx,0,dz],[-dx,0,dz+.004],r*.97,gleam,16);
        ring([-dx,0,dz+.004],r*.83,.0018,m.silver,Z,16);
        ball([-dx,0,dz+.004],r*.63,flute?m.silver:m.dark,[1,1,.26]);
      }, lift);
      for (let i = 0; i < 5; i++) {
        const s = i%2===0 ? 1 : -1;
        const y = low + .07 + i * .094;
        rod([s*dx,y,z],[s*dx*1.42,y+.041,z+.004],.0026,accent);
        ball([s*dx*1.42,y+.041,z+.004],.0085,metal,[.87,1.83,.45]);
      }
    }
    if (kind === 'horn') frenchHorn();
    else woodwind(kind === 'flute');
    if (window.batchModel) window.batchModel(model);
    for (const b of mech.banks) model.add(...b.parts);
    const bounds = new T.Box3().setFromObject(model);
    const center = bounds.getCenter(new T.Vector3());
    const ratio = 1 / (bounds.max.y - bounds.min.y);
    model.scale.setScalar(ratio);
    model.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(ratio);
    const root = new T.Group();
    root.add(model);
    mechanisms.set(root, mech);
    return root;
  };
})();
