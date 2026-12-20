// Instrument coordinates: y runs from the saddle to the scroll, +z faces the audience.
window.makeString = function makeString(kind, m) {
  const T = window.THREE, V = T.Vector3;
  const body = new T.Group(), bow = new T.Group();
  const bass = kind === 'bass', cello = kind === 'cello', large = bass || cello;
  // Body length, breadth factor, half rib depth, bridge position, nut position, bow length.
  const [L, breadth, rib, bridge, nut, bowLength] = {
    violin: [.598, 1, .026, .266, .817, 1.235],
    viola: [.614, 1.015, .031, .271, .822, 1.105],
    cello: [.628, 1.065, .049, .275, .844, .587],
    bass: [.596, 1.115, .053, .277, .836, .406]
  }[kind];
  const width = L * breadth, arch = large ? .022 : .026;
  function mesh(geometry, material, at, parent = body) {
    const obj = new T.Mesh(geometry, material);
    if (at) obj.position.set(...at);
    parent.add(obj);
    return obj;
  }
  function oval(at, radii, mat, sides = 10, parent) {
    const p = mesh(new T.SphereGeometry(1, sides, 6), mat, at, parent);
    p.scale.set(...radii);
    return p;
  }
  function rod(a, b, r, mat, other = r, sides = 8, parent) {
    const p = new V(...a), q = new V(...b), dir = q.clone().sub(p);
    const obj = mesh(new T.CylinderGeometry(other, r, dir.length(), sides), mat, null, parent);
    obj.position.lerpVectors(p, q, .5);
    obj.quaternion.setFromUnitVectors(new V(0, 1, 0), dir.normalize());
    return obj;
  }
  function tube(points, r, mat, segments, parent) {
    const path = new T.CatmullRomCurve3(points.map(p => new V(...p)));
    return mesh(new T.TubeGeometry(path, segments, r, 6), mat, null, parent);
  }
  function sheet(rows, mat, reverse = false) {
    const cols = rows[0].length, idx = [], geo = new T.BufferGeometry();
    for (let j = 1; j < rows.length; j++) {
      for (let i = 1; i < cols; i++) {
        const d = j * cols + i, a = d - cols - 1, b = a + 1, c = d - 1;
        if (reverse) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return mesh(geo, mat);
  }
  function plate(shape, thickness, mat, at, bevel = .0012, parent) {
    return mesh(new T.ExtrudeGeometry(shape, {
      depth: thickness, bevelEnabled: !!bevel, bevelSegments: 1, bevelSize: bevel,
      bevelThickness: bevel, curveSegments: 5
    }), mat, at, parent);
  }

  // Half outline. More stations around the corners preserve the hooked C-bouts.
  const outline = new T.Path();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(.145, .002, .287, .063, .288, .213);
  outline.bezierCurveTo(.289, .292, .228, .355, .209, .371);
  outline.bezierCurveTo(.199, .381, .208, .394, .215, .396);
  outline.bezierCurveTo(.179, .405, .145, .431, .145, .506);
  outline.bezierCurveTo(.145, .572, .165, .620, .199, .626);
  outline.bezierCurveTo(.186, .639, .174, .644, .188, .664);
  outline.bezierCurveTo(.211, .695, .239, .733, .237, .800);
  if (bass) outline.bezierCurveTo(.229, .889, .078, .948, .043, .987);
  else outline.bezierCurveTo(.231, .921, .162, .98, .043, .994);
  outline.lineTo(0, 1);
  const stations = outline.getPoints(7);
  const edge = rib + .004;
  function crown(x, y, w) {
    // A smooth waist avoids carrying the sharp corner points into the arch.
    const waist = .132 + (y < .51 ? .133 : .098) * (1 - Math.exp(-(((y - .51) / .168) ** 2)));
    const u = x / Math.max(.001, Math.min(waist, w));
    return arch * Math.pow(Math.max(0, Math.sin(Math.PI * y)), .68)
      * Math.pow(Math.max(0, 1 - u * u), 1.44);
  }
  function surface(x, y) {
    const p = y / L;
    const k = Math.max(1, stations.findIndex(v => v.y >= p));
    const a = stations[k - 1], b = stations[k];
    const w = a.x + (b.x - a.x) * (p - a.y) / (b.y - a.y);
    return edge + crown(x / width, p, w);
  }
  for (const sign of [1, -1]) {
    // Arch each plate across its width, independent of the depth of the ribs.
    sheet(stations.map(({x, y}) => Array.from({length: 15}, (_, i) => {
      const u = (i - 7) / 7;
      return [x * width * u, y * L, sign * (edge + crown(u * x, y, x))];
    })), sign > 0 ? m.white : m.ivory, sign < 0);
  }
  const perimeter = stations.concat(stations.slice(0, -1).reverse().map(v => new T.Vector2(-v.x, v.y)));
  function ring(inset, z, raised = false) {
    return perimeter.map(({x,y}, i) => {
      const prev = perimeter[i ? i - 1 : perimeter.length - 2];
      const next = perimeter[i < perimeter.length - 1 ? i + 1 : 1];
      const dx = (next.x - prev.x) * width, dy = (next.y - prev.y) * L;
      const d = Math.hypot(dx, dy);
      const a = x * width - inset * dy / d, b = y * L + inset * dx / d;
      return [a, b, raised ? surface(a, b) + z : z];
    });
  }
  sheet([ring(.0025, -rib), ring(.0025, rib)], m.ivory);
  for (const s of [1, -1]) {
    sheet([ring(.0025, s * rib), ring(-.001, s * (rib + .0008)),
           ring(-.001, s * (edge - .001)), ring(0, s * edge)], m.white, s < 0);
    sheet([ring(-.00115, s * (rib + .001)), ring(-.00115, s * (rib + .0023))],
          m.gold, s < 0);
  }
  // Purfling follows the changing local normal of the outline.
  sheet([ring(.003, .0012, true), ring(.0066, .0012, true)], m.gold);
  sheet([ring(.0091, .0011, true), ring(.0109, .0011, true)], m.silver);
  // The side band is visible from the oblique seats even at stage scale.
  sheet([ring(.0023,-.0019),ring(.0023,.0019)],m.gold,true);

  // Gilt acanthus leaves. Each folded ribbon follows the curvature of the
  // soundboard so the central vein catches a different reflection on each side.
  function flourish(side, anchors, radius, steps, leaf=false) {
    const curve = new T.CatmullRomCurve3(anchors.map(([x,y])=>new V(x*width*side,y*L,0)));
    const rows=[];
    for(let j=0;j<=steps;j++){
      const t=j/steps, p=curve.getPoint(t), d=curve.getTangent(t);
      const r=radius*(leaf?Math.sin(t*Math.PI)**.8:.34+.66*Math.sin(t*Math.PI));
      rows.push([-1,0,1].map(k=>{
        const x=p.x-k*r*d.y, y=p.y+k*r*d.x;
        return [x,y,surface(x,y)+.0012+(k===0?r*.5:0)];
      }));
    }
    sheet(rows,m.gold,true);
  }
  for (const side of [-1,1]) {
    flourish(side,[[.083,.067],[.179,.111],[.225,.19],[.209,.252],[.161,.258],
                   [.149,.222],[.172,.202],[.181,.22]],.0029,25);
    flourish(side,[[.158,.101],[.206,.125],[.244,.175]],.006,9,true);
    flourish(side,[[.204,.148],[.179,.143],[.135,.152]],.0064,9,true);
    flourish(side,[[.224,.193],[.24,.232],[.221,.287]],.0045,9,true);
    flourish(side,[[.108,.885],[.164,.827],[.166,.751],[.124,.729],
                   [.107,.759],[.131,.772]],.0026,19);
    flourish(side,[[.155,.84],[.183,.809],[.189,.76]],.0053,8,true);
    flourish(side,[[.164,.819],[.14,.829],[.106,.814]],.0053,8,true);
  }

  for (const side of [-1, 1]) {
    // Sweeping f-holes, with a notch at the bridge line and a round eye at each end.
    const points = [
      [.132,.329,.006], [.157,.327,.007], [.166,.344,.008], [.163,.359,.010],
      [.149,.376,.012], [.121,.401,.012], [.114,.422,.010], [.111,.441,.009],
      [.110,.464,.008], [.107,.493,.007], [.096,.526,.006], [.082,.535,.005],
      [.071,.528,.004], [.073,.516,.004]
    ];
    const onFace = (x, y) => [x * width * side, y * L, surface(x * width, y * L) + .0013];
    sheet(points.map(([x,y,w], i) => {
      const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - prev[0], dy = next[1] - prev[1], scale = w / Math.hypot(dx,dy);
      return [onFace(x - dy * scale, y + dx * scale), onFace(x + dy * scale, y - dx * scale)];
    }), m.hole, side < 0);
    for (const [u,v,r] of [[.132,.329,.0115],[.073,.515,.009]]) {
      const eye = onFace(u, v);
      oval(eye, [r, r, .0042], m.hole, 12).rotation.y = side * .39;
    }
    for (const k of [-1, 1]) {
      const [a,b] = [onFace(.112, .438), onFace(.112 + k * .029, .443 - k * .007)];
      rod(a, b, .0023, m.hole, .0002, 5);
    }
  }

  const nutZ = rib + .012;
  const bridgeZ = rib + (large ? .069 : .077);
  const tailZ = rib + .041, tailY = .176;
  const stringZ = y => bridgeZ + (nutZ - bridgeZ) * (y - bridge) / (nut - bridge);
  const fingerEnd = bass ? .351 : large ? .321 : .356;
  rod([0,L - .018, rib * .36], [0,nut, nutZ - .024], .029, m.ivory, .017, 12);
  oval([0,L - .008,0], [.029,.047,rib + .003], m.white);
  // The fingerboard has a convex transverse radius and tapers towards the scroll.
  const cross = [[-.039,-.021],[-.039,-.012],[-.031,-.008],[-.019,-.005],
                 [0,-.003],[.019,-.005],[.031,-.008],[.039,-.012],[.039,-.021],[-.039,-.021]];
  sheet([fingerEnd,nut].map((y,i) => cross.map(([x,z]) =>
    [x * (i ? .533 : 1), y, stringZ(y) + z * (i ? .72 : 1) - (i ? 0 : .002)])), m.dark);
  rod([-.038, fingerEnd, stringZ(fingerEnd) - .013], [.038, fingerEnd, stringZ(fingerEnd) - .013], .007, m.dark);
  rod([-.021,nut,nutZ - .004], [.021,nut,nutZ - .004], .0047, m.gold);

  // The bridge stands perpendicular to the belly and has two feet and pierced kidneys.
  const foot = surface(.027, bridge) - .0017, h = bridgeZ - foot;
  const cut = new T.Shape();
  cut.moveTo(-.036,0); cut.lineTo(-.018,0);
  cut.bezierCurveTo(-.017,h * .42,.017,h * .42,.018,0);
  cut.lineTo(.036,0); cut.lineTo(.024,h * .49);
  cut.lineTo(.037,h * .84); cut.quadraticCurveTo(0,h * 1.15,-.037,h * .84);
  cut.lineTo(-.024,h * .49); cut.closePath();
  for (const x of [-.015,0,.015]) {
    const hole = new T.Path();
    hole.absellipse(x,h * (x ? .57 : .74),.005,.006,0,Math.PI*2);
    cut.holes.push(hole);
  }
  plate(cut, .006, m.gold, [0,bridge + .003,foot], .0007).rotation.x = Math.PI / 2;
  for (const s of [-1,1]) rod([s*.018,bridge,foot], [s*.036,bridge,foot - .002], .004, m.gold);

  const tail = new T.Shape();
  tail.moveTo(-.011,.022); tail.quadraticCurveTo(-.013,.114,-.032,tailY - .003);
  tail.quadraticCurveTo(0,tailY + .007,.032,tailY - .003);
  tail.quadraticCurveTo(.013,.114,.011,.022); tail.closePath();
  const angle = Math.atan2(tailZ - rib - .018, tailY);
  plate(tail, .009, m.dark, [0,0,rib + .009]).rotation.x = angle;
  // A flush fleur-de-lis inlay set against the ebony tailpiece.
  const lily = new T.Shape();
  lily.moveTo(0,.147);
  lily.bezierCurveTo(-.013,.13,-.003,.117,-.002,.104);
  lily.bezierCurveTo(-.009,.135,-.03,.114,-.013,.103);
  lily.quadraticCurveTo(-.016,.118,-.005,.102);
  lily.lineTo(-.011,.092); lily.lineTo(-.003,.095); lily.lineTo(0,.083);
  lily.lineTo(.003,.095); lily.lineTo(.011,.092); lily.lineTo(.005,.102);
  lily.quadraticCurveTo(.016,.118,.013,.103);
  lily.bezierCurveTo(.03,.114,.009,.135,.002,.104);
  lily.bezierCurveTo(.003,.117,.013,.13,0,.147);
  mesh(new T.ShapeGeometry(lily,7),m.gold,[0,0,rib+.0205]).rotation.x=angle;
  const collar=rib+.021+.102*Math.sin(angle);
  rod([-.01,.101,collar],[.01,.101,collar],.0022,m.silver);
  rod([-.031,tailY - .008,tailZ], [.031,tailY - .008,tailZ], .0028, m.gold);
  rod([0,.005,rib], [0,.033,rib + .017], .006, m.silver);
  const tuning = {
    violin: [55,62,69,76], viola: [48,55,62,69],
    cello: [36,43,50,57], bass: [28,33,38,43]
  }[kind];
  const gauges = [.00185,.0016,.0014,.00122];
  const wires = tuning.map((pitch,k) => {
    const i = 1 - k * 2/3;
    const pin = [i*.023,tailY - .009,tailZ + .004];
    const over = [i*.029,bridge,bridgeZ - .005*i*i];
    const up = [i*.014,nut,nutZ - .001*i*i];
    // Fine tuners, collars and the winding behind the bridge.
    oval(pin,[.0048,.0048,.004],m.silver,8);
    rod(pin,[pin[0],pin[1],pin[2]+.0045],.0026,m.gold,.003,8);
    rod(pin,over,gauges[k]*.84,m.string,gauges[k]*.84,6);
    const winding = new V(...pin).lerp(new V(...over),.135);
    rod(pin,winding.toArray(),.0022,m.gold,.0019);
    return {pitch, i, over, up, radius:gauges[k], length:1, level:0, onset:0, hz:0};
  });
  // Silver binding follows the tapered edge of the fingerboard.
  for (const s of [-1,1]) rod([s*.038,fingerEnd,stringZ(fingerEnd)-.014],
    [s*.0209,nut,nutZ-.008],.0012,m.silver,.0009);

  // Pegbox, staggered tuning keys, and the two mirrored volutes of the scroll.
  const scrollZ = -rib * .36;
  rod([0,nut,nutZ - .024],[0,.95,scrollZ],.020,m.ivory,.015,10);
  rod([0,nut,nutZ - .008],[0,.939,scrollZ + .013],.013,m.dark,.008);
  for (let i = 0; i < 4; i++) {
    const y = nut + (.947 - nut) * (.14 + .221 * i), s = i % 2 ? -1 : 1;
    const z = nutZ - .021 + (scrollZ - nutZ + .021) * (y - nut) / (.95 - nut);
    rod([-.023*s,y,z],[.043*s,y,z],.0048,m.dark);
    rod([.022*s,y,z],[.03*s,y,z],.008,m.gold,.006);
    rod([.033*s,y,z],[.038*s,y,z],.006,m.silver,.008);
    const peg = oval([.049*s,y,z],[.014,.017,.007],m.dark,8);
    peg.rotation.x = i*.77;
    const axisY=Math.sin(peg.rotation.x)*.0072,axisZ=Math.cos(peg.rotation.x)*.0072;
    rod([.049*s,y-axisY,z+axisZ],[.049*s,y+axisY,z-axisZ],.0056,m.gold,.0056,10);
    rod([.058*s,y,z],[.064*s,y,z],.004,m.gold);
    rod([(i-1.5)*.008,nut,nutZ],[(i-1.5)*.006,y,z+.014],.0008,m.string,.0008,5);
  }
  oval([0,.968,scrollZ],[.024,.032,.031],m.ivory,16);
  for (const s of [-1,1]) {
    const spiral = [];
    for (let j=0;j<=24;j++) {
      const a = j * .401, r = .028 - .00095*j;
      spiral.push([s*(.013 + .00059*j),.968 - r*Math.cos(a),scrollZ + r*Math.sin(a)]);
    }
    tube(spiral,.0047,m.white,28);
    rod([.022*s,.968,scrollZ],[.032*s,.968,scrollZ],.0056,m.gold);
  }
  if (large) {
    rod([0,.005,0],[0,-.13,0],.0034,m.silver);
    rod([0,.005,0],[0,-.019,0],.009,m.dark,.006);
    rod([0,-.003,0],[0,-.011,0],.0093,m.gold,.008);
    rod([0,-.02,0],[0,-.025,0],.0065,m.gold,.0048);
    rod([-.013,-.014,0],[.013,-.014,0],.0036,m.silver);
    rod([-.014,-.014,0],[-.018,-.014,0],.006,m.gold);
    rod([0,-.119,0],[0,-.126,0],.004,m.gold,.006);
    oval([0,-.132,0],[.007,.005,.007],m.dark,8);
  } else {
    // Dished chinrest, gilt lip and two silver mounting barrels.
    const profile=[[.01,.004],[.51,.007],[.83,.013],[.95,.013],[1,.009],[.96,-.002],[.48,-.011],[.01,-.012]];
    const contours=profile.map(([r,z])=>Array.from({length:25},(_,j)=>{
      const a=Math.PI*j/12;
      const x=r*.067*Math.cos(a),y=r*.038*Math.sin(a)-.006*Math.cos(2*a)*r*r;
      return [-.079+x*Math.cos(.41)-y*Math.sin(.41),.063+x*Math.sin(.41)+y*Math.cos(.41),rib+.031+z];
    }));
    sheet(contours.slice(0,3),m.dark,true);
    sheet(contours.slice(2,4),m.gold,true);
    sheet(contours.slice(3),m.dark,true);
    for (const x of [-.069,-.043]) {
      rod([x,.011,-rib],[x,.011,rib+.026],.003,m.gold);
      rod([x,.011,-rib*.7],[x,.011,rib*.7],.0042,m.silver);
      rod([x,.011,rib+.016],[x,.066,rib+.029],.004,m.gold);
    }
  }

  // The horsehair is at z=0 in the bow's own frame, the stick curves towards it.
  const f = bowLength*.76, a = -.42*f, b = .50*f;
  const weight = large ? .8 : 1;
  const camber = [[-.5*f,0,.038*weight],[a,0,.037*weight],[.07*f,0,.021*weight],
                  [.40*f,0,.023*weight],[b,0,.032*weight]];
  tube(camber,.0058*weight,m.dark,24,bow);
  tube(camber.map(([x,y,z])=>[x,y,z+.0052*weight]),.00135*weight,m.gold,24,bow);
  const hairRadius = .00165*weight;
  for (const y of [-2,-1,0,1,2]) rod([a,y*hairRadius*1.9,0],[b,y*hairRadius*1.9,0],
    hairRadius,Math.abs(y)===2?m.silver:m.white,hairRadius,6,bow);
  rod([b,0,.032*weight],[b,0,0],.006*weight,m.gold,.009*weight,8,bow);
  mesh(new T.BoxGeometry(.019*weight,.018*weight,.005*weight),m.ivory,
       [b-.003,0,.001*weight],bow);
  mesh(new T.BoxGeometry(f*.061,.017*weight,.036*weight),m.dark,
       [a-.013*f,0,.018*weight],bow);
  mesh(new T.BoxGeometry(f*.016,.019*weight,.011*weight),m.silver,
       [a+.011*f,0,.004*weight],bow);
  for (const s of [-1,1]) {
    oval([a-.016*f,.009*s*weight,.018*weight],[.007,.0018,.007],m.gold,8,bow);
    oval([a-.016*f,.010*s*weight,.018*weight],[.004,.0018,.004],m.white,8,bow);
  }
  rod([a+.018*f,0,.036*weight],[a+.093*f,0,.033*weight],.0076*weight,m.gold,.0076*weight,8,bow);
  for (let i=0; i<6; i++) {
    const pos=a+(.021+i*.012)*f, z=(.036-i*.00048)*weight;
    rod([pos,0,z],[pos+.0038*f,0,z],.00785*weight,m.silver,.00785*weight,8,bow);
  }
  rod([-.506*f,0,.038*weight],[-.47*f,0,.038*weight],.007*weight,m.silver,.007*weight,8,bow);
  if (window.batchModel) {
    window.batchModel(body);
    window.batchModel(bow);
  }
  // Four independently vibrating courses share one dynamic draw call. Keep the
  // bridge and the nut fixed, and shorten the speaking length at the stopped note.
  const steps=32, sides=6, count=wires.length*(steps+1)*sides;
  const wireGeo=new T.BufferGeometry(), indices=[];
  const coordinates=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(new Float32Array(count*3),3);
  const colors=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const circle=Array.from({length:sides},(_,j)=>[Math.cos(2*Math.PI*j/sides),Math.sin(2*Math.PI*j/sides)]);
  for (let k=0;k<wires.length;k++) for (let j=0;j<=steps;j++) {
    const base=(k*(steps+1)+j)*sides;
    for (let s=0;s<sides;s++) {
      const p=base+s, q=base+(s+1)%sides;
      normals.setXYZ(p,circle[s][0],.11*circle[s][1],circle[s][1]);
      if (j<steps) indices.push(p,p+sides,q, q,p+sides,q+sides);
    }
  }
  wireGeo.setIndex(indices);
  wireGeo.setAttribute('position',coordinates);
  wireGeo.setAttribute('normal',normals);
  wireGeo.setAttribute('color',colors);
  const wireMaterial=m.silver.clone();
  wireMaterial.vertexColors=true;
  wireMaterial.color.setHex(0xe4d3ad);
  wireMaterial.roughness=.24;
  wireMaterial.metalness=.64;
  mesh(wireGeo,wireMaterial);
  body.add(bow);
  body.userData.bow = bow;
  bow.userData.length=f;

  let previousHit, active=-1, travel=.045, startTravel=travel, direction=-1;
  let endTravel=travel, tilt=0, startTilt=0, pressure=0, skew=.105, moving=false;
  const axis=new V(1,0,0), tangent=new V();
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>x*x*(3-2*x);
  // Integral of a ramp-up, constant-speed, ramp-down bow stroke.
  function progress(p,r) {
    if (p<r) return p*p/(2*r*(1-r));
    if (p>1-r) return 1-(1-p)**2/(2*r*(1-r));
    return (p-.5*r)/(1-r);
  }
  function pose(time) {
    const y=bridge+.038-.006*pressure;
    const slope=-.328*tilt+skew*(nutZ-bridgeZ)/(nut-bridge);
    // The bow hair is tangent to the bridge arc. Find the highest crossing
    // even while tilting between strings. Translation along that line keeps
    // the contact point on the instrument throughout a stroke.
    let z=-Infinity;
    for(const w of wires) {
      const u=(y+skew*w.over[0]-bridge)/(nut-bridge-skew*(w.up[0]-w.over[0]));
      const xc=w.over[0]+(w.up[0]-w.over[0])*u;
      const zc=w.over[2]+(w.up[2]-w.over[2])*u;
      z=Math.max(z,zc-xc*slope+(w.radius+hairRadius)*Math.hypot(1,slope));
    }
    tangent.set(1,skew,slope).normalize();
    bow.quaternion.setFromUnitVectors(axis,tangent);
    bow.position.set(0,y,z).addScaledVector(tangent,travel*f);

    for (let k=0;k<4;k++) {
      const w=wires[k], phase=2*Math.PI*w.hz*(time-w.onset);
      const fundamental=Math.sin(phase), second=.17*Math.sin(2*phase);
      for (let j=0;j<=steps;j++) {
        // Distribute the vertices on both sides of the stopped point so it
        // remains a true node even when its position falls between samples.
        const u=j<=26 ? j*w.length/26 : w.length+(1-w.length)*(j-26)/6;
        const a=j*Math.PI/26;
        const strength=j<26?w.level*Math.sin(a):0;
        const dx=.0046*strength*(fundamental+2*second*Math.cos(a));
        const x=w.over[0]+(w.up[0]-w.over[0])*u+dx;
        const yy=bridge+(nut-bridge)*u+dx*skew;
        const zz=w.over[2]+(w.up[2]-w.over[2])*u+dx*slope;
        const r=w.radius*(1+.32*strength);
        const base=(k*(steps+1)+j)*sides;
        for (let s=0;s<sides;s++) {
          coordinates.setXYZ(base+s,x+circle[s][0]*r,yy,zz+circle[s][1]*r);
          colors.setXYZ(base+s,.89+2.5*strength,.92+1.25*strength,.95+.4*strength);
        }
      }
    }
    coordinates.needsUpdate=colors.needsUpdate=true;
  }
  pose(0);
  body.userData.playStroke=({time,dt,velocity,midi,age,duration,hit})=>{
    const playing=age>=0 && age<duration && age<999 && velocity>0 && Number.isFinite(midi);
    if (!playing && !moving) return;
    const reset=age===999 && !dt;
    const frame=Math.max(0,Math.min(.08,dt));
    if (playing && hit!==previousHit) {
      previousHit=hit;
      active=0;
      for(let k=1;k<4;k++) if (midi>=tuning[k]) active=k;
      const w=wires[active];
      w.length=clamp(2**((w.pitch-midi)/12));
      w.onset=time-age;
      w.hz=440*2**((midi-69)/12);
      startTravel=travel;
      startTilt=tilt;
      direction=travel>.12?-1:travel<-.12?1:-direction;
      const distance=(.16+.37*(1-Math.exp(-duration*1.65)))*(.58+.55*velocity);
      endTravel=Math.min(.29,Math.max(-.31,startTravel+direction*distance));
    }
    let drive=0;
    if (playing) {
      const p=clamp(age/duration), ramp=Math.min(.23,.068/duration);
      drive=velocity*smooth(clamp(Math.min(p,1-p)/ramp));
      const goal=startTravel+(endTravel-startTravel)*progress(p,ramp);
      const cap=frame*(2+2*velocity);
      travel+=Math.min(cap,Math.max(-cap,goal-travel));
      const crossing=Math.min(.58*duration,.082+.056*Math.abs(wires[active].i-startTilt));
      const angle=startTilt+(wires[active].i-startTilt)*smooth(clamp(age/crossing));
      tilt+=Math.min(frame*16,Math.max(-frame*16,angle-tilt));
      skew+=(.092+.024*direction*drive-skew)*(1-Math.exp(-frame/.052));
    }
    pressure+=(drive-pressure)*(1-Math.exp(-frame/.024));
    for (let k=0;k<4;k++) {
      const w=wires[k], target=k===active?drive:0;
      const response=target>w.level ? .012 : .026;
      w.level+=(target-w.level)*(1-Math.exp(-frame/response));
    }
    moving=!reset && (playing || pressure>.002 || wires.some(w=>w.level>.002));
    if (!moving) { pressure=0; for(const w of wires) w.level=0; }
    pose(time);
  };
  return body;
};

window.animateString = (body,state) => body.userData.playStroke(state);
