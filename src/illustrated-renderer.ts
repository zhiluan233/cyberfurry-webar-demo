import * as THREE from 'three';
import { MToonMaterial } from '@pixiv/three-vrm';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Three rotates the PCF kernel with screen-space noise. That pattern crawls
// over moving fur, eyes and scenery. Integrate a light-space 1:2:1 tent using
// four hardware bilinear comparisons. Adjacent texel cells meet continuously.
const stableShadow = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[^}]+?\) \* 0\.2;/,
  /* glsl */ `
    vec2 p = shadowCoord.xy * shadowMapSize - .5;
    vec2 f = fract(p);
    vec2 center = floor(p) + .5;
    vec2 a = 3. - 2. * f, b = 1. + 2. * f;
    vec2 lo = (center + (f - 1.) / a) / shadowMapSize;
    vec2 hi = (center + 1. + f / b) / shadowMapSize;
    float z = shadowCoord.z;
    #ifdef ACTOR_SHADOW
    // A flat-topped 1:2:2:2:1 filter reduces the influence of individual
    // shadow texels on thin folds and strands. The middle pair has equal
    // weights at every subpixel phase, so its sample stays halfway between.
    lo = (center - 2. + (2. - f) / a) / shadowMapSize;
    vec2 mid = (center + .5) / shadowMapSize;
    hi = (center + 2. + f / b) / shadowMapSize;
    vec3 sx = vec3(a.x, 4., b.x), sy = vec3(a.y, 4., b.y);
    shadow = dot(sy, vec3(
      dot(sx, vec3(texture(shadowMap, vec3(lo, z)),
                   texture(shadowMap, vec3(mid.x, lo.y, z)),
                   texture(shadowMap, vec3(hi.x, lo.y, z)))),
      dot(sx, vec3(texture(shadowMap, vec3(lo.x, mid.y, z)),
                   texture(shadowMap, vec3(mid, z)),
                   texture(shadowMap, vec3(hi.x, mid.y, z)))),
      dot(sx, vec3(texture(shadowMap, vec3(lo.x, hi.y, z)),
                   texture(shadowMap, vec3(mid.x, hi.y, z)),
                   texture(shadowMap, vec3(hi, z))))
    )) / 64.;
    shadow = mix(1., shadow, .74);
    #else
    shadow = (
      a.x * a.y * texture(shadowMap, vec3(lo, z)) +
      b.x * a.y * texture(shadowMap, vec3(hi.x, lo.y, z)) +
      a.x * b.y * texture(shadowMap, vec3(lo.x, hi.y, z)) +
      b.x * b.y * texture(shadowMap, vec3(hi, z))
    ) * .0625;
    #endif
    vec2 border = min(shadowCoord.xy, 1. - shadowCoord.xy);
    shadow = mix(1., shadow, smoothstep(.005, .09, min(border.x, border.y)));
  `,
);

const contactLimit = 10;

// Keep Three's material maps, skinning, normal handling, light attenuation and PCF.
// Only replace the diffuse response. The narrow terminator and wider highlight
// ramp both widen at grazing angles to limit shimmer during camera motion.
const diffuseResponse = /* glsl */ `
  float facing = dot(geometryNormal, directLight.direction);
  float width = min(0.19, 0.042 + fwidth(facing) * 0.75);
  float mid = smoothstep(0.18 - width, 0.18 + width, facing);
  float glint = smoothstep(0.69 - width * 2.0, 0.69 + width * 2.0, facing);
  float ramp = 0.39 * mid + 0.15 * glint + 0.38 * dotNL;
  vec3 daylight = mix(vec3(1.04, 0.99, 0.98), vec3(1.04, 1.01, 0.99), glint);
  vec3 inkLight = mix(irradiance, directLight.color * daylight * ramp, uIllustration);
  reflectedLight.directDiffuse += inkLight * BRDF_Lambert(material.diffuseContribution);
`;

const surfaceFinish = /* glsl */ `
  float contour = 1.0 - saturate(dot(normal, geometryViewDir));
  float edge = smoothstep(0.58, 0.77, contour);
  float rangeFade = 1.0 - smoothstep(3.5, 12.0, vViewPosition.z);
  // Planar paving and alpha-tested leaves don't need a grazing highlight.
  float up = abs((vec4(normal, 0.0) * viewMatrix).y);
  rangeFade *= 1.0 - smoothstep(0.86, 0.99, up);
  #ifdef USE_ALPHATEST
    rangeFade *= 0.18;
  #endif
  vec3 rim = vec3(0.0);
  #if NUM_DIR_LIGHTS > 0
    float side = dot(normal, directionalLights[0].direction);
    vec3 source = directionalLights[0].color;
    vec3 back = vec3(0.20, 0.29, 0.48) * (1.0 - smoothstep(-0.8, 0.0, side));
    vec3 sun = vec3(1.0, 0.88, 0.57) * smoothstep(0.10, 0.50, side);
    rim = source * (sun + back) * (0.105 + diffuseColor.rgb * 0.18);
  #endif
  // Shift ambient shadows toward violet, keep highlights closer to the albedo.
  vec3 bounce = reflectedLight.indirectDiffuse;
  vec3 painted = outgoingLight + bounce * vec3(-0.08, -0.11, 0.14);
  painted += (0.013 + 0.036 * diffuseColor.rgb) * vec3(0.71, 0.51, 1.1);
  painted += edge * rim * rangeFade;
  #ifdef ACTOR_FILL
    // A soft key close to the lens keeps the face readable against bright
    // evening skies. It follows the camera and costs no extra light passes.
    float softKey = .38 + .62 * smoothstep(-.38, .92, dot(normal, vec3(-.39,.32,.86)));
    painted += uActorFill * (diffuseColor.rgb * vec3(1.06,.97,.94) + .022) * softKey;
  #endif
  #ifdef SNOW_FOX_PORTRAIT
    // Anchor the hair glint to the rest pose so it follows head turns and
    // scales with the rig. Break the band at the ridges of individual locks.
    vec3 p = vRestPosition;
    float strand = sin(128.0 * p.x + 23.0 * p.z);
    float ribbon = p.y + 1.22 * p.x * p.x + 0.004 * strand + p.z * 0.061;
    float band = 1.0 - smoothstep(0.003, 0.011, abs(ribbon - 1.516));
    float sheen = band * smoothstep(0.0, 0.55, normal.y) * smoothstep(0.12, 0.7, normal.z);
    painted += vec3(0.33, 0.34, 0.40) * sheen * (0.22 + 0.78 * painted);
    // Under the fringe the eye area receives soft coloured bounce light.
    float face = smoothstep(0.035, 0.115, p.z) * (1.0 - smoothstep(1.38, 1.43, p.y));
    painted += face * diffuseColor.rgb * vec3(0.11, 0.085, 0.075);
  #endif
  #ifdef PARK_LIGHT
    vec3 world = cameraPosition - vViewPosition * mat3(viewMatrix);
    if (uDaylight > 0.) {
      vec2 projected = world.xz - world.y * vec2(0.85, 0.41);
      vec2 wind = vec2(0.00095, -0.00046) * uTime;
      float shade = texture2D(uLightMap, projected * 0.068 + wind).r;
      float leaves = texture2D(uLightMap, projected * 0.36 - wind * 1.25).r;
      float canopy = smoothstep(0.31, 0.62, shade * 0.8 + leaves * 0.2);
      float shafts = smoothstep(0.50, 0.59, shade * 0.62 + leaves * 0.38);
      vec3 cool = vec3(0.64, 0.72, 0.89);
      vec3 warm = vec3(1.10, 1.11, 1.01);
      vec3 skyLight = mix(cool, warm, canopy) + vec3(.11, .082, .025) * shafts;
      painted *= mix(vec3(1.0), skyLight, uDaylight);
    }
    // Find the nearest contact first. Overlapping shadows should never compound.
    if (uFootCount > 0 && abs(world.y - uFootHeight.x) < uFootHeight.y) {
      float nearest = 16.;
      for (int i = 0; i < ${contactLimit}; i++) {
        if (i >= uFootCount) break;
        vec3 local = world - uFeet[i];
        nearest = min(nearest, 8. * dot(local.xz, local.xz) + 12. * abs(local.y));
      }
      float contactShade = exp(-nearest);
      painted *= vec3(1.0) - vec3(0.49, 0.48, 0.36) * contactShade;
    }
  #endif
  outgoingLight = mix(outgoingLight, painted, uIllustration);
`;

const lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );';
const lighting = THREE.ShaderChunk.lights_physical_pars_fragment.replace(lambert, diffuseResponse);

// Tileable value noise for moving sunlight. Baking the octaves once keeps
// vegetation and large ground planes on the same cheap two-tap shader.
function lightMap() {
  const size = 256;
  const pixels = new Float32Array(size * size).fill(0.5);
  let seed = 179;
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let octave = 0; octave < 6; octave++) {
    const n = 4 << octave;
    const noise = Float32Array.from({ length: n * n }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    });
    const at = (x: number, y: number) => noise[(x % n) + (y % n) * n];
    for (let i = 0; i < pixels.length; i++) {
      const u = (i % size) * n / size;
      const v = Math.floor(i / size) * n / size;
      const x = Math.floor(u), y = Math.floor(v);
      const a = ease(u - x), b = ease(v - y);
      const row = (j: number) => THREE.MathUtils.lerp(at(x, j), at(x + 1, j), a);
      pixels[i] += THREE.MathUtils.lerp(row(y), row(y + 1), b) * 0.66 * 0.62 ** octave;
    }
  }
  const texture = new THREE.DataTexture(Uint8Array.from(pixels, p => THREE.MathUtils.clamp(p * 255, 0, 255)), size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

export class IllustrationMaterials {
  readonly amount = { value: 1 };
  readonly actorFill = { value: 0 };
  readonly outdoor = {
    uTime: { value: 0 }, uLightMap: { value: lightMap() },
    uFootHeight: { value: new THREE.Vector2() },
    uFeet: { value: new Float32Array(contactLimit * 3) }, uFootCount: { value: 0 }, uDaylight: { value: 1 },
  };
  private readonly prepared = new WeakSet<THREE.Material>();

  /** The active actor gets the first spot when a scene contains more than ten people. */
  setContacts(active: THREE.Vector3 | null, slots: readonly { controller: { loaded: boolean; position: THREE.Vector3 } }[]) {
    const data = this.outdoor.uFeet.value;
    let count = 0;
    if (active) active.toArray(data, count++ * 3);
    for (const { controller } of slots) {
      if (count >= contactLimit) break;
      if (controller.loaded && controller.position !== active) controller.position.toArray(data, count++ * 3);
    }
    // Skip the contact loop on distant scenery above/below the whole party.
    let bottom = count ? data[1] : 0, top = bottom;
    for (let i = 1; i < count; i++) {
      bottom = Math.min(bottom, data[i*3 + 1]);
      top = Math.max(top, data[i*3 + 1]);
    }
    this.outdoor.uFootHeight.value.set((bottom + top) * .5, (top - bottom) * .5 + .78);
    this.outdoor.uFootCount.value = count;
  }

  apply(root: THREE.Object3D, outdoor = false): void {
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        const standard = mat instanceof THREE.MeshStandardMaterial;
        if ((!standard && !(mat instanceof MToonMaterial)) || mat.userData.skipNPR || this.prepared.has(mat)) continue;
        this.prepared.add(mat);
        const original = mat.onBeforeCompile;
        const key = mat.customProgramCacheKey();
        const ground = outdoor || mat.userData.rainDeck === true;
        const portrait = mat.userData.snowFoxPortrait === true;
        const actor = !!node.userData.characterId;
        mat.onBeforeCompile = (shader, renderer) => {
          original.call(mat, shader, renderer);
          const shadow = actor ? '#define ACTOR_SHADOW\n' + stableShadow : stableShadow;
          shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', shadow);
          if (!standard) return;
          shader.uniforms.uIllustration = this.amount;
          if (actor) {
            shader.uniforms.uActorFill = this.actorFill;
            shader.fragmentShader = '#define ACTOR_FILL\nuniform float uActorFill;\n' + shader.fragmentShader;
          }
          if (portrait) {
            const rest = 'varying vec3 vRestPosition;\n';
            const fit = mat.userData.portraitRest ?? [1, 1, 1, 1.35];
            shader.uniforms.uPortraitRest = { value: new THREE.Vector4(...fit) };
            shader.vertexShader = rest + 'uniform vec4 uPortraitRest;\n' + shader.vertexShader.replace('#include <begin_vertex>',
              '#include <begin_vertex>\nvRestPosition = (position - vec3(0.,uPortraitRest.w,0.)) / uPortraitRest.xyz + vec3(0.,1.35,0.);');
            shader.fragmentShader = '#define SNOW_FOX_PORTRAIT\n' + rest + shader.fragmentShader;
          }
          if (ground) {
            Object.assign(shader.uniforms, this.outdoor);
            shader.fragmentShader = `#define PARK_LIGHT\nuniform sampler2D uLightMap;\nuniform float uTime, uDaylight;\nuniform int uFootCount; uniform vec2 uFootHeight; uniform vec3 uFeet[${contactLimit}];\n` + shader.fragmentShader;
          }
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <lights_physical_pars_fragment>', 'uniform float uIllustration;\n' + lighting)
            .replace('#include <opaque_fragment>', surfaceFinish + '\n#include <opaque_fragment>');
        };
        mat.customProgramCacheKey = () => key + (ground ? ':illustrated-outdoor' : ':illustrated') + (portrait ? ':portrait' : '') + (actor ? ':actor' : '');
        mat.needsUpdate = true;
      }
    });
  }
}

// Depth is evaluated in view-space metres. Opposite taps cancel linear slopes
// so the ink follows silhouettes instead of covering the ground in hatch lines.
const composite = /* glsl */ `
  uniform sampler2D uScene, uDepth;
  uniform vec2 uPixel, uClip;
  uniform float uInk, uGlow, uAperture, uFocus, uExposure, uScale;
  uniform bool uCutout, uLean, uAntialias;
  varying vec2 vUv;
  float depthAt(vec2 uv) {
    float z = texture2D(uDepth, uv).x;
    return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  }

  float edgePair(vec2 direction, float z) {
    float a = depthAt(vUv + direction);
    float b = depthAt(vUv - direction);
    // Colour the near surface. Also catches small folds within the silhouette.
    float bend = max(0.0, a + b - 2.0 * z);
    return smoothstep(0.006, 0.042, bend / z);
  }

  float contact(vec2 offset, float z) {
    float dz = z - depthAt(vUv + offset);
    return smoothstep(0.005, 0.06, dz) * (1.0 - smoothstep(0.09, 0.42, dz));
  }

  // Estimate the edge tangent from the four corners, then sample *along*
  // the line. A derivative threshold alone depends on the pixel's 2x2 quad,
  // which makes a one-pixel eyelash change weight on alternate frames.
  vec3 smoothLine(vec3 center) {
    const vec3 luminance = vec3(.21, .72, .07);
    vec2 o = uPixel * .72;
    vec3 tr = textureLod(uScene, vUv + o, 0.).rgb;
    vec3 bl = textureLod(uScene, vUv - o, 0.).rgb;
    vec3 tl = textureLod(uScene, vUv + vec2(-o.x, o.y), 0.).rgb;
    vec3 br = textureLod(uScene, vUv + vec2(o.x, -o.y), 0.).rgb;
    vec4 l = vec4(dot(tr, luminance), dot(bl, luminance), dot(tl, luminance), dot(br, luminance));
    float c = dot(center, luminance);
    vec2 low = min(l.xy, l.zw), high = max(l.xy, l.zw);
    float range = max(c, max(high.x, high.y)) - min(c, min(low.x, low.y));
    if (range < .035) return center;
    vec2 d = vec2(l.y + l.w - l.x - l.z, l.x + l.w - l.y - l.z);
    vec2 stepUV = uPixel * d * (.89 / max(.065, max(abs(d.x), abs(d.y))));
    vec3 along = (textureLod(uScene, vUv + stepUV, 0.).rgb + textureLod(uScene, vUv - stepUV, 0.).rgb) * .5;
    vec3 local = (tr + bl + tl + br) * .25;
    return mix(center, mix(along, local, .25), .62 * smoothstep(.035, .27, range));
  }

  void main() {
    vec4 src = texture2D(uScene, vUv);
    if (uCutout && src.a < 0.001) { gl_FragColor = vec4(0.0); return; }
    float z = depthAt(vUv);
    vec2 px = uPixel * uScale;
    float blur = uAperture * smoothstep(0.20, 0.85, abs(uFocus / z - 1.0));
    if (z > uClip.y - 0.5) blur *= 0.15;
    vec3 color = uCutout ? src.rgb / src.a : src.rgb;
    // Smooth subpixel eye lines and nearby hair on phones without a multisample target.
    if (uAntialias && !uCutout && z < 12.0) color = smoothLine(color);
    float ink = 0.0;
    if (z < 28.0) {
      float ex = edgePair(vec2(px.x, 0), z);
      float ey = edgePair(vec2(0, px.y), z);
      ink = max(ex, ey) * (1.0 - smoothstep(2.5, 13.0, z)) * uInk;
      // Bright translucent flames and glows have no depth of their own.
      // Suppress the hidden outlines of the logs and rocks shining through them.
      ink *= 1. - smoothstep(1.04, 1.42, max(max(color.r, color.g), color.b));
      if (!uLean) {
        vec2 d = px * clamp(22.0 / z, 2.0, 10.0);
        float ao = contact(d, z) + contact(-d, z) + contact(vec2(-d.x, d.y), z) + contact(vec2(d.x, -d.y), z);
        color *= 1.0 - vec3(0.086, 0.094, 0.065) * ao;
      }
    }
    // Smaller mip levels supply a soft focus layer and broad highlight diffusion
    // without rendering the world again. Keep the original alpha at cutout edges.
    vec4 soft, wide;
    if (uLean) {
      // Two bilinear pairs approximate diffusion without a per-frame mip chain.
      vec2 d = px * vec2(1.5, .5);
      vec2 e = vec2(-d.y, d.x);
      soft = 0.25 * (texture2D(uScene, vUv + d) + texture2D(uScene, vUv - d)
                   + texture2D(uScene, vUv + e) + texture2D(uScene, vUv - e));
      wide = soft;
    } else {
      soft = textureLod(uScene, vUv, 1.75 + log2(uScale));
      wide = textureLod(uScene, vUv, 4.25 + log2(uScale));
    }
    vec3 light = wide.rgb * 0.6 + soft.rgb * 0.4;
    color = mix(color, uCutout ? soft.rgb / max(0.001, soft.a) : soft.rgb, blur);
    color = mix(color, color * vec3(0.22, 0.16, 0.25) + vec3(0.018, 0.01, 0.029), ink * (1.0 - blur));
    color += max(vec3(0), light - 0.59) * uGlow * vec3(1.0, 0.89, 0.84);
    color *= uExposure;
    // Soft shoulder to retain pastel sky values and avoid clipping emissive props.
    vec3 high = max(color - 0.75, 0.0);
    color = min(color, 0.75) + high / (1.0 + 3.4 * high);
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luma), color, 1.075);
    vec2 center = vUv - 0.5;
    color *= 1.0 - 0.38 * pow(dot(center, center), 1.4);
    gl_FragColor = vec4(max(color, vec3(0.0)), uCutout ? src.a : 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }
`;

export class IllustratedRenderer {
  private readonly coarsePointer = matchMedia('(pointer: coarse)');
  readonly surfaces = new IllustrationMaterials();
  private readonly target: THREE.WebGLRenderTarget;
  private readonly quad: FullScreenQuad;
  private readonly size = new THREE.Vector2();
  // On Retina displays, scale the scene pass independently of the output
  // surface. The full-resolution composite retains thin, antialiased strokes.
  sceneScale = 1;
  private readonly uniforms = {
    uScene: { value: null as THREE.Texture | null }, uDepth: { value: null as THREE.DepthTexture | null },
    uPixel: { value: new THREE.Vector2() }, uClip: { value: new THREE.Vector2() },
    uScale: { value: 1 }, uExposure: { value: 1 }, uFocus: { value: 3 },
    uCutout: { value: false }, uLean: { value: false }, uAntialias: { value: false },
    uInk: { value: 0.75 }, uGlow: { value: 0.3 }, uAperture: { value: 0.42 },
  };
  private mode: 'illustrated' | 'light' | 'original' = 'illustrated';

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const hdr = renderer.extensions.has('EXT_color_buffer_float');
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
    });
    this.uniforms.uScene.value = this.target.texture;
    this.uniforms.uDepth.value = this.target.depthTexture;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: this.uniforms, toneMapped: false, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: composite,
    }));
  }

  get composited() { return this.mode === 'illustrated'; }

  setMode(mode: 'illustrated' | 'light' | 'original') {
    this.mode = mode;
    this.surfaces.amount.value = mode === 'original' ? 0 : 1;
    if (mode !== 'illustrated') this.target.dispose();
  }

  setFinish(ink: number, glow: number, aperture: number) {
    this.uniforms.uInk.value = ink;
    this.uniforms.uGlow.value = glow;
    this.uniforms.uAperture.value = aperture;
  }

  setLean(lean: boolean) {
    if (this.uniforms.uLean.value === lean) return;
    this.uniforms.uLean.value = lean;
    this.target.dispose();
    this.target.texture.generateMipmaps = !lean;
    this.target.texture.minFilter = lean ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: THREE.Vector3): void {
    const renderer = this.renderer;
    if (renderer.xr.isPresenting || !this.composited) {
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(this.size);
    const x = Math.floor(this.size.x * this.sceneScale);
    const y = Math.floor(this.size.y * this.sceneScale);
    if (x < 1 || y < 1) return;
    // Avoid a multisampled half-float buffer on large or high-density displays.
    const samples = x * y <= 2200000 && !this.coarsePointer.matches && !this.uniforms.uLean.value ? 4 : 0;
    if (this.target.samples !== samples) {
      this.target.dispose();
      this.target.samples = samples;
    }
    this.target.setSize(x, y);
    this.uniforms.uPixel.value.set(1 / x, 1 / y);
    this.uniforms.uAntialias.value = samples === 0;
    this.uniforms.uScale.value = Math.max(1, Math.min(2, renderer.getPixelRatio() * this.sceneScale));
    this.uniforms.uClip.value.set(camera.near, camera.far);
    this.uniforms.uFocus.value = Math.max(1.2, camera.position.distanceTo(focus));
    this.uniforms.uExposure.value = renderer.toneMappingExposure;
    this.uniforms.uCutout.value = scene.background === null;
    renderer.setRenderTarget(this.target);
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    this.quad.render(renderer);
  }
}
