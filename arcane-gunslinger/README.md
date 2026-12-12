# Nexus · Galería de tiro WebXR

Práctica de Informática Gráfica. Enfréntate al guardián de una ruina con un revólver y un grimorio. Una grieta separa al jugador del jefe.

![El guardián al otro lado de la grieta, con el grimorio y el revólver en primer plano](capturas/galeria.png)

## Ejecutar

El juego está escrito en JavaScript vanilla. El navegador carga el HTML, el CSS y los scripts directamente. Three.js está incluida en `vendor/three.js` para renderizar la escena 3D.

- **Escritorio.** Abre `arcane-gunslinger/index.html` con doble clic. Funciona sin conexión, sin servidor, sin instalar paquetes y sin compilar.
- **CodeSandbox.** Pulsa «Jugar» en la vista previa. Para crear una copia, usa un Browser Sandbox con la plantilla estática y coloca los archivos de `arcane-gunslinger/` con `index.html` en la raíz del sandbox. Este entorno funciona sin créditos de VM. [Abrir NEXUS en CodeSandbox](https://codesandbox.io/p/sandbox/zen-chaplygin-tpy7y9).
- **VR:** abre la vista previa **HTTPS en una pestaña independiente** del navegador compatible y pulsa «Entrar en VR». Puedes usar un visor o la extensión [Immersive Web Emulator](https://github.com/meta-quest/immersive-web-emulator/). Activa la emulación en la pestaña, recarga si abriste la página antes de activarla y vuelve a pulsar «Entrar en VR».

## Controles

| Acción | Escritorio | VR |
|---|---|---|
| Apuntar | Arrastra el ratón o usa las flechas | Orienta el mando correspondiente |
| Disparar | Clic o F. Mantén F para repetir | Gatillo derecho. Mantenlo para repetir |
| Recargar | R | Botón lateral de agarre derecho |
| Abrir página | 1–3, botones del grimorio o E para avanzar | Botón lateral de agarre izquierdo |
| Preparar hechizo de la página abierta | Primera pulsación de Espacio o botón «Preparar» | Primera pulsación del gatillo izquierdo |
| Lanzar hechizo preparado | Segunda pulsación de Espacio o botón «Lanzar» | Segunda pulsación del mismo gatillo izquierdo |
| Ajustar la distancia de Nexus | Rueda del ratón sobre la arena | Joystick derecho hacia delante o atrás |
| Moverse y esquivar | WASD. Pulsa C para agacharte | Joystick izquierdo, incluidas las diagonales |
| Controles | Botón «Controles» | Pulsa el joystick derecho |
| Reiniciar | Botón «Reiniciar» | Agarre derecho al terminar |
| Pausar | P | Salir de la sesión |

El avance y el desplazamiento lateral siguen los ejes de la arena. En VR puedes mirar alrededor sin que cambie el rumbo del joystick. La zona de movimiento acaba antes de la grieta.

Las teclas 1, 2 y 3 abren las páginas de Chronos, Frost y Nexus, respectivamente. Al pulsar Espacio por primera vez, el grimorio se cierra y la cubierta indica el poder preparado. La elección queda bloqueada hasta lanzar el hechizo con la segunda pulsación. Puedes consultar una página aunque su hechizo todavía esté recargándose. Para prepararlo, espera a que vuelva a estar disponible.

Para colocar Nexus, prepáralo y orienta el mando izquierdo hasta situar la esfera transparente donde quieras. La distancia inicial es de 1,5 m y se puede ajustar entre 0,85 y 5 m. Pulsa el gatillo izquierdo para fijar el orbe en el lugar indicado. En escritorio, orienta la cámara con el ratón o las flechas y confirma con Espacio.

## Hechizos

| Poder | Efecto | Duración | Reutilización |
|---|---|---:|---:|
| Chronos | Reduce al 35 % la velocidad del jefe y sus proyectiles. El efecto se ve en amarillo. | 6 s | 12 s |
| Frost | Inmoviliza al jefe y sus cristales. El jefe sigue disparando y sus proyectiles continúan. La envoltura azul indica el efecto. | 3 s | 10 s |
| Nexus | Crea un orbe fijo de radio 0,32 m. Cuando una bala toca la esfera, aunque solo roce el borde, se divide en tres. | 8 s | 14 s |

Cada hechizo tiene su propio tiempo de reutilización. Las balas que ya se multiplicaron y las del jefe no reaccionan al orbe.

## Combate

El revólver tiene seis balas. La recarga manual tarda 0,85 segundos y anima la apertura, el giro y el cierre del tambor. Se puede iniciar antes de vaciarlo. Si intentas disparar sin munición, suena un clic metálico. El HUD de la esquina inferior izquierda muestra la vida en una barra y las balas restantes. Al recibir daño suena un golpe y el HUD se ilumina en rojo.

El núcleo tiene 240 puntos de vida. Una bala hace 6 puntos al núcleo o 15 a un cristal. Cada impacto enemigo resta 12 puntos al jugador. El jefe se desplaza en horizontal, en vertical y en profundidad. La barra sobre el jefe indica su vida y el panel de la arena avisa de los ataques.

| Fase | Ataques |
|---|---|
| 1 | Pulso individual y abanico de cinco balas |
| 2 | Ráfaga cerrada de tres, abanico y barrido alto |
| 3 | Añade un sello bajo el jugador y alterna con los otros ataques |

El aviso del panel y el sonido indican cuándo prepara un ataque. Sal de la trayectoria del barrido con el joystick o agáchate con C en escritorio. El sello levanta un pilar de luz que marca su zona de daño y golpea al cabo de 1,1 segundos. Muévete fuera del círculo para esquivarlo. Desde la fase 2 el jefe levanta una barrera de tres paneles. Cada panel aguanta dos impactos y se vuelve naranja tras el primero. Rompe uno para disparar por el hueco. Si rompes los tres, la barrera se vuelve a formar al cabo de 11 segundos.

Los sonidos se sintetizan con Web Audio. El revólver combina un golpe de ruido filtrado con una caída grave. Cada hechizo tiene su propio sonido y el jefe avisa con un sonido especial en cada cambio de fase. El audio se activa al pulsar «Jugar» o «Entrar en VR» y se puede silenciar con el botón «Sonido».

## Código y técnicas

| Archivo | Qué contiene |
|---|---|
| `main.js` | Configuración, estado de la partida, funciones de dibujo en lienzo y bucle de renderizado |
| `Arena.js` | Orillas, grieta, ruinas, panel 3D y destellos reutilizables |
| `Player.js` | Pistola, cámara, controles y espacios XR de agarre y apuntado |
| `Boss.js` | Modelo, puntos débiles, movimiento sinusoidal, barreras y ataques |
| `Sound.js` | Efectos sintetizados en el navegador |
| `Projectile.js` | Balas visibles, cadencia, intersecciones y multiplicación |
| `SpellBook.js` | Grimorio, texturas de las páginas, cooldowns y orbe |

Los modelos y la cámara usan jerarquías con `Group`. El grimorio gira un plano alrededor del lomo y comparte las funciones de `CanvasTexture` con el HUD. Las entradas de los mandos se gestionan por `handedness` con `selectstart`, `selectend` y `squeezestart`. Tanto el teclado como los mandos llaman a las mismas acciones de combate.

Las balas se mueven con el tiempo entre fotogramas. Un `Raycaster` convierte su recorrido de cada fotograma en un segmento. El núcleo, el orbe y la cabeza se comprueban con esferas. Para un cristal, el segmento se pasa al espacio local del cubo y se comprueba contra su caja. Se resuelve el impacto más cercano dentro del tramo. El tiempo de partida controla las duraciones y los cooldowns.

La escena usa geometrías básicas y materiales compartidos. Cada orilla se extruye a partir de un contorno que también define la pared de la grieta. La tabla `bossPhases` agrupa los ataques, la cadencia y las velocidades de cada fase. Las balas se quitan al impactar o al alcanzar su distancia máxima. Los destellos se reutilizan y las texturas de texto se actualizan cuando cambia su contenido.

Se comprobó la apertura local y el combate en Chrome, incluidas las tres fases, el bloqueo de los hechizos, la recarga, las colisiones y el reinicio. Se probó una sesión XR con el runtime IWER de Meta, con ambos mandos emulados, el menú de controles y la recarga con el agarre derecho. Queda por probar el juego en un visor físico.
