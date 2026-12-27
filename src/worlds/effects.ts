import * as THREE from 'three';
import { Brush, type Point, TAU } from './brush';
import type { Site } from './site';

/** Two scales of ripples, light flecks on the crests, shallows and a broken band of sunlight. */
export function water(site: Site, river = false) {
  const uniforms = {
    t: { value: 0 }, night: { value: 0 }, surge: { value: 0 },
    shallows: { value: new THREE.Color(river ? 0x68d5b5 : 0x53e3e9) },
    deep: { value: new THREE.Color(river ? 0x17586a : 0x116cc6) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float t;
      varying vec3 p;
      void main() {
        p = (modelMatrix * vec4(position, 1.)).xyz;
        p.y += .035 * sin(p.x * 1.9 + p.z * 2.1 + t) + .025 * cos(p.z * 3.5 + 1.1 * t);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float t, night, surge;
      uniform vec3 shallows, deep;
      varying vec3 p;
      void main() {
        vec3 eye = cameraPosition - p;
        float d = length(eye);
        vec2 q = p.xz * vec2(1.6, 4.);
        float w = sin(q.x * .88 + q.y + t) + .58 * sin(q.x * 2. - q.y * .64 - 1.2 * t);
        float b = sin(q.x + .64 * w - 1.3 * t) + sin(q.y * 1.85 + 1.1 * w + t * 1.28);
        float foam = smoothstep(1.53, 1.59, b);
        float glint = smoothstep(1.73, 1.82, b);
        float bank = smoothstep(7., 28., length(p.xz) + .63 * b + w);
        float sky = 1. - smoothstep(0., .13, eye.y / d);
        vec3 c = mix(shallows, deep, .12 + .88 * bank);
        c = mix(c, vec3(.48,.86,1.), sky * .73);
        float band = max(0., 1. - abs((p.x + .13 * p.z) / d + .045 * w) * 6.);
        c *= .92 + .18 * smoothstep(.10,.19,b) + .07 * w;
        c += vec3(.45,.8,1.) * (foam * .19 + glint * .45 + band * max(0., b) * .54) * (1. - smoothstep(20., 54., d));
        c += glint * band * vec3(1.,.84,.5) * (1.2 + surge * 2.);
        float edge = abs(max(abs(p.x) - 9., abs(p.z - 2.5) - 7.5) + .09 * b + .1 * w);
        c += vec3(.59,.89,1.) * (1. - smoothstep(.14,.25,edge)) * .6;
        c *= mix(vec3(1.), vec3(.09,.16,.34), night);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(156, 156, site.compact ? 38 : 76, site.compact ? 38 : 76), mat);
  plane.name = 'Ripples';
  plane.position.y = river ? -.51 : -.69;
  plane.rotation.x = -Math.PI / 2;
  plane.raycast = () => { };
  site.group.add(plane);
  site.animate.push((t, dt, wind, night, age) => {
    uniforms.t.value += dt * (river ? .65 : 1.22 + .3 * wind);
    uniforms.night.value = Number(night);
    uniforms.surge.value = Math.max(0, 1 - age / 8);
  });
}

/** Soft camera-facing halos in one draw. Radius is in metres, independent of device DPR. */
export function glows(site: Site, lamps: Point[], radius: number, tint: number, brightness = 1) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, forceSinglePass: true,
    uniforms: { tint: { value: new THREE.Color(tint) }, intensity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 v;
      void main() {
        vec4 eye = modelViewMatrix * instanceMatrix[3];
        eye.xy += position.xy;
        eye.z += .22;
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      uniform vec3 tint;
      uniform float intensity;
      void main() {
        float f = max(0., 1. - length(v));
        gl_FragColor = vec4(tint, (f*f*f + .095*f) * intensity);
        #include <colorspace_fragment>
      }
    `,
  });
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(radius * 2, radius * 2), material, lamps.length);
  const m = new THREE.Matrix4();
  lamps.forEach((point, i) => lights.setMatrixAt(i, m.makeTranslation(...point)));
  lights.raycast = () => { };
  lights.name = 'Lantern bloom';
  site.group.add(lights);
  site.animate.push((t, dt, wind, night) => {
    material.uniforms.intensity.value = (night ? 1 : .53) * brightness * (.87 + .06 * Math.sin(t * 3));
  });
  return lights;
}

export function drift(site: Site, mode: 'snow' | 'leaves' | 'pollen', count: number) {
  const leaves = mode === 'leaves';
  const snow = mode === 'snow';
  const uniforms = { clock: { value: 0 }, wind: { value: 0 }, gust: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, forceSinglePass: true,
    defines: { KIND: snow ? 0 : leaves ? 1 : 2 },
    vertexShader: /* glsl */ `
      uniform float clock, wind, gust;
      varying vec2 v;
      varying float fade, k;
      void main() {
        vec3 p = instanceMatrix[3].xyz;
        k = fract(p.x * 1.37);
        float phase = .8 * clock + p.z * 1.6 + k * 20.;
        float lift = (1. + k * .8) * clock;
        #if KIND == 2
          p.y = mod(p.y + .28*lift, 7.);
        #else
          p.y = mod(p.y - .63*lift, 11.);
        #endif
        p.x += (.31 + wind*.35 + 1.7*gust)*sin(phase);
        p.z += sin(phase*.76);
        vec4 view = modelViewMatrix * vec4(p,1.);
        fade = smoothstep(.5,3.2,-view.z) * smoothstep(0.,.5,p.y) * (1. - smoothstep(13.,24.,-view.z));
        #if KIND == 1
          float a = 1.6 * phase;
          view.xy += mat2(cos(a),sin(a),-sin(a),cos(a)) * position.xy * vec2(.113,.1*sin(phase)) * (.8+k);
        #else
          view.xy += position.xy * (.015 + k*.061);
        #endif
        v = uv*2.-1.;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      varying float fade, k;
      void main() {
        #if KIND == 1
          float leaf = smoothstep(.0,.085, v.y+.92-abs(v.x)*1.38) * (1.-smoothstep(.79,.97,length(v)*(.97+.13*cos(v.x*7.))));
          gl_FragColor = vec4(mix(vec3(1.,.24,.018), vec3(1.,.82,.085),k),fade * leaf);
        #elif KIND == 2
          gl_FragColor = vec4(1.7,1.,.3,fade * (1. - smoothstep(.1,1.,length(v))));
        #else
          gl_FragColor = vec4(.95,1.,1.5,fade * (1. - smoothstep(.25,.99,length(v))));
        #endif
        #include <colorspace_fragment>
      }
    `,
  });
  const n = site.compact ? Math.round(count * .58) : count;
  const flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    flakes.setMatrixAt(i, m.makeTranslation((site.random() - .5) * 26, site.random() * 11, site.random() * 27 - 16));
  }
  flakes.name = mode;
  flakes.frustumCulled = false;
  flakes.raycast = () => { };
  site.group.add(flakes);
  site.animate.push((t, dt, wind, night, age) => {
    uniforms.clock.value = t;
    uniforms.wind.value = wind;
    uniforms.gust.value = Math.max(0, Math.sin(Math.min(age, 7) * Math.PI / 7));
  });
}

/** Irregular radial terraces with a sun-facing ridge and a cooler base. */
export function crag(a: Brush, center: Point, radius: number, height: number, seed: number, palette: number[], jagged = .13) {
  // Close pairs of rings form broken rock shelves. The shallow crest supports the village.
  const widths = [1, .902, .911, .766, .781, .632, .654, .43, 0];
  const levels = [0, .21, .37, .428, .672, .73, .894, .966, 1];
  const wash = new THREE.Color();
  a.at(center, seed, () => {
    a.surface(26, 8, (u, v) => {
      const t = u * TAU;
      const k = Math.sin(t * 3 + seed) + .43 * Math.cos(t * 8 + v * 2) + .25 * Math.sin(t * 15 + seed);
      const ridge = Math.sin(t * 9 + seed);
      const shelf = THREE.MathUtils.clamp(.55 + Math.cos(seed + t * 2) * .25 - .018 * height, .16, .77);
      const h = THREE.MathUtils.lerp(v, levels[v * 8], shelf);
      const r = radius * THREE.MathUtils.lerp(1 - h ** 3.7, widths[v * 8], shelf) * (1 + k * jagged);
      const y = height * (h + (1 - h) * h * (.34 * k + .18 * ridge));
      const level = THREE.MathUtils.clamp(Math.floor((h + .071 * k) * palette.length), 0, palette.length - 1);
      const tint = wash.setHex(palette[level]).multiplyScalar(1 + (1 - h) * .32 * ridge + .115 * Math.cos(t * 5 + seed + h * 4));
      return [r * Math.sin(t), y, r * Math.cos(t), tint.getHex()];
    });
  });
}

/** A shared clock moves the flame tips, sparks and point light together.
 * Both instanced meshes are local to the firepit, even when the log pile is dragged. */
export function campfire(root: THREE.Group) {
  const uniforms = { clock: { value: 0 }, wind: { value: 0 } };
  const tongues = new THREE.InstancedMesh(
    new THREE.LatheGeometry([[.03, 0], [.72, .07], [1, .22], [.91, .34], [.72, .48], [.52, .62], [.36, .74], [.2, .85], [.13, .91], [0, 1]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 9),
    new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float clock,wind;
        varying float heat;
        void main() {
          float h = position.y;
          float i = float(gl_InstanceID);
          float layer = min(1., i);
          float phase = i * 2.4;
          float t = clock * (4.2 + cos(i * 4.)) + phase;
          float swing = sin(t-h*7.);
          vec2 axis = vec2(cos(phase),sin(phase));
          float radius = mix(.237,.113+.028*cos(i*2.),layer) * (1.+.16*swing);
          float rise = mix(1.08,.58+.18*sin(phase*1.47),layer);
          vec3 p = position;
          p.y *= rise * (.98+.12*sin(t)+.054*sin(t*2.14));
          p.xz *= radius;
          p.xz += axis * (.209 - .071*h + h*.091*swing) * layer;
          p.xz += h * vec2(.107*swing+.117*h*wind,.081*cos(t*.89-h*8.));
          p.y += .114;
          heat = 1.-h + .075*swing + .093*position.x - .065*layer;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float heat;
        void main() {
          vec3 c = mix(vec3(1.,.042,.008),vec3(1.38,.24,.006),smoothstep(.07,.39,heat));
          c = mix(c,vec3(1.83,.58,.034),smoothstep(.39,.46,heat));
          c = mix(c,vec3(2.,1.53,.43),smoothstep(.58,.78,heat));
          gl_FragColor = vec4(c,.45+.48*smoothstep(-.045,.66,heat));
          #include <colorspace_fragment>
        }
      `,
    }), 9);
  const embers = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock,wind;
      varying vec2 v;
      varying float glow;
      void main() {
        float i = float(gl_InstanceID);
        float phase = i * 7.17;
        float age = fract(i*.6173 + clock * (.26 + .054*sin(phase)));
        float radius = .136 + .098*sin(i*71.) + age*.44;
        vec3 p = vec3(radius*cos(phase+clock*2.) + wind*age*.62, .43+age*3.31, radius*sin(phase+clock*2.23));
        vec4 eye = modelViewMatrix * vec4(p,1.);
        eye.xy += position.xy * vec2(.075,.12) * (1.+.41*cos(phase));
        gl_Position = projectionMatrix * eye;
        v = uv*2.-1.;
        glow = (1.-smoothstep(.49,1.,age))*(.78+.22*sin(clock*11.+phase));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      varying float glow;
      void main() {
        float d = dot(v,v);
        gl_FragColor = vec4(1.,.63,.18,glow*(1.-smoothstep(.03,.18,d)+.21*(1.-smoothstep(.07,1.,d))));
        #include <colorspace_fragment>
      }
    `,
  }), 43);
  const light = new THREE.PointLight(0xff9942, 6, 15, 1.4);
  light.position.y = 1.1;
  for (const mesh of [tongues, embers]) {
    mesh.frustumCulled = false;
    mesh.raycast = () => { };
    root.add(mesh);
  }
  root.add(light);
  return (t: number, wind: number) => {
    uniforms.clock.value = t;
    uniforms.wind.value = wind;
    light.intensity = 6 + .6 * Math.sin(t * 13) + .4 * Math.cos(t * 19);
  };
}


/** Mirror the three moving signs analytically on the wet deck.
 * Reuse their mipmapped artwork instead of rendering a second camera. */
export function wetDeck(material: THREE.MeshStandardMaterial, signs: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[]) {
  const clock = { value: 0 };
  const worldToSigns = signs.map(() => new THREE.Matrix4());
  material.userData.rainDeck = true;
  material.customProgramCacheKey = () => 'rain-deck:' + signs.length;
  material.onBeforeCompile = shader => {
    shader.uniforms.rainTime = clock;
    shader.uniforms.toSign = { value: worldToSigns };
    shader.uniforms.artwork = { value: signs.map(sign => sign.material.map) };
    const lights = signs.map((_, i) =>
      'reflectedSigns += signImage(toSign[' + i + '], artwork[' + i + '], deckPoint, reflectedRay);').join('\n');
    shader.fragmentShader = /* glsl */ `
      uniform float rainTime;
      uniform mat4 toSign[${signs.length}];
      uniform sampler2D artwork[${signs.length}];
      vec3 signImage(mat4 transform, sampler2D art, vec3 groundPoint, vec3 ray) {
        vec3 eye = (transform * vec4(groundPoint,1.)).xyz;
        vec3 dir = mat3(transform)*ray;
        if (eye.z*dir.z >= 0. || abs(dir.z) < .001) return vec3(0.);
        vec2 coord = (eye.xy - dir.xy * (eye.z/dir.z)) / vec2(4.4,1.65);
        float border = max(abs(coord.x),abs(coord.y));
        if (border >= .5) return vec3(0.);
        return textureLod(art,coord + .5,3.8).rgb * (1.-smoothstep(.435,.5,border));
      }
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      // A per-tile ripple breaks up the letters and spreads their light.
      vec3 deckView = vViewPosition * mat3(viewMatrix);
      vec3 deckPoint = cameraPosition - deckView;
      vec3 reflectedRay = reflect(-normalize(deckView),vec3(0.,1.,0.));
      vec2 cell = deckPoint.xz * 1.72;
      vec3 drops = fract(floor(cell).xyx*vec3(.1031,.1030,.0973));
      drops += dot(drops,drops.yzx+33.33);
      vec3 seed = fract((drops.xxy+drops.yzz)*drops.zyx);
      float age = fract(.65*rainTime + seed.x) * 2.;
      vec2 offset = fract(cell)-.5+.37*(seed.yz-.5);
      float ripple = (1.-smoothstep(.006,.024,abs(length(offset)-age*.286))) * max(0.,1.-age) * step(0.,rainTime);
      float rain = sin(67.*deckPoint.z+2.*rainTime+sin(12.*deckPoint.x))*step(0.,rainTime);
      reflectedRay.xy += vec2(.011,.005)*rain + .13*ripple*offset;
      vec3 reflectedSigns = vec3(0.);
      ${lights}
      float film = .55 + .12 * rain + .28*smoothstep(.15,.36,diffuseColor.b);
      outgoingLight += (film*reflectedSigns + vec3(.051,.102,.161)*ripple) * step(.01,deckView.y);
      #include <opaque_fragment>
    `);
  };
  return (time: number, night: boolean) => {
    clock.value = night ? time : -1;
    for (let i = 0; i < signs.length; i++) {
      signs[i].updateWorldMatrix(true, false);
      worldToSigns[i].copy(signs[i].matrixWorld).invert();
    }
  };
}
