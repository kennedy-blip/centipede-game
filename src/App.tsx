import { useState, useEffect, useCallback, useRef } from 'react';

// Game constants
const GRID_WIDTH = 40;
const GRID_HEIGHT = 36;
const CELL_SIZE = 16;
const PLAYER_Y_MIN = GRID_HEIGHT - 6;

// Types
interface Position {
  x: number;
  y: number;
}

interface CentipedeSegment {
  id: number;
  x: number;
  y: number;
  isHead: boolean;
  direction: 1 | -1;
  alive: boolean;
}

interface Mushroom {
  id: number;
  x: number;
  y: number;
  health: number;
  poisoned: boolean;
}

interface Bullet {
  id: number;
  x: number;
  y: number;
}

interface Spider {
  id: number;
  x: number;
  y: number;
  direction: number;
  timer: number;
}

interface Flea {
  id: number;
  x: number;
  y: number;
}

type GameState = 'menu' | 'playing' | 'paused' | 'gameOver';

export function App() {
  // Game state
  const [gameState, setGameState] = useState<GameState>('menu');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('centipede-highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [isInvulnerable, setIsInvulnerable] = useState(false);

  // Game objects
  const [playerPos, setPlayerPos] = useState<Position>({ x: GRID_WIDTH / 2, y: GRID_HEIGHT - 2 });
  const [centipede, setCentipede] = useState<CentipedeSegment[]>([]);
  const [mushrooms, setMushrooms] = useState<Mushroom[]>([]);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [spiders, setSpiders] = useState<Spider[]>([]);
  const [fleas, setFleas] = useState<Flea[]>([]);
  const [keys, setKeys] = useState<Set<string>>(new Set());
  const [canShoot, setCanShoot] = useState(true);

  // Refs for game loop
  const gameLoopRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const bulletIdRef = useRef(0);
  const spiderIdRef = useRef(0);
  const fleaIdRef = useRef(0);
  const segmentIdRef = useRef(0);
  const spawnTimerRef = useRef<{ spider: number; flea: number }>({ spider: 0, flea: 0 });

  // Save high score to localStorage
  useEffect(() => {
    localStorage.setItem('centipede-highscore', highScore.toString());
  }, [highScore]);

  // Initialize mushrooms
  const initializeMushrooms = useCallback(() => {
    const newMushrooms: Mushroom[] = [];
    const numMushrooms = 40 + Math.floor(Math.random() * 15);
    let id = 0;

    for (let i = 0; i < numMushrooms; i++) {
      const x = Math.floor(Math.random() * GRID_WIDTH);
      const y = Math.floor(Math.random() * (GRID_HEIGHT - 8)) + 2;
      
      // Avoid overlapping with player start position
      if (Math.abs(x - GRID_WIDTH / 2) > 2 || y < GRID_HEIGHT - 8) {
        newMushrooms.push({ id: id++, x, y, health: 4, poisoned: false });
      }
    }

    setMushrooms(newMushrooms);
  }, []);

  // Initialize centipede
  const initializeCentipede = useCallback((waveNum: number) => {
    const segments: CentipedeSegment[] = [];
    const length = Math.min(12 + Math.floor(waveNum / 2), 24);
    const startY = 1 + Math.floor(waveNum / 3) * 2;
    
    for (let i = 0; i < length; i++) {
      segments.push({
        id: segmentIdRef.current++,
        x: Math.floor(GRID_WIDTH / 2) + i - Math.floor(length / 2),
        y: startY,
        isHead: i === 0,
        direction: 1,
        alive: true
      });
    }
    
    setCentipede(segments);
  }, []);

  // Start game
  const startGame = useCallback(() => {
    setGameState('playing');
    setScore(0);
    setLives(3);
    setWave(1);
    setPlayerPos({ x: Math.floor(GRID_WIDTH / 2), y: GRID_HEIGHT - 2 });
    setBullets([]);
    setSpiders([]);
    setFleas([]);
    setIsInvulnerable(false);
    segmentIdRef.current = 0;
    bulletIdRef.current = 0;
    spiderIdRef.current = 0;
    fleaIdRef.current = 0;
    spawnTimerRef.current = { spider: 0, flea: 0 };
    initializeMushrooms();
    initializeCentipede(1);
  }, [initializeMushrooms, initializeCentipede]);

  // Next wave
  const nextWave = useCallback((currentWave: number) => {
    const newWave = currentWave + 1;
    setWave(newWave);
    setScore(prev => prev + 1000);
    setPlayerPos({ x: Math.floor(GRID_WIDTH / 2), y: GRID_HEIGHT - 2 });
    setIsInvulnerable(true);
    setTimeout(() => setIsInvulnerable(false), 2000);
    initializeCentipede(newWave);
    
    // Reset spawn timers
    spawnTimerRef.current = { spider: 0, flea: 0 };
    
    // Remove some mushrooms as the game progresses
    setMushrooms(prev => prev.filter(() => Math.random() > 0.1));
  }, [initializeCentipede]);

  // Handle key down
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
      }
      
      setKeys(prev => new Set(prev).add(e.key.toLowerCase()));
      
      if (e.key === 'Escape') {
        if (gameState === 'playing') setGameState('paused');
        else if (gameState === 'paused') setGameState('playing');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setKeys(prev => {
        const newKeys = new Set(prev);
        newKeys.delete(e.key.toLowerCase());
        return newKeys;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState]);

  // Shoot bullet
  const shoot = useCallback(() => {
    if (!canShoot || gameState !== 'playing') return;
    
    setBullets(prev => [...prev, {
      id: bulletIdRef.current++,
      x: playerPos.x,
      y: playerPos.y - 1
    }]);
    
    setCanShoot(false);
    setTimeout(() => setCanShoot(true), 150);
  }, [canShoot, playerPos, gameState]);

  // Check collision
  const checkCollision = useCallback((x1: number, y1: number, x2: number, y2: number): boolean => {
    return x1 === x2 && y1 === y2;
  }, []);

  // Check mushroom collision
  const hasMushroomAt = useCallback((x: number, y: number): boolean => {
    return mushrooms.some(m => m.x === x && m.y === y && m.health > 0);
  }, [mushrooms]);

  // Handle player death
  const handlePlayerDeath = useCallback(() => {
    if (isInvulnerable) return;
    
    setLives(prev => {
      const newLives = prev - 1;
      if (newLives <= 0) {
        setGameState('gameOver');
        if (score > highScore) {
          setHighScore(score);
        }
      }
      return newLives;
    });
    
    setPlayerPos({ x: Math.floor(GRID_WIDTH / 2), y: GRID_HEIGHT - 2 });
    setIsInvulnerable(true);
    setTimeout(() => setIsInvulnerable(false), 2000);
  }, [isInvulnerable, score, highScore]);

  // Game loop
  useEffect(() => {
    if (gameState !== 'playing') {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
        gameLoopRef.current = null;
      }
      return;
    }

    const gameLoop = (currentTime: number) => {
      const deltaTime = currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;

      // Update player position
      setPlayerPos(prev => {
        let newX = prev.x;
        let newY = prev.y;
        const speed = 0.25;

        if (keys.has('arrowleft') || keys.has('a')) newX = Math.max(0, prev.x - speed);
        if (keys.has('arrowright') || keys.has('d')) newX = Math.min(GRID_WIDTH - 1, prev.x + speed);
        if (keys.has('arrowup') || keys.has('w')) newY = Math.max(PLAYER_Y_MIN, prev.y - speed);
        if (keys.has('arrowdown') || keys.has('s')) newY = Math.min(GRID_HEIGHT - 1, prev.y + speed);

        // Check mushroom collision for player
        const gridX = Math.floor(newX);
        const gridY = Math.floor(newY);
        if (hasMushroomAt(gridX, gridY)) {
          return prev;
        }

        return { x: newX, y: newY };
      });

      // Shoot
      if (keys.has(' ')) {
        shoot();
      }

      // Update bullets
      setBullets(prev => {
        const remaining: Bullet[] = [];
        const bulletsToRemove = new Set<number>();
        
        prev.forEach(bullet => {
          const newY = bullet.y - 0.8;
          
          if (newY < 0) {
            return;
          }

          // Check mushroom collision
          const hitMushroom = mushrooms.find(m => 
            checkCollision(Math.floor(bullet.x), Math.floor(newY), m.x, m.y)
          );
          
          if (hitMushroom) {
            setMushrooms(prevMushrooms => 
              prevMushrooms.map(m => {
                if (m.id === hitMushroom.id) {
                  const newHealth = m.health - 1;
                  if (newHealth <= 0) {
                    setScore(s => s + 1);
                    return { ...m, health: 0 };
                  }
                  return { ...m, health: newHealth };
                }
                return m;
              }).filter(m => m.health > 0)
            );
            return;
          }

          // Check centipede collision
          const hitCentipede = centipede.find(seg => 
            seg.alive && checkCollision(Math.floor(bullet.x), Math.floor(newY), seg.x, seg.y)
          );
          
          if (hitCentipede) {
            bulletsToRemove.add(bullet.id);
            
            // Add mushroom at hit position
            setMushrooms(prevMushrooms => [...prevMushrooms, {
              id: Date.now() + Math.random(),
              x: hitCentipede.x,
              y: hitCentipede.y,
              health: 4,
              poisoned: false
            }]);

            // Split centipede
            setCentipede(prevCentipede => {
              const newSegments: CentipedeSegment[] = [];
              let makeNextHead = false;
              
              prevCentipede.forEach(seg => {
                if (seg.id === hitCentipede.id) {
                  setScore(s => s + (seg.isHead ? 100 : 10));
                  makeNextHead = true;
                } else if (seg.alive) {
                  if (makeNextHead) {
                    newSegments.push({ ...seg, isHead: true });
                    makeNextHead = false;
                  } else {
                    newSegments.push(seg);
                  }
                }
              });
              
              return newSegments;
            });
            return;
          }

          // Check spider collision
          const hitSpider = spiders.find(spider =>
            checkCollision(Math.floor(bullet.x), Math.floor(newY), Math.floor(spider.x), Math.floor(spider.y))
          );

          if (hitSpider) {
            setSpiders(prevSpiders => prevSpiders.filter(s => s.id !== hitSpider.id));
            setScore(s => s + 300);
            return;
          }

          // Check flea collision
          const hitFlea = fleas.find(flea =>
            checkCollision(Math.floor(bullet.x), Math.floor(newY), Math.floor(flea.x), Math.floor(flea.y))
          );

          if (hitFlea) {
            setFleas(prevFleas => prevFleas.filter(f => f.id !== hitFlea.id));
            setScore(s => s + 200);
            return;
          }

          remaining.push({ ...bullet, y: newY });
        });

        return remaining;
      });

      // Update centipede
      setCentipede(prev => {
        const aliveSegments = prev.filter(seg => seg.alive);
        
        if (aliveSegments.length === 0) {
          return prev;
        }

        return aliveSegments.map((seg, index) => {
          let newX = seg.x;
          let newY = seg.y;
          let newDirection = seg.direction;
          const speed = 0.08 + (wave * 0.01);

          // Only head makes decisions, body follows
          if (seg.isHead) {
            newX = seg.x + seg.direction * speed;
            
            // Check boundaries and mushrooms
            if (newX <= 0 || newX >= GRID_WIDTH - 1 || hasMushroomAt(Math.floor(newX), seg.y)) {
              newDirection = (seg.direction * -1) as 1 | -1;
              newX = seg.x;
              newY = Math.min(GRID_HEIGHT - 1, seg.y + 1);
              
              // Check if hit poisoned mushroom
              const poisonMushroom = mushrooms.find(m => 
                m.x === Math.floor(newX) && m.y === Math.floor(newY) && m.poisoned
              );
              
              if (poisonMushroom) {
                // Centipede goes crazy and dives down
                newY = Math.min(GRID_HEIGHT - 1, newY + 2);
              }
            }
          } else {
            // Body follows the segment in front
            const frontSegment = aliveSegments[index - 1];
            if (frontSegment) {
              const dx = frontSegment.x - seg.x;
              const dy = frontSegment.y - seg.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              
              if (dist > 1) {
                newX = seg.x + (dx / dist) * speed;
                newY = seg.y + (dy / dist) * speed;
              }
            }
          }

          return { ...seg, x: newX, y: newY, direction: newDirection };
        });
      });

      // Update spiders
      setSpiders(prev => {
        return prev.map(spider => {
          let newX = spider.x + spider.direction * 0.15;
          let newY = spider.y;
          let newDirection = spider.direction;
          
          // Random movement
          const newTimer = spider.timer + deltaTime;
          if (newTimer > 500 + Math.random() * 1000) {
            newY = spider.y + (Math.random() > 0.5 ? 0.5 : -0.5);
            newY = Math.max(PLAYER_Y_MIN, Math.min(GRID_HEIGHT - 1, newY));
            
            if (Math.random() > 0.7) {
              newDirection = newDirection * -1;
            }
          }

          // Boundary check
          if (newX <= 0 || newX >= GRID_WIDTH - 1) {
            newDirection = newDirection * -1;
            newX = Math.max(0, Math.min(GRID_WIDTH - 1, newX));
          }

          // Randomly remove spider
          if (Math.random() < 0.001) {
            return null;
          }

          return { 
            ...spider, 
            x: newX, 
            y: newY, 
            direction: newDirection, 
            timer: newTimer % 2000 
          } as Spider;
        }).filter(Boolean) as Spider[];
      });

      // Update fleas
      setFleas(prev => {
        return prev.map(flea => {
          let newY = flea.y + 0.2;
          
          // Drop mushrooms
          if (Math.random() < 0.02 && !hasMushroomAt(flea.x, Math.floor(newY))) {
            setMushrooms(prevMushrooms => [...prevMushrooms, {
              id: Date.now() + Math.random(),
              x: flea.x,
              y: Math.floor(newY),
              health: 4,
              poisoned: true
            }]);
          }

          if (newY > GRID_HEIGHT) {
            return null;
          }

          return { ...flea, y: newY };
        }).filter(Boolean) as Flea[];
      });

      // Check centipede-player collision
      centipede.forEach(seg => {
        if (seg.alive && checkCollision(
          Math.floor(playerPos.x),
          Math.floor(playerPos.y),
          Math.floor(seg.x),
          Math.floor(seg.y)
        )) {
          handlePlayerDeath();
        }
      });

      // Check spider-player collision
      spiders.forEach(spider => {
        if (checkCollision(
          Math.floor(playerPos.x),
          Math.floor(playerPos.y),
          Math.floor(spider.x),
          Math.floor(spider.y)
        )) {
          handlePlayerDeath();
        }
      });

      // Check flea-player collision
      fleas.forEach(flea => {
        if (checkCollision(
          Math.floor(playerPos.x),
          Math.floor(playerPos.y),
          Math.floor(flea.x),
          Math.floor(flea.y)
        )) {
          handlePlayerDeath();
        }
      });

      // Spawn spiders
      spawnTimerRef.current.spider += deltaTime;
      if (spawnTimerRef.current.spider > 10000 - (wave * 500) && spiders.length < 2) {
        const fromLeft = Math.random() > 0.5;
        setSpiders(prev => [...prev, {
          id: spiderIdRef.current++,
          x: fromLeft ? 0 : GRID_WIDTH - 1,
          y: PLAYER_Y_MIN + Math.floor(Math.random() * 4),
          direction: fromLeft ? 1 : -1,
          timer: 0
        }]);
        spawnTimerRef.current.spider = 0;
      }

      // Spawn fleas occasionally
      spawnTimerRef.current.flea += deltaTime;
      if (spawnTimerRef.current.flea > 15000 && fleas.length < 1 && wave > 2) {
        setFleas(prev => [...prev, {
          id: fleaIdRef.current++,
          x: Math.floor(Math.random() * GRID_WIDTH),
          y: 0
        }]);
        spawnTimerRef.current.flea = 0;
      }

      // Check if centipede is defeated
      const aliveCentipede = centipede.filter(seg => seg.alive);
      if (aliveCentipede.length === 0 && gameState === 'playing') {
        nextWave(wave);
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
        gameLoopRef.current = null;
      }
    };
  }, [gameState, keys, shoot, checkCollision, hasMushroomAt, mushrooms, 
      centipede, spiders, fleas, playerPos, handlePlayerDeath, nextWave, wave]);

  // Get mushroom color based on health
  const getMushroomColor = (mushroom: Mushroom) => {
    const colors = [
      'bg-red-900',
      'bg-red-700',
      'bg-red-500',
      'bg-red-400'
    ];
    return mushroom.poisoned ? 'bg-purple-500' : colors[mushroom.health - 1];
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-950 flex flex-col items-center justify-center p-4">
      <h1 className="text-4xl md:text-5xl font-bold text-green-400 mb-4 drop-shadow-lg">🐛 Centipede Game</h1>
      
      <div className="flex flex-wrap gap-6 mb-4 text-white justify-center">
        <div className="text-lg">Score: <span className="text-green-400 font-bold">{score}</span></div>
        <div className="text-lg">High Score: <span className="text-yellow-400 font-bold">{highScore}</span></div>
        <div className="text-lg">Lives: <span className="text-red-400 font-bold">{'❤️'.repeat(lives)}</span></div>
        <div className="text-lg">Wave: <span className="text-blue-400 font-bold">{wave}</span></div>
      </div>

      <div 
        className="relative bg-gray-800 border-4 border-green-500 rounded-lg overflow-hidden shadow-2xl"
        style={{ 
          width: GRID_WIDTH * CELL_SIZE, 
          height: GRID_HEIGHT * CELL_SIZE 
        }}
      >
        {/* Mushrooms */}
        {mushrooms.map(mushroom => (
          <div
            key={`mushroom-${mushroom.id}`}
            className={`absolute rounded-sm ${getMushroomColor(mushroom)} transition-colors`}
            style={{
              left: mushroom.x * CELL_SIZE + 2,
              top: mushroom.y * CELL_SIZE + 2,
              width: CELL_SIZE - 4,
              height: CELL_SIZE - 4,
            }}
          >
            <div className="w-full h-full flex items-center justify-center text-xs opacity-80">
              {mushroom.poisoned ? '☠️' : '🍄'}
            </div>
          </div>
        ))}

        {/* Centipede segments */}
        {centipede.filter(seg => seg.alive).map(segment => (
          <div
            key={`segment-${segment.id}`}
            className={`absolute rounded-full ${segment.isHead ? 'bg-yellow-400' : 'bg-green-500'} border-2 ${segment.isHead ? 'border-yellow-600' : 'border-green-700'} transition-all duration-75`}
            style={{
              left: segment.x * CELL_SIZE + 1,
              top: segment.y * CELL_SIZE + 1,
              width: CELL_SIZE - 2,
              height: CELL_SIZE - 2,
              zIndex: 5,
            }}
          >
            {segment.isHead && (
              <div className="w-full h-full flex items-center justify-center text-xs">
                👀
              </div>
            )}
          </div>
        ))}

        {/* Player */}
        <div
          className={`absolute bg-blue-500 rounded-full border-2 border-blue-300 transition-all duration-75 ${isInvulnerable ? 'animate-pulse bg-blue-400' : ''}`}
          style={{
            left: playerPos.x * CELL_SIZE + 1,
            top: playerPos.y * CELL_SIZE + 1,
            width: CELL_SIZE - 2,
            height: CELL_SIZE - 2,
            zIndex: 10,
          }}
        >
          <div className="w-full h-full flex items-center justify-center text-xs">
            🚀
          </div>
        </div>

        {/* Bullets */}
        {bullets.map(bullet => (
          <div
            key={`bullet-${bullet.id}`}
            className="absolute bg-yellow-300 rounded-full shadow-lg shadow-yellow-400/50"
            style={{
              left: bullet.x * CELL_SIZE + 5,
              top: bullet.y * CELL_SIZE + 2,
              width: CELL_SIZE - 10,
              height: CELL_SIZE - 4,
              zIndex: 8,
            }}
          />
        ))}

        {/* Spiders */}
        {spiders.map(spider => (
          <div
            key={`spider-${spider.id}`}
            className="absolute bg-red-600 rounded-full border-2 border-red-400 animate-bounce"
            style={{
              left: spider.x * CELL_SIZE + 1,
              top: spider.y * CELL_SIZE + 1,
              width: CELL_SIZE - 2,
              height: CELL_SIZE - 2,
              zIndex: 6,
            }}
          >
            <div className="w-full h-full flex items-center justify-center text-xs">
              🕷️
            </div>
          </div>
        ))}

        {/* Fleas */}
        {fleas.map(flea => (
          <div
            key={`flea-${flea.id}`}
            className="absolute bg-orange-500 rounded-full border-2 border-orange-300"
            style={{
              left: flea.x * CELL_SIZE + 2,
              top: flea.y * CELL_SIZE + 2,
              width: CELL_SIZE - 4,
              height: CELL_SIZE - 4,
              zIndex: 7,
            }}
          >
            <div className="w-full h-full flex items-center justify-center text-xs">
              🐜
            </div>
          </div>
        ))}

        {/* Menu overlay */}
        {gameState === 'menu' && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-50">
            <h2 className="text-3xl md:text-4xl font-bold text-green-400 mb-8 drop-shadow-md">🐛 Centipede Adventure</h2>
            <button
              onClick={startGame}
              className="px-8 py-4 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 text-white font-bold rounded-xl text-2xl shadow-lg transition-all hover:shadow-xl hover:scale-105"
            >
              Start Game
            </button>
            <div className="mt-8 text-gray-300 text-sm md:text-base max-w-md text-center space-y-2">
              <p className="font-semibold text-green-400 text-lg">Game Controls</p>
              <p>Use <span className="text-white font-medium">Arrow Keys</span> or <span className="text-white font-medium">WASD</span> to move your ship</p>
              <p>Press <span className="text-white font-medium">Space</span> to shoot at enemies</p>
              <p>Press <span className="text-white font-medium">Escape</span> to pause the game</p>
              <div className="border-t border-gray-600 my-4"></div>
              <p className="font-semibold text-yellow-400 text-lg">Game Tips</p>
              <p>🍄 Destroy mushrooms to clear paths and earn points</p>
              <p>🐛 Split centipedes by shooting their segments</p>
              <p>🕷️ Watch out for spiders and fleas in later waves</p>
              <p>☠️ Avoid purple poisoned mushrooms!</p>
              <p>⚡ Progress through waves to increase difficulty and score</p>
            </div>
          </div>
        )}

        {/* Paused overlay */}
        {gameState === 'paused' && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-50 backdrop-blur-sm">
            <h2 className="text-3xl md:text-4xl font-bold text-yellow-400 mb-8 animate-pulse">⏸️ Game Paused</h2>
            <button
              onClick={() => setGameState('playing')}
              className="px-8 py-4 bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-white font-bold rounded-xl text-2xl shadow-lg transition-all hover:shadow-xl hover:scale-105"
            >
              Resume Game
            </button>
            <button
              onClick={() => setGameState('menu')}
              className="mt-4 px-6 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-lg transition-all"
            >
              Return to Main Menu
            </button>
          </div>
        )}

        {/* Game over overlay */}
        {gameState === 'gameOver' && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center z-50 backdrop-blur-sm">
            <h2 className="text-4xl md:text-5xl font-bold text-red-500 mb-4 drop-shadow-lg">💀 Game Over</h2>
            <p className="text-2xl md:text-3xl text-white mb-2">Final Score: <span className="text-green-400 font-bold">{score}</span></p>
            {score >= highScore && score > 0 && (
              <p className="text-xl md:text-2xl text-yellow-400 mb-6 animate-bounce">🏆 New High Score! 🏆</p>
            )}
            <p className="text-lg text-gray-300 mb-8">You reached Wave <span className="text-blue-400 font-bold">{wave}</span></p>
            <div className="flex flex-col md:flex-row gap-4">
              <button
                onClick={startGame}
                className="px-8 py-4 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 text-white font-bold rounded-xl text-2xl shadow-lg transition-all hover:shadow-xl hover:scale-105"
              >
                Play Again
              </button>
              <button
                onClick={() => setGameState('menu')}
                className="px-6 py-3 bg-gray-600 hover:bg-gray-500 text-white font-bold rounded-xl text-lg shadow-lg transition-all hover:shadow-xl"
              >
                Main Menu
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 text-gray-400 text-sm md:text-base max-w-2xl text-center">
        <p className="mb-2">🎮 Classic arcade gameplay with modern enhancements</p>
        <p className="flex flex-wrap justify-center gap-3">
          <span className="inline-flex items-center gap-1"><span className="text-red-400">🍄</span> Mushrooms</span>
          <span className="inline-flex items-center gap-1"><span className="text-green-400">🐛</span> Centipede</span>
          <span className="inline-flex items-center gap-1"><span className="text-blue-400">🚀</span> Your Ship</span>
          <span className="inline-flex items-center gap-1"><span className="text-yellow-400">⚡</span> Bullets</span>
          <span className="inline-flex items-center gap-1"><span className="text-red-400">🕷️</span> Spiders</span>
          <span className="inline-flex items-center gap-1"><span className="text-orange-400">🐜</span> Fleas</span>
        </p>
      </div>
    </div>
  );
}
