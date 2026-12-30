// ---------------------------------------------------------------------------
// Engine: the renderer, the scene, the camera and the post-processing stack
// (bloom, a filmic grade pass, optional depth of field). createEngine() also
// reports whether the GPU is coarse-pointer or software, which the rest of the
// game uses to skip the expensive passes.
// ---------------------------------------------------------------------------

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";

export function createEngine() {
  const canvas = document.getElementById("scene");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.75;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const isCoarse = window.matchMedia("(pointer: coarse)").matches;

  // software GL (headless, very old devices) skips shadows and depth of field
  const glCtx = renderer.getContext();
  const dbgInfo = glCtx.getExtension("WEBGL_debug_renderer_info");
  const glRenderer = dbgInfo
    ? String(glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL))
    : "";
  const isSoftwareGL = /swiftshader|llvmpipe|software/i.test(glRenderer);
  if (isSoftwareGL) renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03080e);
  scene.fog = new THREE.FogExp2(0x241a16, 0.011);

  const camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.1,
    400
  );
  camera.position.set(0, 1.7, 12);
  camera.rotation.order = "YXZ";

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),
    0.42,
    0.5,
    0.36
  );
  composer.addPass(bloom);

  // filmic finish: vignette + a little grain
  const VignetteGrain = {
    uniforms: {
      tDiffuse: { value: null },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float time;
      varying vec2 vUv;
      float rand(vec2 co) {
        return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
      }
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float d = distance(vUv, vec2(0.5));
        float vig = smoothstep(0.9, 0.25, d);
        c.rgb *= mix(0.78, 1.0, vig);
        c.rgb += (rand(vUv + fract(time)) - 0.5) * 0.02;
        gl_FragColor = c;
      }
    `,
  };
  const vignette = new ShaderPass(VignetteGrain);
  composer.addPass(vignette);

  // colour grade: contrast, saturation, split tone and a touch of chromatic aberration
  const GradePass = {
    uniforms: { tDiffuse: { value: null } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec2 dir = vUv - 0.5;
        float d = length(dir);
        vec2 off = dir * d * 0.0012;
        vec4 c;
        c.r = texture2D(tDiffuse, vUv + off).r;
        c.g = texture2D(tDiffuse, vUv).g;
        c.b = texture2D(tDiffuse, vUv - off).b;
        c.a = 1.0;

        vec3 col = c.rgb;

        // anamorphic streak: bright pixels smear sideways
        vec3 streak = vec3(0.0);
        for (int i = 1; i <= 6; i++) {
          float o = float(i) * 0.0045;
          vec3 a = texture2D(tDiffuse, vUv + vec2(o, 0.0)).rgb;
          vec3 b = texture2D(tDiffuse, vUv - vec2(o, 0.0)).rgb;
          streak += max(a - 0.62, 0.0) + max(b - 0.62, 0.0);
        }
        col += streak * 0.018 * vec3(0.95, 0.85, 0.65);

        col = (col - 0.5) * 1.12 + 0.5;
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(l), col, 1.14);
        col += (1.0 - l) * vec3(-0.012, 0.0, 0.03);
        col += l * vec3(0.03, 0.012, -0.01);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
  const grade = new ShaderPass(GradePass);
  composer.addPass(grade);

  // depth of field on desktop only
  let bokehPass = null;
  if (!isCoarse && !isSoftwareGL) {
    bokehPass = new BokehPass(scene, camera, {
      focus: 18,
      aperture: 0.00022,
      maxblur: 0.0018,
    });
    // off while walking: a fixed focus distance blurred most of the frame
    bokehPass.enabled = false;
    composer.insertPass(bokehPass, 1);
  }


  return {
    canvas,
    renderer,
    scene,
    camera,
    composer,
    bloom,
    grade,
    bokehPass,
    isCoarse,
    isSoftwareGL,
  };
}
