import * as THREE from 'three';

/** The wing outline, vein pattern and flight are generated locally. Allocate only on first use. */
export function parkButterflies(root: THREE.Group) {
  const wings = [-1, 1].map(s => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -.31);
    shape.bezierCurveTo(s * .23, -.88, s * .92, -.64, s * .69, -.02);
    shape.bezierCurveTo(s * .88, .013, s * 1.14, .69, s * .9, .8);
    shape.bezierCurveTo(s * .52, .86, s * .09, .39, 0, .18);
    shape.lineTo(0, -.31);
    return shape;
  });
  const clock = { value: 0 };
  const wind = { value: 0 };
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { clock, wind },
    vertexShader: /* glsl */ `
      uniform float clock, wind;
      varying vec2 wing;
      varying float hue;
      mat2 spin(float t) {
        return mat2(cos(t),sin(t),-sin(t),cos(t));
      }
      void main() {
        float i = float(gl_InstanceID);
        float phase = i * 2.4;
        float seed = fract(31.7*sin(i*13.43));
        float lift = fract(53.1*sin(i*8.37+.43));
        float t = clock + .28 - seed * .53;
        float life = smoothstep(0.,1.3,t)*(1.-smoothstep(8.,11.,t));
        float a = phase + t*(.64+seed*.51);
        vec3 p = position;
        wing = vec2(abs(p.x),p.y);
        hue = mod(i,3.);
        float beat = .48+.77*sin(phase+t*(16.+seed*8.));
        p.xz = spin(beat*sign(p.x)) * p.xz;
        p.xy = spin(.53*cos(1.76*a)+.21*sin(t*6.)) * p.xy;
        p.xz = spin(.63*sin(a)) * p.xz;
        p *= life*(.054+.05*seed);
        float arc = (1.-life)*2.62;
        p.x += cos(a)*(.52+seed*.91+arc) + wind*.08*sin(t);
        p.y += .69+1.69*lift+.36*sin(phase+t*(1.7+seed))+.071*cos(t*8.+i)+arc;
        // Keep the busiest part of each circle behind the portrait.
        p.z += sin(a)*.73-.91;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 wing;
      varying float hue;
      void main() {
        float radius = length(wing*vec2(1.,1.1));
        float angle = atan(wing.y,wing.x+.002);
        vec3 ink = vec3(.048,.031,.107);
        vec3 color = hue < .5 ? vec3(1.5,.48,.013) : hue < 1.5 ? vec3(.084,.93,1.36) : vec3(1.4,.24,.56);
        float dots = sin(angle*22.+.6)*.031;
        float rim = radius + dots - .38*max(0.,wing.y);
        color = mix(color,ink,smoothstep(.66,.78,rim));
        color = mix(color,ink,.47*smoothstep(.93,1.,cos(17.*angle)));
        color += vec3(1.38,.96,.63)*smoothstep(.86,1.,cos(angle*23.))*(1.-smoothstep(.01,.064,abs(rim-.79)));
        color = mix(ink,color,smoothstep(.02,.16,wing.x));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const flock = new THREE.InstancedMesh(new THREE.ShapeGeometry(wings, 6), material, 21);
  flock.name = 'Park butterflies';
  flock.raycast = () => {};
  flock.frustumCulled = false;
  root.add(flock);
  return {
    start(center: THREE.Vector3) {
      clock.value = 0;
      flock.visible = true;
      flock.position.copy(center);
    },
    update(delta: number, strength: number) {
      if (!flock.visible) return;
      wind.value = strength;
      clock.value += delta;
      flock.visible = clock.value < 12;
    },
  };
}
