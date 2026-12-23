import * as THREE from './vendor/three.module.js';

const tau = Math.PI * 2;

// Thin, torn ribbons cut from a tempered slab. Each turn narrows toward its tip.
function shaving(phase) {
  const vertices = [], triangles = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const theta = t * (4.6 + phase * 3);
    const radius = .4 - .22 * t;
    for (let j = 0; j < 4; j++) {
      const v = j / 3 - .5;
      const width = (.22 + phase * .17) * (1 - .55 * t) + .018 * Math.sin(i * 4.5);
      const r = radius + v * v * .042 + v * .08 * Math.sin(theta);
      vertices.push(r * Math.cos(theta), t * .64 + v * width - .32, r * Math.sin(theta));
      const k = i * 4 + j;
      if (i && j) triangles.push(k - 5,k - 4,k,k,k - 1,k - 5);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function crumb(seed) {
  const shape = new THREE.DodecahedronGeometry(1, 0);
  const positions = shape.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const size = .85 + .27 * Math.sin(15 * x + 6 * y + 12 * z + seed);
    positions.setXYZ(i, x * size, y * size * .62, z * size * .73);
  }
  shape.computeVertexNormals();
  return shape;
}

// Keep the original framing at the entrance. A curved surface gives the glaze
// and truffles a small amount of parallax as the camera moves in.
function relief(image) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms: {photo:{value:texture}, strength:{value:1}, lightX:{value:0}},
    vertexShader:`
      varying vec2 positionUV;
      varying vec4 screen;
      void main() {
        positionUV = uv;
        float shoulder = max(0., 1. - pow(abs(uv.x - .5) * 4.3, 2.));
        float depth = shoulder * smoothstep(.05,.31,uv.y) * (1. - smoothstep(.63,.97,uv.y));
        vec3 p = position;
        p.z += .048 * depth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        screen = gl_Position;
      }`,
    fragmentShader:`
      uniform sampler2D photo;
      uniform float strength;
      uniform float lightX;
      varying vec2 positionUV;
      varying vec4 screen;
      void main() {
        vec2 uv = positionUV;
        vec3 rgb = texture2D(photo,uv).rgb;
        float edge = smoothstep(.02,.268,uv.x) * (1.-smoothstep(.84,1.,uv.x));
        edge *= smoothstep(0.,.077,uv.y) * (1. - smoothstep(.93,1.,uv.y));
        edge *= smoothstep(-.23,-.025,screen.x/screen.w);
        float reflection = exp(-pow(abs(uv.x - .33 - lightX * .035) * 18., 2.));
        gl_FragColor = vec4(rgb * (1. + .13 * reflection), edge * strength);
        #include <colorspace_fragment>
      }`
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1,1,60,34),mat);
}

export function createAtelier(canvas, image) {
  const gl = canvas.getContext('webgl2', {alpha:true,antialias:true,powerPreference:'low-power'});
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .08, 25);
  const cake = relief(image);
  cake.renderOrder = -2;
  const key = new THREE.DirectionalLight(0xffd6ad, 2.2);
  const rim = new THREE.DirectionalLight(0xffbc79, 4);
  rim.position.set(3,4,-4);
  scene.add(key, rim, new THREE.HemisphereLight(0xffdec6,0x692708,1.15),cake);
  scene.fog = new THREE.FogExp2(0x26120d,.099);
  const cocoa = new THREE.MeshStandardMaterial({color:0x994f2c,roughness:.86,flatShading:true});
  const chocolate = new THREE.MeshStandardMaterial({color:0x69311d,side:THREE.DoubleSide,roughness:.39});
  const cream = new THREE.MeshStandardMaterial({color:0xe5bc8e,side:THREE.DoubleSide,roughness:.65});
  const shavings = [shaving(.09),shaving(.54),shaving(.82)];
  const fragments = [crumb(7),crumb(3.6)];
  const flakes = [];
  // Coordinates are relative to the lens at its resting position.
  const accents = [
    [.482,.29,.60,.102], [.93,.22,-.7,.092], [.974,.713,.81,.13],
    [.418,.744,1.1,.067], [.562,.153,-.1,.043], [.081,.93,1.45,.18],
    [.315,.38,-1.1,.135], [.731,.68,-.4,.19], [.23,.76,.68,.16]
  ];
  for (const [i, [x,y,z,size]] of accents.entries()) {
    const mesh = new THREE.Mesh(shavings[i % 3], (i === 7 ? cream : chocolate).clone());
    mesh.material.transparent = true;
    mesh.material.depthWrite = false;
    scene.add(mesh);
    flakes.push({mesh, x, y, z, size, secondary:i >= 5});
  }
  let seed = 529;
  function random() {
    seed = Math.imul(seed,1664525) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  const dust = new THREE.Group();
  scene.add(dust);
  const dummy = new THREE.Object3D();
  const screen = new THREE.Vector3();
  cocoa.transparent = true;
  const batches = fragments.map(geometry => {
    const pieces = Array.from({length:230}, (_, i) => {
      const t = random() * tau;
      const offset = random() ** 3;
      const x = .734 + (.262 + .12 * offset) * Math.cos(t) + (random() - .5) * .13;
      const y = .522 + (.369 + .22 * offset) * Math.sin(t) + (random() - .5) * .17;
      const z = random() * 3.5 - 1.6;
      const size = i % 19 === 0 ? .003 + random() * .005 : .00045 + random() ** 3 * .002;
      return {x,y,z,size,angle:random() * tau};
    });
    const group = new THREE.InstancedMesh(geometry,cocoa,pieces.length);
    pieces.forEach((piece,i) => group.setColorAt(i,new THREE.Color().setScalar(.35 + random() * .9)));
    dust.add(group);
    return {pieces,group};
  });
  let height, width, viewHeight, viewWidth, cakeHeight, dpr;
  let quality = 1.45;
  const worldHeight = distance => 2 * distance * Math.tan(camera.fov * Math.PI / 360);
  function position(obj,x,y,z,size) {
    const h = worldHeight(5-z);
    obj.position.set((x-.5)*h*camera.aspect,(.5-y)*h,z);
    obj.scale.setScalar(h*size);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio,quality,Math.sqrt(3000000/(width*height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    viewHeight = worldHeight(5);
    viewWidth = viewHeight * camera.aspect;
    cakeHeight = image.offsetHeight || height * .8;
    cake.scale.set(viewHeight * cakeHeight / height * image.naturalWidth / image.naturalHeight,
      viewHeight * cakeHeight / height,viewHeight);
    cake.position.set(.218*viewWidth,-.029*viewHeight,0);
    for (const {pieces,group} of batches) {
      pieces.forEach(({x,y,z,size,angle},i) => {
        position(dummy,x,y,z,size);
        dummy.rotation.set(angle,angle*4,angle*2);
        dummy.updateMatrix();
        group.setMatrixAt(i,dummy.matrix);
      });
      group.instanceMatrix.needsUpdate = true;
      group.computeBoundingSphere();
    }
  }
  resize();
  let slow = 0, previous = 0;
  function draw(state, mouse, time) {
    if (gl.isContextLost()) return;
    const {travel, light, reveal, featured, focus, scale, intensity} = state;
    const orbit = mouse.x * .03 + Math.sin(time*.34)*.01;
    camera.position.set(viewWidth * travel*.17 + orbit + state.drift,mouse.y*.036 + viewHeight * focus*.11,5 - travel * 1.54 + state.drift*.55);
    camera.rotation.set(.018*mouse.y + focus*.044,-orbit*.12 - travel*.053,-focus*.049);
    cake.rotation.y = orbit + travel*.082;
    cake.position.y = viewHeight * (-.029 - .024*(1-reveal));
    cake.material.uniforms.lightX.value = mouse.x + travel*3;
    cake.material.uniforms.strength.value = featured * reveal * state.entrance;
    cake.visible = cake.material.uniforms.strength.value > .001;
    key.position.set(-2 + light*3 + state.drift*3,4,4);
    key.intensity = 2.4 + light * .9;
    rim.intensity = 3.75 + focus * 1.9;
    dust.position.y = .018*Math.sin(time*.48) - .24*travel;
    dust.rotation.z = .012*Math.sin(time*.31) + .15*travel;
    dust.visible = intensity > .001;
    cocoa.opacity = intensity;
    camera.updateMatrixWorld();
    flakes.forEach(({mesh,x,y,z,size,secondary},i) => {
      const amount = secondary ? focus : scale;
      mesh.visible = amount > .003 && intensity > .001;
      if (!mesh.visible) return;
      position(mesh,x + .009*Math.sin(time*.42+i) - travel*.028,y + .012*Math.cos(time*.36+i) + .085*travel,
        z,size*amount*(1-.32*focus));
      // Feather the curls around the active column of type in lens space.
      screen.copy(mesh.position).project(camera);
      const side = THREE.MathUtils.smoothstep(screen.x,-.15,.13);
      const clearance = THREE.MathUtils.lerp(side,1-side,state.rightCopy);
      const margin = THREE.MathUtils.smoothstep(Math.abs(screen.y),.5,.82);
      mesh.material.opacity = intensity * THREE.MathUtils.lerp(clearance,1,Math.max(margin,state.drift));
      mesh.rotation.set(i+.29+travel*1.5, i*.75 + .12*Math.sin(time*.52+i),i*2+travel*1.8);
    });
    renderer.render(scene,camera);
    const gap = time - previous;
    previous = time;
    if (gap > .03 && gap < .12 && state.drift <= .2) slow++;
    else slow = Math.max(0,slow-1);
    if (slow > 20 && dpr > .85) { quality = Math.max(.8,dpr*.78); slow = 0; resize(); }
  }
  function dispose() {
    for (const {mesh} of flakes) mesh.material.dispose();
    for (const {group} of batches) group.dispose();
    for (const item of [...fragments,...shavings,cocoa,cream,chocolate,cake.material,cake.geometry]) item.dispose();
    cake.material.uniforms.photo.value.dispose();
    renderer.dispose();
  }
  return {draw,resize,dispose};
}
