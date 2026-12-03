// Ready-made Three.js view: draw3d(poll, onVote) shows one column per option.
// Drag to orbit, scroll to zoom, click a column to vote.
let view3d; // a promise, so the scene is created only once

function draw3d(poll, onVote) {
  view3d ??= createView();
  view3d.then((view) => view.update(poll, onVote)).catch((error) => {
    console.warn("3D view unavailable:", error.message);
    document.querySelector("#view3d").textContent = "3D view unavailable";
  });
}

async function createView() {
  const THREE = await import("three");
  const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
  const container = document.querySelector("#view3d");

  // The three basics: scene, camera, renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(3.2, 4.6, 8.6);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight("white", "#8896A5", 2.2));
  const sun = new THREE.DirectionalLight("white", 1.6);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  scene.add(new THREE.GridHelper(10, 10, "#C9D3DC", "#E3E9EE"));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.3, 0);
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.enablePan = false;

  const geometry = new THREE.BoxGeometry(0.9, 1, 0.9).translate(0, 0.5, 0);
  let columns = [];
  let vote = () => {};

  // Text in 3D: draw it on a small canvas and use that as a picture
  function makeLabel(text) {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 64;
    const pen = canvas.getContext("2d");
    pen.font = "600 36px Segoe UI, sans-serif";
    pen.fillStyle = "#2D2D48";
    pen.textAlign = "center";
    pen.fillText(text, 192, 44, 372);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
    sprite.scale.set(2.4, 0.4, 1);
    return sprite;
  }

  function removeColumn(column) {
    scene.remove(column.mesh, column.label);
    column.mesh.material.dispose();
    column.label.material.map.dispose();
    column.label.material.dispose();
  }

  function update(poll, onVote) {
    vote = onVote ?? vote;
    const best = Math.max(0, ...poll.map((o) => o.votes));
    const old = new Map(columns.map((c) => [c.option, c]));
    const gap = Math.min(1.6, 9 / Math.max(1, poll.length));

    columns = poll.map((option, index) => {
      const column = old.get(option) ?? { option, height: 0.02, mesh: new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.45 })) };
      if (column.label) {
        scene.remove(column.label);
        column.label.material.map.dispose();
        column.label.material.dispose();
      }
      column.label = makeLabel(`${option.name} ${option.votes}`);
      column.goal = best > 0 ? Math.max(0.02, (option.votes / best) * 3.5) : 0.02;
      column.mesh.material.color.set(best > 0 && option.votes === best ? "#FF555E" : "#4F87A0");
      column.mesh.position.x = (index - (poll.length - 1) / 2) * gap;
      column.mesh.scale.x = column.mesh.scale.z = gap / 1.6;
      column.mesh.userData.index = index;
      scene.add(column.mesh, column.label);
      old.delete(option);
      return column;
    });
    old.forEach(removeColumn);
  }

  // Which column is under the mouse? A ray from the camera finds it.
  const ray = new THREE.Raycaster();
  function pick(event) {
    const box = renderer.domElement.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = -((event.clientY - box.top) / box.height) * 2 + 1;
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    return ray.intersectObjects(columns.map((c) => c.mesh))[0]?.object;
  }

  let start;
  renderer.domElement.addEventListener("pointerdown", (event) => {
    start = { x: event.clientX, y: event.clientY };
  });
  renderer.domElement.addEventListener("pointerup", (event) => {
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return; // a drag
    const mesh = pick(event);
    if (mesh) vote(mesh.userData.index);
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    renderer.domElement.style.cursor = pick(event) ? "pointer" : "grab";
  });

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // The render loop: columns glide to their new height
  renderer.setAnimationLoop(() => {
    columns.forEach((c) => {
      c.height += (c.goal - c.height) * 0.12;
      c.mesh.scale.y = c.height;
      c.label.position.set(c.mesh.position.x, c.height + 0.35, 0);
    });
    controls.update();
    renderer.render(scene, camera);
  });

  return { update };
}
