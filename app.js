/* =========================================================
   Calendario de Adviento — lógica principal
   Lee calendario.json y arma las 24 puertas con su contenido.
   Las rutas de los archivos siguen el patrón real del export:
   dia-01/01-beforeafter-NOMBRE.jpeg, dia-05/01-puzzle-NOMBRE.jpeg, etc.
   ========================================================= */

let DATA = null;

function pad2(n){ return String(n).padStart(2,'0'); }

// Construye la ruta real del archivo dentro de dia-NN/
function rutaArchivo(dia, tipo, nombre){
  if(!nombre) return null;
  return `dia-${pad2(dia)}/01-${tipo}-${nombre}`;
}

/* ---------- Fechas / bloqueo ---------- */

function ahoraEnTZ(tz){
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', hour12:false
  });
  const partes = {};
  fmt.formatToParts(new Date()).forEach(p => partes[p.type] = p.value);
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

function fechaDesbloqueo(startDate, numeroDia, unlockTime){
  const d = new Date(startDate + 'T00:00:00');
  d.setDate(d.getDate() + (numeroDia - 1));
  const y = d.getFullYear(), m = pad2(d.getMonth()+1), dd = pad2(d.getDate());
  return `${y}-${m}-${dd}T${unlockTime || '00:00'}`;
}

function estaDesbloqueado(numeroDia){
  const ahora = ahoraEnTZ(DATA.timezone || 'Europe/Madrid');
  const limite = fechaDesbloqueo(DATA.startDate, numeroDia, DATA.unlockTime);
  return ahora >= limite;
}

/* ---------- Carga inicial ---------- */

async function cargar(){
  try{
    const res = await fetch('calendario.json', {cache:'no-store'});
    if(!res.ok) throw new Error('No se pudo leer calendario.json');
    DATA = await res.json();
  }catch(err){
    document.getElementById('grid').innerHTML =
      `<p style="color:#e2555a">No se pudo cargar calendario.json. Si abriste este archivo con doble clic, ábrelo en cambio desde un servidor local o publícalo en GitHub Pages: los navegadores bloquean la lectura de archivos locales por seguridad.</p>`;
    console.error(err);
    return;
  }

  document.getElementById('titulo').textContent = `Calendario de Adviento para ${ (DATA.partner||'').trim() }`;
  document.getElementById('subtitulo').textContent = DATA.sender ? `De parte de ${DATA.sender.trim()}` : '';
  document.getElementById('pie').textContent = `Un regalo, un día a la vez 🎄`;

  crearNieve();
  renderGrid();
  setInterval(renderGrid, 60*1000); // revisa bloqueos cada minuto

  document.getElementById('cerrar').addEventListener('click', cerrarModal);
  document.getElementById('overlay').addEventListener('click', e=>{
    if(e.target.id === 'overlay') cerrarModal();
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape') cerrarModal();
  });
}

function crearNieve(){
  const cont = document.querySelector('.snow');
  const total = 28;
  for(let i=0;i<total;i++){
    const f = document.createElement('span');
    f.className = 'flake';
    f.textContent = Math.random() > .5 ? '❄' : '•';
    f.style.left = Math.random()*100 + 'vw';
    f.style.fontSize = (8 + Math.random()*14) + 'px';
    f.style.setProperty('--drift', (Math.random()*60-30) + 'px');
    f.style.animationDuration = (8 + Math.random()*10) + 's';
    f.style.animationDelay = (Math.random()*10) + 's';
    cont.appendChild(f);
  }
}

/* ---------- Grid de puertas ---------- */

function usadoKey(dia){ return `calendario_usado_dia_${dia}`; }

function renderGrid(){
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  const total = DATA.numDays || 24;
  for(let dia=1; dia<=total; dia++){
    const abierto = estaDesbloqueado(dia);
    const visto = localStorage.getItem(`calendario_visto_dia_${dia}`) === '1';
    const btn = document.createElement('button');
    btn.className = 'door' + (abierto ? ' abierto' : ' locked');
    btn.innerHTML = `<span class="num">${abierto ? dia : '🔒'}</span>
      <span class="estado">${abierto ? (visto ? 'Ver de nuevo' : 'Abrir') : 'Bloqueado'}</span>
      ${visto ? '<span class="check">✓</span>' : ''}`;
    btn.disabled = !abierto;
    if(abierto){
      btn.addEventListener('click', () => abrirDia(dia));
    }
    grid.appendChild(btn);
  }
}

/* ---------- Modal de un día ---------- */

function abrirDia(dia){
  localStorage.setItem(`calendario_visto_dia_${dia}`, '1');
  const info = DATA.days[String(dia)];
  const modalTitulo = document.getElementById('modalTitulo');
  const body = document.getElementById('modalBody');
  modalTitulo.textContent = `Día ${dia}`;
  body.innerHTML = '';

  if(!info || !info.blocks || !info.blocks.length){
    body.innerHTML = `<p class="no-disponible">Este día todavía no tiene contenido.</p>`;
  }else{
    info.blocks.forEach(block => {
      const el = renderBloque(dia, block);
      body.appendChild(el);
    });
  }

  document.getElementById('overlay').hidden = false;
  document.body.style.overflow = 'hidden';
  renderGrid();
}

function cerrarModal(){
  document.getElementById('overlay').hidden = true;
  document.body.style.overflow = '';
}

/* ---------- Render por tipo de bloque ---------- */

function renderBloque(dia, block){
  const wrap = document.createElement('div');
  wrap.className = 'bloque bloque-' + block.type;
  const data = block.data || {};

  switch(block.type){
    case 'beforeafter': return renderBeforeAfter(dia, data, wrap);
    case 'photo': return renderPhoto(dia, data, wrap);
    case 'gallery': return renderGallery(dia, data, wrap);
    case 'video': return renderVideo(dia, data, wrap);
    case 'audio': return renderAudio(dia, data, wrap);
    case 'puzzle': return renderPuzzle(dia, data, wrap);
    case 'quiz': return renderQuiz(dia, data, wrap);
    case 'secret': return renderSecreto(dia, data, wrap);
    case 'letter': return renderCarta(dia, data, wrap);
    case 'reasons': return renderRazones(dia, data, wrap);
    case 'voucher': return renderVale(dia, data, wrap);
    case 'countdown': return renderCuentaAtras(dia, data, wrap);
    case 'map': return renderMapa(dia, data, wrap);
    case 'youtube': return renderYoutube(dia, data, wrap);
    case 'tiktok': return renderTiktok(dia, data, wrap);
    case 'gif': return renderGif(dia, data, wrap);
    default:
      wrap.innerHTML = `<p class="no-disponible">Contenido no reconocido (${block.type}).</p>`;
      return wrap;
  }
}

function faltaArchivo(wrap, texto){
  wrap.innerHTML = `<p class="no-disponible">${texto || '💌 Esta sorpresa se guardará para más adelante.'}</p>`;
  return wrap;
}

function renderBeforeAfter(dia, data, wrap){
  if(!data.before || !data.after) return faltaArchivo(wrap);
  const before = rutaArchivo(dia,'beforeafter',data.before);
  const after = rutaArchivo(dia,'beforeafter',data.after);
  wrap.innerHTML = `
    <div class="ba-wrap" id="ba-${dia}">
      <img src="${before}" alt="Antes">
      <div class="ba-after" style="width:50%"><img src="${after}" alt="Después"></div>
    </div>
    <input type="range" class="ba-slider" min="0" max="100" value="50">
    <div class="ba-labels"><span>Antes</span><span>Después</span></div>
    ${data.caption ? `<p class="caption">${escapeHTML(data.caption)}</p>` : ''}
  `;
  const slider = wrap.querySelector('.ba-slider');
  const afterDiv = wrap.querySelector('.ba-after');
  slider.addEventListener('input', () => {
    afterDiv.style.width = slider.value + '%';
  });
  return wrap;
}

function renderPhoto(dia, data, wrap){
  if(!data.file) return faltaArchivo(wrap);
  const src = rutaArchivo(dia,'photo',data.file);
  wrap.innerHTML = `<img src="${src}" alt="">
    ${data.caption ? `<p class="caption">${escapeHTML(data.caption)}</p>` : ''}`;
  return wrap;
}

function renderGallery(dia, data, wrap){
  if(!data.files || !data.files.length) return faltaArchivo(wrap);
  const rutas = data.files.map(f => rutaArchivo(dia,'gallery',f));
  wrap.innerHTML = `<div class="gallery-grid">
      ${rutas.map((r,i)=>`<img src="${r}" data-idx="${i}" alt="">`).join('')}
    </div>
    ${data.caption ? `<p class="caption">${escapeHTML(data.caption)}</p>` : ''}`;
  wrap.querySelectorAll('img').forEach(img => {
    img.addEventListener('click', () => abrirLightbox(rutas, Number(img.dataset.idx)));
  });
  return wrap;
}

let lightboxState = { rutas:[], idx:0 };
function abrirLightbox(rutas, idx){
  lightboxState = { rutas, idx };
  mostrarLightbox();
  document.getElementById('lightbox').hidden = false;
}
function mostrarLightbox(){
  document.getElementById('lightboxImg').src = lightboxState.rutas[lightboxState.idx];
}
function initLightboxControls(){
  document.querySelector('.lightbox-cerrar').addEventListener('click', () => {
    document.getElementById('lightbox').hidden = true;
  });
  document.querySelector('.lightbox-prev').addEventListener('click', () => {
    lightboxState.idx = (lightboxState.idx - 1 + lightboxState.rutas.length) % lightboxState.rutas.length;
    mostrarLightbox();
  });
  document.querySelector('.lightbox-next').addEventListener('click', () => {
    lightboxState.idx = (lightboxState.idx + 1) % lightboxState.rutas.length;
    mostrarLightbox();
  });
  document.getElementById('lightbox').addEventListener('click', e=>{
    if(e.target.id === 'lightbox') document.getElementById('lightbox').hidden = true;
  });
}

function renderVideo(dia, data, wrap){
  if(!data.file) return faltaArchivo(wrap);
  const src = rutaArchivo(dia,'video',data.file);
  const poster = data.poster ? rutaArchivo(dia,'video',data.poster) : '';
  wrap.innerHTML = `<video src="${src}" ${poster?`poster="${poster}"`:''} controls playsinline></video>
    ${data.caption ? `<p class="caption">${escapeHTML(data.caption)}</p>` : ''}`;
  return wrap;
}

function renderAudio(dia, data, wrap){
  if(!data.file) return faltaArchivo(wrap);
  const src = rutaArchivo(dia,'audio',data.file);
  wrap.innerHTML = `<audio src="${src}" controls style="width:100%"></audio>
    ${data.caption ? `<p class="caption">${escapeHTML(data.caption)}</p>` : ''}`;
  return wrap;
}

/* ----- Rompecabezas deslizante (3x3) ----- */

function renderPuzzle(dia, data, wrap){
  if(!data.file) return faltaArchivo(wrap);
  const src = rutaArchivo(dia,'puzzle',data.file);
  const idSuffix = `p${dia}`;
  wrap.innerHTML = `
    <div class="puzzle-box">
      <p class="puzzle-msg" id="msg-${idSuffix}" style="visibility:hidden">¡Resuelto! 🎉</p>
      <div class="puzzle-grid" id="grid-${idSuffix}"></div>
      <div class="puzzle-actions"><button id="shuffle-${idSuffix}">Mezclar de nuevo</button></div>
    </div>`;
  const img = new Image();
  img.onload = () => iniciarPuzzle(wrap, idSuffix, src);
  img.onerror = () => faltaArchivo(wrap, 'No se pudo cargar la imagen del rompecabezas.');
  img.src = src;
  return wrap;
}

function iniciarPuzzle(wrap, idSuffix, src){
  const SIZE = 3; // 3x3
  const gridEl = wrap.querySelector(`#grid-${idSuffix}`);
  const msgEl = wrap.querySelector(`#msg-${idSuffix}`);
  const shuffleBtn = wrap.querySelector(`#shuffle-${idSuffix}`);

  // estado: array de 9 posiciones, valor = número de pieza original (0..8), 8 = blanco
  let estado = [0,1,2,3,4,5,6,7,8];
  const BLANCO = SIZE*SIZE - 1;

  function vecinosValidos(posBlanco){
    const fila = Math.floor(posBlanco/SIZE), col = posBlanco%SIZE;
    const vecinos = [];
    if(fila>0) vecinos.push(posBlanco-SIZE);
    if(fila<SIZE-1) vecinos.push(posBlanco+SIZE);
    if(col>0) vecinos.push(posBlanco-1);
    if(col<SIZE-1) vecinos.push(posBlanco+1);
    return vecinos;
  }

  function mezclar(){
    estado = [0,1,2,3,4,5,6,7,8];
    let posBlanco = estado.indexOf(BLANCO);
    let ultimo = -1;
    for(let i=0;i<150;i++){
      const vecinos = vecinosValidos(posBlanco).filter(v=>v!==ultimo);
      const elegido = vecinos[Math.floor(Math.random()*vecinos.length)];
      [estado[posBlanco], estado[elegido]] = [estado[elegido], estado[posBlanco]];
      ultimo = posBlanco;
      posBlanco = elegido;
    }
    msgEl.style.visibility = 'hidden';
    pintar();
  }

  function resuelto(){
    return estado.every((v,i)=>v===i);
  }

  function pintar(){
    gridEl.innerHTML = '';
    estado.forEach((pieza, pos) => {
      const tile = document.createElement('div');
      if(pieza === BLANCO){
        tile.className = 'puzzle-tile blank';
      }else{
        tile.className = 'puzzle-tile';
        const fila = Math.floor(pieza/SIZE), col = pieza%SIZE;
        tile.style.backgroundImage = `url('${src}')`;
        tile.style.backgroundSize = `${SIZE*100}% ${SIZE*100}%`;
        tile.style.backgroundPosition = `${col*(100/(SIZE-1))}% ${fila*(100/(SIZE-1))}%`;
        tile.addEventListener('click', () => intentarMover(pos));
      }
      gridEl.appendChild(tile);
    });
    if(resuelto()){
      msgEl.style.visibility = 'visible';
    }
  }

  function intentarMover(pos){
    const posBlanco = estado.indexOf(BLANCO);
    if(vecinosValidos(posBlanco).includes(pos)){
      [estado[posBlanco], estado[pos]] = [estado[pos], estado[posBlanco]];
      pintar();
    }
  }

  shuffleBtn.addEventListener('click', mezclar);
  mezclar();
}

/* ----- Quiz ----- */

function renderQuiz(dia, data, wrap){
  if(!data.questions || !data.questions.length) return faltaArchivo(wrap, 'Pregunta no disponible.');
  wrap.innerHTML = '';
  data.questions.forEach((q, qi) => {
    const qDiv = document.createElement('div');
    qDiv.className = 'quiz-item';
    qDiv.innerHTML = `<p class="quiz-q">${escapeHTML(q.q)}</p>`;
    const feedback = document.createElement('p');
    feedback.className = 'quiz-feedback';
    q.options.forEach((opt, oi) => {
      const b = document.createElement('button');
      b.className = 'quiz-opt';
      b.textContent = opt;
      b.addEventListener('click', () => {
        qDiv.querySelectorAll('.quiz-opt').forEach(x => x.disabled = true);
        if(oi === q.correct){
          b.classList.add('correcta');
          feedback.textContent = '¡Esa es! 💛';
        }else{
          b.classList.add('incorrecta');
          qDiv.querySelectorAll('.quiz-opt')[q.correct].classList.add('correcta');
          feedback.textContent = 'Esa no era, pero igual vale la respuesta sincera 🙂';
        }
      });
      qDiv.appendChild(b);
    });
    qDiv.appendChild(feedback);
    wrap.appendChild(qDiv);
  });
  return wrap;
}

/* ----- Secreto (sobre) ----- */

function renderSecreto(dia, data, wrap){
  if(!data.text) return faltaArchivo(wrap);
  wrap.innerHTML = `
    <div class="envelope" id="env-${dia}">
      <div class="sello">💌</div>
      <div class="titulo-secreto">${escapeHTML(data.title || 'Un secreto para ti')}</div>
      <div class="tip">Toca para abrir</div>
    </div>
    <p class="secreto-texto" id="texto-${dia}">${escapeHTML(data.text)}</p>
  `;
  wrap.querySelector(`#env-${dia}`).addEventListener('click', function(){
    wrap.querySelector(`#texto-${dia}`).classList.add('visible');
    this.style.display = 'none';
  });
  return wrap;
}

/* ----- Carta ----- */

function renderCarta(dia, data, wrap){
  if(!data.text) return faltaArchivo(wrap);
  wrap.innerHTML = `<p style="font-family:Georgia,serif;white-space:pre-wrap;line-height:1.7">${escapeHTML(data.text)}</p>`;
  return wrap;
}

/* ----- Razones ----- */

function renderRazones(dia, data, wrap){
  if(!data.items || !data.items.length) return faltaArchivo(wrap);
  wrap.innerHTML = `<ul class="reasons-list">
    ${data.items.map(i => `<li>${escapeHTML(i)}</li>`).join('')}
  </ul>`;
  return wrap;
}

/* ----- Vale / voucher ----- */

function renderVale(dia, data, wrap){
  const key = `calendario_vale_usado_${dia}`;
  const usado = localStorage.getItem(key) === '1';
  wrap.innerHTML = `
    <div class="voucher ${usado ? 'usado' : ''}" id="vale-${dia}">
      <div class="emoji">${data.emoji || '🎁'}</div>
      <h3>${escapeHTML(data.title || 'Vale especial')}</h3>
      <p>${escapeHTML(data.description || '')}</p>
      <button id="btn-vale-${dia}">${usado ? 'Ya canjeado' : 'Marcar como canjeado'}</button>
    </div>`;
  const btn = wrap.querySelector(`#btn-vale-${dia}`);
  if(!usado){
    btn.addEventListener('click', () => {
      localStorage.setItem(key, '1');
      wrap.querySelector(`#vale-${dia}`).classList.add('usado');
      btn.textContent = 'Ya canjeado';
    });
  }else{
    btn.disabled = true;
  }
  return wrap;
}

/* ----- Cuenta atrás ----- */

function renderCuentaAtras(dia, data, wrap){
  if(!data.date) return faltaArchivo(wrap);
  wrap.innerHTML = `
    <p>${escapeHTML(data.label || '')}</p>
    <div class="countdown" id="cd-${dia}"></div>
  `;
  const el = wrap.querySelector(`#cd-${dia}`);
  function actualizar(){
    const diff = new Date(data.date).getTime() - Date.now();
    if(diff <= 0){ el.innerHTML = '<p>¡Llegó el día! 🎉</p>'; clearInterval(timer); return; }
    const s = Math.floor(diff/1000);
    const dias = Math.floor(s/86400);
    const horas = Math.floor((s%86400)/3600);
    const min = Math.floor((s%3600)/60);
    const seg = s%60;
    el.innerHTML = `
      <div><span>${dias}</span><small>días</small></div>
      <div><span>${horas}</span><small>horas</small></div>
      <div><span>${min}</span><small>min</small></div>
      <div><span>${seg}</span><small>seg</small></div>`;
  }
  actualizar();
  const timer = setInterval(actualizar, 1000);
  return wrap;
}

/* ----- Mapa de lugares (sin mapa en vivo, con enlace a Google Maps) ----- */

function renderMapa(dia, data, wrap){
  if(!data.places || !data.places.length) return faltaArchivo(wrap);
  wrap.innerHTML = data.places.map(p => `
    <div class="lugar">
      <h4>${escapeHTML(p.name || 'Lugar especial')}</h4>
      ${p.text ? `<p>${escapeHTML(p.text)}</p>` : ''}
      ${(p.lat && p.lng) ? `<a href="https://www.google.com/maps?q=${p.lat},${p.lng}" target="_blank" rel="noopener">Ver en Google Maps ↗</a>` : ''}
    </div>
  `).join('');
  return wrap;
}

/* ----- YouTube ----- */

function idYoutube(url){
  const m = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function renderYoutube(dia, data, wrap){
  if(!data.url) return faltaArchivo(wrap);
  const id = idYoutube(data.url);
  if(id){
    wrap.innerHTML = `<div class="embed-16-9"><iframe src="https://www.youtube.com/embed/${id}" title="YouTube" allowfullscreen loading="lazy"></iframe></div>`;
  }else{
    wrap.innerHTML = `<p><a href="${data.url}" target="_blank" rel="noopener">Ver video ↗</a></p>`;
  }
  return wrap;
}

/* ----- TikTok ----- */

function renderTiktok(dia, data, wrap){
  if(!data.url) return faltaArchivo(wrap);
  wrap.innerHTML = `<blockquote class="tiktok-embed" cite="${data.url}" data-video-id="">
      <a href="${data.url}" target="_blank" rel="noopener">Ver en TikTok ↗</a>
    </blockquote>`;
  cargarScriptTikTokUnaVez();
  return wrap;
}

function cargarScriptTikTokUnaVez(){
  if(window.__tiktokScriptCargado) {
    if(window.tiktokEmbed && window.tiktokEmbed.lib) window.tiktokEmbed.lib.render(document.querySelectorAll('.tiktok-embed'));
    return;
  }
  window.__tiktokScriptCargado = true;
  const s = document.createElement('script');
  s.src = 'https://www.tiktok.com/embed.js';
  s.async = true;
  document.body.appendChild(s);
}

/* ----- Gif (Giphy) ----- */

function renderGif(dia, data, wrap){
  if(!data.url) return faltaArchivo(wrap);
  const m = data.url.match(/-([A-Za-z0-9]{10,})$/);
  if(m){
    wrap.innerHTML = `<div class="embed-16-9"><iframe src="https://giphy.com/embed/${m[1]}" title="GIF" allowfullscreen loading="lazy"></iframe></div>`;
  }else{
    wrap.innerHTML = `<p><a href="${data.url}" target="_blank" rel="noopener">Ver GIF ↗</a></p>`;
  }
  return wrap;
}

/* ---------- utilidades ---------- */

function escapeHTML(str){
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

document.addEventListener('DOMContentLoaded', () => {
  initLightboxControls();
  cargar();
});
