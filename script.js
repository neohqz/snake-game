// === Snake 3D — Three.js ===
(() => {
  const COLS = 20, ROWS = 20, CELL = 1, GAP = 0.08;
  const BOARD_W = COLS * CELL, BOARD_H = ROWS * CELL;

  // Three.js setup
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a1a);
  scene.fog = new THREE.Fog(0x0a0a1a, 30, 55);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(BOARD_W / 2, 22, BOARD_H / 2 + 16);
  camera.lookAt(BOARD_W / 2, 0, BOARD_H / 2);

  // Lights
  const ambient = new THREE.AmbientLight(0x334466, 0.6);
  scene.add(ambient);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(15, 25, 20);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.left = -15; dirLight.shadow.camera.right = 25;
  dirLight.shadow.camera.top = 25; dirLight.shadow.camera.bottom = -5;
  scene.add(dirLight);

  const pointLight = new THREE.PointLight(0x53d8fb, 0.5, 40);
  pointLight.position.set(BOARD_W / 2, 8, BOARD_H / 2);
  scene.add(pointLight);

  // Board
  const boardGeo = new THREE.BoxGeometry(BOARD_W + 0.4, 0.2, BOARD_H + 0.4);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x0f3460, metalness: 0.3, roughness: 0.7 });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.set(BOARD_W / 2 - 0.5, -0.15, BOARD_H / 2 - 0.5);
  board.receiveShadow = true;
  scene.add(board);

  // Grid lines
  const gridGroup = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06 });
  for (let i = 0; i <= COLS; i++) {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(i * CELL - 0.5, 0.01, -0.5),
      new THREE.Vector3(i * CELL - 0.5, 0.01, BOARD_H - 0.5)
    ]);
    gridGroup.add(new THREE.Line(g, lineMat));
  }
  for (let j = 0; j <= ROWS; j++) {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, 0.01, j * CELL - 0.5),
      new THREE.Vector3(BOARD_W - 0.5, 0.01, j * CELL - 0.5)
    ]);
    gridGroup.add(new THREE.Line(g, lineMat));
  }
  scene.add(gridGroup);

  // Border walls
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x16213e, metalness: 0.4, roughness: 0.6 });
  const wallH = 0.5;
  function addWall(w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
  }
  addWall(BOARD_W + 1, wallH, 0.3, BOARD_W/2 - 0.5, wallH/2 - 0.05, -0.65);
  addWall(BOARD_W + 1, wallH, 0.3, BOARD_W/2 - 0.5, wallH/2 - 0.05, BOARD_H - 0.35);
  addWall(0.3, wallH, BOARD_H + 0.4, -0.65, wallH/2 - 0.05, BOARD_H/2 - 0.5);
  addWall(0.3, wallH, BOARD_H + 0.4, BOARD_W - 0.35, wallH/2 - 0.05, BOARD_H/2 - 0.5);

  // Materials
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe94560, metalness: 0.3, roughness: 0.4, emissive: 0xe94560, emissiveIntensity: 0.3 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x53d8fb, metalness: 0.3, roughness: 0.4, emissive: 0x53d8fb, emissiveIntensity: 0.15 });
  const foodMat = new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.5, roughness: 0.3, emissive: 0xf5c518, emissiveIntensity: 0.4 });

  const segGeo = new THREE.BoxGeometry(CELL - GAP, CELL * 0.6, CELL - GAP);
  const foodGeo = new THREE.SphereGeometry(CELL * 0.35, 16, 16);

  // Game state
  let snake, dir, nextDir, food, score, running, speed, lastTime;
  let snakeMeshes = [], foodMesh = null;

  const scoreEl = document.getElementById('score');
  const overlay = document.getElementById('overlay');

  function init() {
    // Clear old meshes
    snakeMeshes.forEach(m => scene.remove(m));
    snakeMeshes = [];
    if (foodMesh) scene.remove(foodMesh);

    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0; running = true; speed = 120; lastTime = 0;
    overlay.classList.add('hidden');
    placeFood();
    updateScore();
    buildSnakeMeshes();
  }

  function placeFood() {
    do {
      food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    } while (snake.some(s => s.x === food.x && s.y === food.y));

    if (foodMesh) scene.remove(foodMesh);
    foodMesh = new THREE.Mesh(foodGeo, foodMat);
    foodMesh.castShadow = true;
    foodMesh.position.set(food.x * CELL, CELL * 0.35, food.y * CELL);
    scene.add(foodMesh);
  }

  function updateScore() {
    scoreEl.textContent = 'Score: ' + score;
  }

  function buildSnakeMeshes() {
    // Sync mesh count with snake length
    while (snakeMeshes.length < snake.length) {
      const m = new THREE.Mesh(segGeo, snakeMeshes.length === 0 ? headMat : bodyMat);
      m.castShadow = true;
      scene.add(m);
      snakeMeshes.push(m);
    }
    while (snakeMeshes.length > snake.length) {
      scene.remove(snakeMeshes.pop());
    }
    // Update positions & materials
    snake.forEach((s, i) => {
      const m = snakeMeshes[i];
      m.material = i === 0 ? headMat : bodyMat;
      m.position.set(s.x * CELL, CELL * 0.3, s.y * CELL);
    });
  }

  function update() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS ||
        snake.some(s => s.x === head.x && s.y === head.y)) {
      running = false;
      overlay.classList.remove('hidden');
      return;
    }

    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score++;
      updateScore();
      placeFood();
      if (speed > 60) speed -= 2;
    } else {
      snake.pop();
    }
    buildSnakeMeshes();
  }

  // Animate food bobbing
  function animateFood(t) {
    if (foodMesh) {
      foodMesh.position.y = CELL * 0.35 + Math.sin(t * 0.003) * 0.15;
      foodMesh.rotation.y = t * 0.002;
    }
  }

  // Smooth camera
  function animateCamera(t) {
    const cx = BOARD_W / 2;
    const cz = BOARD_H / 2;
    const r = 22;
    const angle = t * 0.00008;
    camera.position.x = cx + Math.sin(angle) * 4;
    camera.position.z = cz + 16 + Math.cos(angle) * 2;
    camera.lookAt(cx, 0, cz);
  }

  // Main loop
  function loop(ts) {
    requestAnimationFrame(loop);
    if (running && ts - lastTime > speed) {
      lastTime = ts;
      update();
    }
    animateFood(ts);
    animateCamera(ts);
    renderer.render(scene, camera);
  }

  // Input
  document.addEventListener('keydown', e => {
    const map = {
      ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 }, W: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 }, S: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 }, A: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 }, D: { x: 1, y: 0 }
    };
    const d = map[e.key];
    if (d && !(d.x === -dir.x && d.y === -dir.y)) nextDir = d;
    if (e.key === ' ' && !running) init();
  });

  // Resize
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  init();
  requestAnimationFrame(loop);
})();
