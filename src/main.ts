import {
  Engine,
  Scene,
  Vector3,
  Color3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  MeshBuilder,
  StandardMaterial,
  UniversalCamera
} from "@babylonjs/core";

import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const fpsDisplay = document.querySelector<HTMLDivElement>("#fps")!;

const engine = new Engine(canvas, true);

const scene = new Scene(engine);
scene.clearColor = new Color4(0.65, 0.82, 0.96, 1);

const ambientLight = new HemisphericLight(
  "ambient",
  new Vector3(0, 1, 0),
  scene
);
ambientLight.intensity = 0.8;

const sunlight = new DirectionalLight(
  "sun",
  new Vector3(-1, -2, -1),
  scene
);
sunlight.intensity = 0.7;

function material(name: string, color: Color3) {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseColor = color;
  mat.specularColor = new Color3(0.1, 0.1, 0.1);
  return mat;
}

// Spielfläche
const arenaSize = 40;

const ground = MeshBuilder.CreateGround(
  "ground",
  { width: arenaSize, height: arenaSize },
  scene
);
ground.material = material(
  "grass",
  new Color3(0.32, 0.62, 0.22)
);

// Begrenzungen
const wallMaterial = material(
  "wallMaterial",
  new Color3(0.45, 0.30, 0.16)
);

function createWall(
  name: string,
  width: number,
  depth: number,
  x: number,
  z: number
) {
  const wall = MeshBuilder.CreateBox(
    name,
    { width, height: 1.2, depth },
    scene
  );
  wall.position.set(x, 0.6, z);
  wall.material = wallMaterial;
}

createWall("north", 40, 0.5, 0, 20);
createWall("south", 40, 0.5, 0, -20);
createWall("east", 0.5, 40, 20, 0);
createWall("west", 0.5, 40, -20, 0);

// Vorläufige Spielfigur
const player = MeshBuilder.CreateBox(
  "player",
  { size: 1.2 },
  scene
);
player.position.set(0, 0.6, 0);
player.material = material(
  "playerMaterial",
  new Color3(0.12, 0.42, 0.95)
);

// Third-Person-Kamera
const camera = new UniversalCamera(
  "camera",
  new Vector3(0, 5, -9),
  scene
);

camera.minZ = 0.1;
scene.activeCamera = camera;

let yaw = 0;
let pitch = 0.42;
let sensitivity = 1;

const cameraDistance = 9;

// Eingabesteuerung
const keyboard = new Set<string>();
const touches = new Map<number, string>();

function normalizeKey(key: string) {
  return key === " " ? "space" : key.toLowerCase();
}

window.addEventListener("keydown", (event) => {
  const key = normalizeKey(event.key);

  if (event.target instanceof HTMLInputElement) return;

  if (["w", "a", "s", "d", "space",
       "arrowup", "arrowdown",
       "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
    keyboard.add(key);
  }
});

window.addEventListener("keyup", (event) => {
  keyboard.delete(normalizeKey(event.key));
});

function pressed(...keys: string[]) {
  return keys.some(
    key => keyboard.has(key) ||
      Array.from(touches.values()).includes(key)
  );
}

// Virtueller Joystick
const joystick =
  document.querySelector<HTMLDivElement>("#joystick")!;

const knob =
  document.querySelector<HTMLDivElement>("#joystick-knob")!;

let joystickPointer: number | null = null;
let joystickX = 0;
let joystickY = 0;

function updateJoystick(event: PointerEvent) {
  const rect = joystick.getBoundingClientRect();

  let x = event.clientX - rect.left - rect.width / 2;
  let y = event.clientY - rect.top - rect.height / 2;

  const radius = rect.width * 0.32;
  const length = Math.hypot(x, y);

  if (length > radius) {
    x *= radius / length;
    y *= radius / length;
  }

  joystickX = x / radius;
  joystickY = -y / radius;

  knob.style.transform =
    `translate(${x}px, ${y}px)`;
}

joystick.addEventListener("pointerdown", event => {
  if (joystickPointer !== null) return;

  event.preventDefault();
  joystickPointer = event.pointerId;
  joystick.setPointerCapture(event.pointerId);
  updateJoystick(event);
});

joystick.addEventListener("pointermove", event => {
  if (event.pointerId === joystickPointer) {
    updateJoystick(event);
  }
});

function resetJoystick() {
  joystickPointer = null;
  joystickX = 0;
  joystickY = 0;
  knob.style.transform = "translate(0px, 0px)";
}

function releaseJoystick(event: PointerEvent) {
  if (event.pointerId === joystickPointer) {
    resetJoystick();
  }
}

joystick.addEventListener("pointerup", releaseJoystick);
joystick.addEventListener("pointercancel", releaseJoystick);
joystick.addEventListener("lostpointercapture", releaseJoystick);

// Kamerasteuerung: Maus und Touch
let lookPointer: number | null = null;
let lastLookX = 0;
let lastLookY = 0;

canvas.addEventListener("pointerdown", event => {
  if (lookPointer !== null) return;

  if (event.pointerType === "touch" &&
      event.clientX < window.innerWidth / 2) return;

  event.preventDefault();

  lookPointer = event.pointerId;
  lastLookX = event.clientX;
  lastLookY = event.clientY;

  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  if (event.pointerId !== lookPointer) return;

  const dx = event.clientX - lastLookX;
  const dy = event.clientY - lastLookY;

  lastLookX = event.clientX;
  lastLookY = event.clientY;

  yaw += dx * 0.005 * sensitivity;
  pitch -= dy * 0.005 * sensitivity;

  pitch = Math.max(-0.15, Math.min(1.15, pitch));
});

function releaseLook(event: PointerEvent) {
  if (event.pointerId === lookPointer) {
    lookPointer = null;
  }
}

canvas.addEventListener("pointerup", releaseLook);
canvas.addEventListener("pointercancel", releaseLook);
canvas.addEventListener("lostpointercapture", releaseLook);

canvas.addEventListener("contextmenu", event => {
  event.preventDefault();
});

// Sprungtaste
const jumpButton =
  document.querySelector<HTMLButtonElement>("#jump")!;

jumpButton.addEventListener("pointerdown", event => {
  event.preventDefault();
  jumpButton.setPointerCapture(event.pointerId);
  touches.set(event.pointerId, "space");
  jumpButton.classList.add("active");
});

function releaseJump(event: PointerEvent) {
  touches.delete(event.pointerId);
  jumpButton.classList.remove("active");
}

jumpButton.addEventListener("pointerup", releaseJump);
jumpButton.addEventListener("pointercancel", releaseJump);
jumpButton.addEventListener("lostpointercapture", releaseJump);

// Einstellungen
const settings =
  document.querySelector<HTMLDivElement>("#settings")!;

const sensitivityInput =
  document.querySelector<HTMLInputElement>("#sensitivity")!;

document.querySelector("#settings-toggle")!
  .addEventListener("click", () => {
    resetInput();
    settings.hidden = !settings.hidden;
  });

document.querySelector("#settings-close")!
  .addEventListener("click", () => {
    settings.hidden = true;
  });

sensitivityInput.addEventListener("input", () => {
  sensitivity = Number(sensitivityInput.value);
});

function resetInput() {
  keyboard.clear();
  touches.clear();
  resetJoystick();
  lookPointer = null;
  jumpButton.classList.remove("active");
}

window.addEventListener("blur", resetInput);
document.addEventListener("visibilitychange", resetInput);

// Bewegung und vereinfachte Schwerkraft
const speed = 6;
const gravity = 18;
const jumpSpeed = 7;

let verticalVelocity = 0;
let grounded = true;
let previousJump = false;

scene.onBeforeRenderObservable.add(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);

  let moveX = joystickX;
  let moveZ = joystickY;

  if (pressed("w", "arrowup")) moveZ += 1;
  if (pressed("s", "arrowdown")) moveZ -= 1;
  if (pressed("a", "arrowleft")) moveX -= 1;
  if (pressed("d", "arrowright")) moveX += 1;

  const length = Math.hypot(moveX, moveZ);

  if (length > 1) {
    moveX /= length;
    moveZ /= length;
  }

  const forward = new Vector3(
    Math.sin(yaw), 0, Math.cos(yaw)
  );

  const right = new Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  const direction = forward.scale(moveZ)
    .add(right.scale(moveX));

  player.position.addInPlace(direction.scale(speed * dt));

  // Spielfigur folgt der Blickrichtung
  player.rotation.y = yaw;

  const jumpPressed = pressed("space");

  if (jumpPressed && !previousJump && grounded) {
    verticalVelocity = jumpSpeed;
    grounded = false;
  }

  previousJump = jumpPressed;

  verticalVelocity -= gravity * dt;
  player.position.y += verticalVelocity * dt;

  if (player.position.y <= 0.6) {
    player.position.y = 0.6;
    verticalVelocity = 0;
    grounded = true;
  }

  const limit = 19.1;

  player.position.x = Math.max(
    -limit, Math.min(limit, player.position.x)
  );

  player.position.z = Math.max(
    -limit, Math.min(limit, player.position.z)
  );

  // Kamera relativ zur Blickrichtung positionieren
  const target = player.position.add(
    new Vector3(0, 0.8, 0)
  );

  const horizontalDistance =
    cameraDistance * Math.cos(pitch);

  camera.position.set(
    target.x - Math.sin(yaw) * horizontalDistance,
    target.y + Math.sin(pitch) * cameraDistance,
    target.z - Math.cos(yaw) * horizontalDistance
  );

  camera.setTarget(target);
});

// Rendering
let lastFpsUpdate = 0;

engine.runRenderLoop(() => {
  scene.render();

  const now = performance.now();

  if (now - lastFpsUpdate > 500) {
    fpsDisplay.textContent =
      `FPS: ${Math.round(engine.getFps())}`;

    lastFpsUpdate = now;
  }
});

window.addEventListener("resize", () => engine.resize());
