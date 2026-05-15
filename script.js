// ===================== DATA =====================
const playlists = [
  { id: 1, name: 'Cosmic Dreams', emoji: '🌌', tracks: [0,1,2,3,4] },
  { id: 2, name: 'Midnight Code', emoji: '💻', tracks: [5,6,7,8] },
  { id: 3, name: 'Solar Winds',   emoji: '☀️', tracks: [9,10,11,2] },
  { id: 4, name: 'Deep Focus',    emoji: '🎯', tracks: [3,6,9,0,5] },
  { id: 5, name: 'Aurora Chill',  emoji: '❄️', tracks: [1,4,7,10] },
];

const tracks = [
  { id:0,  title:'Stellar Drift',    artist:'Nova Collective',  album:'Outer Rim',    duration:247, emoji:'🌠', genre:'ambient',      liked:false },
  { id:1,  title:'Neon Requiem',     artist:'Synthwave Oracle', album:'Chrome City',  duration:203, emoji:'🌃', genre:'synthwave',    liked:true  },
  { id:2,  title:'Aurora Cascade',   artist:'Midnight Bloom',   album:'Polar Light',  duration:318, emoji:'🌌', genre:'ambient',      liked:false },
  { id:3,  title:'Binary Sunrise',   artist:'Echo Chamber',     album:'Data Dreams',  duration:185, emoji:'💫', genre:'electronic',   liked:false },
  { id:4,  title:'Glass Mountains',  artist:'Veradis',          album:'Terrain',      duration:274, emoji:'⛰️', genre:'cinematic',    liked:true  },
  { id:5,  title:'Phantom Circuit',  artist:'Null & Void',      album:'System Error', duration:231, emoji:'⚡', genre:'techno',       liked:false },
  { id:6,  title:'Lucid Protocol',   artist:'DreamState',       album:'Layer 9',      duration:196, emoji:'🔮', genre:'electronic',   liked:false },
  { id:7,  title:'Salt & Signal',    artist:'Coastal Ruin',     album:'Shore Line',   duration:258, emoji:'🌊', genre:'indie',        liked:false },
  { id:8,  title:'Velvet Horizon',   artist:'Sable & Gold',     album:'Warmth',       duration:341, emoji:'🌅', genre:'chillout',     liked:true  },
  { id:9,  title:'Iron Garden',      artist:'Rust & Bloom',     album:'Overgrown',    duration:222, emoji:'🌿', genre:'experimental', liked:false },
  { id:10, title:'Frequency Ghost',  artist:'Axiom Drive',      album:'Carrier Wave', duration:289, emoji:'👻', genre:'ambient',      liked:false },
  { id:11, title:'Parallel Suns',    artist:'Nova Collective',  album:'Outer Rim II', duration:267, emoji:'🌞', genre:'cinematic',    liked:false },
];

// ===================== STATE =====================
const state = {
  currentTrack:   null,
  isPlaying:      false,
  progress:       0,
  duration:       0,
  volume:         0.75,
  muted:          false,
  shuffle:        false,
  repeat:         'off',   // 'off' | 'one' | 'all'
  queue:          [],
  history:        [],
  currentPlaylist: null,
  view:           'home',
  liked:          new Set(tracks.filter(t => t.liked).map(t => t.id)),
  timer:          null,
  waveData:       null,
  filteredTracks: [...tracks],
  sortMode:       'default',
};

// ===================== UTILS =====================

/** Format seconds → "m:ss" */
function fmt(s) {
  const m   = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

/** Show a brief toast notification */
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2200);
}

/** Generate random waveform bar heights */
function generateWave(count = 60) {
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push(0.2 + Math.random() * 0.8);
  }
  return data;
}

// ===================== WAVEFORM =====================

function drawWaveform() {
  const canvas = document.getElementById('waveCanvas');
  const ctx    = canvas.getContext('2d');
  const W      = canvas.offsetWidth;
  const H      = canvas.offsetHeight;

  canvas.width  = W * devicePixelRatio;
  canvas.height = H * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  ctx.clearRect(0, 0, W, H);

  if (!state.waveData) return;

  const bars     = state.waveData.length;
  const barW     = W / bars - 1;
  const progress = state.duration > 0 ? state.progress / state.duration : 0;

  state.waveData.forEach((v, i) => {
    const x      = i * (W / bars);
    const h      = v * H * 0.9;
    const y      = (H - h) / 2;
    const frac   = i / bars;
    const played = frac <= progress;

    ctx.fillStyle = played
      ? `rgba(124,106,255,${0.5 + v * 0.5})`
      : 'rgba(255,255,255,0.1)';

    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(barW, 2), h, 2);
    ctx.fill();
  });

  // Playhead line
  const px = progress * W;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(px - 1, 0, 2, H);
}

// ===================== PLAYBACK =====================

function playTrack(trackId, autoplay = true) {
  const track = tracks.find(t => t.id === trackId);
  if (!track) return;

  state.currentTrack = track;
  state.progress     = 0;
  state.duration     = track.duration;
  state.waveData     = generateWave(60);

  if (state.isPlaying || autoplay) {
    state.isPlaying = true;
    startTimer();
  }

  updateUI();
  updateQueue();

  if (state.history.at(-1) !== trackId) {
    state.history.push(trackId);
  }
}

function togglePlay() {
  if (!state.currentTrack) {
    playTrack(tracks[0].id);
    return;
  }
  state.isPlaying = !state.isPlaying;
  state.isPlaying ? startTimer() : stopTimer();
  updateUI();
}

function startTimer() {
  stopTimer();
  state.timer = setInterval(() => {
    state.progress += 0.25;
    if (state.progress >= state.duration) {
      nextTrack();
      return;
    }
    updateProgress();
    drawWaveform();
  }, 250);
}

function stopTimer() {
  clearInterval(state.timer);
  state.timer = null;
}

function nextTrack() {
  if (state.repeat === 'one') {
    state.progress = 0;
    return;
  }

  let nextId;

  if (state.shuffle) {
    const others = state.queue.filter(id => id !== state.currentTrack?.id);
    nextId = others[Math.floor(Math.random() * others.length)];
  } else {
    const idx     = state.queue.indexOf(state.currentTrack?.id);
    const nextIdx = idx + 1;

    if (nextIdx >= state.queue.length) {
      if (state.repeat === 'all') {
        nextId = state.queue[0];
      } else {
        stopTimer();
        state.isPlaying = false;
        state.progress  = 0;
        updateUI();
        return;
      }
    } else {
      nextId = state.queue[nextIdx];
    }
  }

  if (nextId !== undefined) playTrack(nextId);
}

function prevTrack() {
  // If more than 5 s in, restart current track
  if (state.progress > 5) {
    state.progress = 0;
    updateProgress();
    drawWaveform();
    return;
  }

  const idx     = state.queue.indexOf(state.currentTrack?.id);
  const prevIdx = idx - 1;
  if (prevIdx >= 0) playTrack(state.queue[prevIdx]);
}

function setProgress(pct) {
  state.progress = pct * state.duration;
  updateProgress();
  drawWaveform();
}

function setVolume(pct) {
  state.volume = Math.max(0, Math.min(1, pct));
  state.muted  = false;
  updateVolumeUI();
}

// ===================== UI UPDATES =====================

function updateUI() {
  const t = state.currentTrack;

  /* --- Player bar --- */
  document.getElementById('pbArt').textContent    = t ? t.emoji : '🎵';
  document.getElementById('pbTitle').textContent  = t ? t.title : 'Nothing playing';
  document.getElementById('pbArtist').textContent = t ? t.artist : 'Select a track';
  document.getElementById('pbArt').classList.toggle('playing', state.isPlaying);

  /* --- Play button --- */
  document.getElementById('playBtn').textContent = state.isPlaying ? '⏸' : '▶';

  /* --- Like state --- */
  const liked = t && state.liked.has(t.id);
  document.getElementById('pbLikeBtn').textContent = liked ? '♥' : '♡';
  document.getElementById('pbLikeBtn').classList.toggle('liked', liked);
  document.getElementById('npLikeBtn').textContent = liked ? '♥' : '♡';
  document.getElementById('npLikeBtn').classList.toggle('active', liked);

  /* --- Now Playing panel --- */
  document.getElementById('npArt').textContent     = t ? t.emoji : '🎵';
  document.getElementById('npArt').classList.toggle('spinning', state.isPlaying);
  document.getElementById('npTitle').textContent   = t ? t.title : 'Select a track';
  document.getElementById('npArtist').textContent  = t ? t.artist : '—';
  document.getElementById('npTotal').textContent   = fmt(state.duration);

  /* --- Track list highlight --- */
  document.querySelectorAll('.track-item').forEach(el => {
    const id      = parseInt(el.dataset.id);
    const playing = t && id === t.id;
    el.classList.toggle('playing', playing);

    const icon = el.querySelector('.track-play-icon');
    if (playing && state.isPlaying) {
      icon.innerHTML = '<div class="bars"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div>';
    } else {
      icon.textContent = playing ? '⏸' : '▶';
    }
  });

  updateProgress();
  drawWaveform();
}

function updateProgress() {
  const pct = state.duration > 0 ? (state.progress / state.duration) * 100 : 0;
  document.getElementById('progressFill').style.width    = pct + '%';
  document.getElementById('pbCurrent').textContent       = fmt(state.progress);
  document.getElementById('pbTotal').textContent         = fmt(state.duration);
  document.getElementById('npCurrent').textContent       = fmt(state.progress);
}

function updateVolumeUI() {
  const vol = state.muted ? 0 : state.volume;
  document.getElementById('volFill').style.width  = (vol * 100) + '%';
  document.getElementById('muteBtn').textContent  =
    vol === 0 ? '🔇' : vol < 0.4 ? '🔉' : '🔊';
}

function updateQueue() {
  const queueList   = document.getElementById('queueList');
  queueList.innerHTML = '';

  const currentIdx = state.queue.indexOf(state.currentTrack?.id);
  const upcoming   = state.queue.slice(currentIdx + 1, currentIdx + 5);

  if (upcoming.length === 0) {
    queueList.innerHTML = '<div style="font-size:12px;color:var(--text3);padding:4px 8px;">Queue is empty</div>';
    return;
  }

  upcoming.forEach(id => {
    const t = tracks.find(tr => tr.id === id);
    if (!t) return;

    const div = document.createElement('div');
    div.className = 'queue-item';
    div.innerHTML = `
      <div class="queue-art">${t.emoji}</div>
      <div class="queue-info">
        <div class="queue-name">${t.title}</div>
        <div class="queue-artist">${t.artist}</div>
      </div>`;
    div.onclick = () => playTrack(t.id);
    queueList.appendChild(div);
  });
}

// ===================== RENDER =====================

function renderPlaylists() {
  const list = document.getElementById('playlistList');
  list.innerHTML = '';

  playlists.forEach(pl => {
    const div = document.createElement('div');
    div.className = 'playlist-item' + (state.currentPlaylist?.id === pl.id ? ' active' : '');
    div.innerHTML = `
      <div class="playlist-thumb">${pl.emoji}</div>
      <div class="playlist-info">
        <div class="playlist-name">${pl.name}</div>
        <div class="playlist-meta">${pl.tracks.length} tracks</div>
      </div>`;
    div.onclick = () => loadPlaylist(pl);
    list.appendChild(div);
  });
}

function renderTracks(trackArr) {
  const list = document.getElementById('trackList');
  list.innerHTML = '';

  trackArr.forEach((t, i) => {
    const liked   = state.liked.has(t.id);
    const playing = state.currentTrack?.id === t.id;

    const div = document.createElement('div');
    div.className    = 'track-item' + (playing ? ' playing' : '');
    div.dataset.id   = t.id;

    const iconHtml = playing && state.isPlaying
      ? '<div class="bars"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div>'
      : playing ? '⏸' : '▶';

    div.innerHTML = `
      <div class="track-num">${i + 1}</div>
      <div class="track-play-icon">${iconHtml}</div>
      <div class="track-main">
        <div class="track-art">${t.emoji}</div>
        <div class="track-text">
          <div class="track-title">${t.title}</div>
          <div class="track-artist">${t.artist} · ${t.album}</div>
        </div>
      </div>
      <span class="track-like${liked ? ' liked' : ''}" data-id="${t.id}">${liked ? '♥' : '♡'}</span>
      <div class="track-duration">${fmt(t.duration)}</div>`;

    div.onclick = e => {
      if (e.target.classList.contains('track-like')) return;
      state.queue = trackArr.map(tr => tr.id);
      playTrack(t.id);
    };

    div.querySelector('.track-like').onclick = e => {
      e.stopPropagation();
      toggleLike(t.id);
    };

    list.appendChild(div);
  });
}

function loadPlaylist(pl) {
  state.currentPlaylist = pl;
  state.queue           = [...pl.tracks];

  const plTracks = pl.tracks.map(id => tracks.find(t => t.id === id)).filter(Boolean);

  document.getElementById('viewTitle').textContent    = pl.name;
  document.getElementById('heroArt').textContent      = pl.emoji;
  document.getElementById('heroTitle').textContent    = pl.name;
  document.getElementById('heroSub').textContent      = `${plTracks.length} tracks`;
  document.getElementById('sectionTitle').textContent = pl.name;

  state.filteredTracks = plTracks;
  renderTracks(plTracks);
  renderPlaylists();
  showToast(`Loaded: ${pl.name}`);
}

function toggleLike(id) {
  if (state.liked.has(id)) {
    state.liked.delete(id);
    showToast('Removed from Liked Songs');
  } else {
    state.liked.add(id);
    showToast('Added to Liked Songs ♥');
  }

  const t = tracks.find(tr => tr.id === id);
  if (t) t.liked = state.liked.has(id);

  // Update all instances of this like button in the track list
  document.querySelectorAll(`.track-like[data-id="${id}"]`).forEach(el => {
    el.textContent = state.liked.has(id) ? '♥' : '♡';
    el.classList.toggle('liked', state.liked.has(id));
  });

  // Sync player bar + NP panel if this is the current track
  if (state.currentTrack?.id === id) {
    const liked = state.liked.has(id);
    document.getElementById('pbLikeBtn').textContent = liked ? '♥' : '♡';
    document.getElementById('pbLikeBtn').classList.toggle('liked', liked);
    document.getElementById('npLikeBtn').textContent = liked ? '♥' : '♡';
    document.getElementById('npLikeBtn').classList.toggle('active', liked);
  }
}

function loadView(view) {
  state.view = view;

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });

  let viewTracks = [...tracks];
  let title      = 'Home';

  switch (view) {
    case 'home':
      title      = 'Good Evening ✦';
      viewTracks = [...tracks];
      document.getElementById('heroSection').style.display = '';
      break;

    case 'trending':
      title      = 'Trending Now';
      viewTracks = [...tracks].sort(() => Math.random() - 0.5);
      document.getElementById('heroSection').style.display = 'none';
      break;

    case 'liked':
      title      = 'Liked Songs';
      viewTracks = tracks.filter(t => state.liked.has(t.id));
      document.getElementById('heroSection').style.display = 'none';
      break;

    case 'recent': {
      title = 'Recently Played';
      const seen = new Set();
      viewTracks = state.history.slice().reverse()
        .map(id => tracks.find(t => t.id === id))
        .filter(t => t && !seen.has(t.id) && seen.add(t.id));
      document.getElementById('heroSection').style.display = 'none';
      break;
    }
  }

  document.getElementById('viewTitle').textContent    = title;
  document.getElementById('sectionTitle').textContent =
    title === 'Good Evening ✦' ? 'All Tracks' : title;

  state.filteredTracks  = viewTracks;
  state.currentPlaylist = null;
  state.queue           = viewTracks.map(t => t.id);

  renderTracks(viewTracks);
  renderPlaylists();
}

// ===================== SEARCH =====================

document.getElementById('searchInput').addEventListener('input', e => {
  const q = e.target.value.toLowerCase().trim();

  if (!q) {
    state.filteredTracks = [...tracks];
    renderTracks(tracks);
    return;
  }

  const filtered = tracks.filter(t =>
    t.title.toLowerCase().includes(q)  ||
    t.artist.toLowerCase().includes(q) ||
    t.album.toLowerCase().includes(q)  ||
    t.genre.toLowerCase().includes(q)
  );

  state.filteredTracks = filtered;
  renderTracks(filtered);
  document.getElementById('sectionTitle').textContent = `Results for "${e.target.value}"`;
});

// ===================== CONTROLS =====================

document.getElementById('playBtn').onclick  = togglePlay;
document.getElementById('nextBtn').onclick  = nextTrack;
document.getElementById('prevBtn').onclick  = prevTrack;

document.getElementById('shuffleBtn').onclick = () => {
  state.shuffle = !state.shuffle;
  document.getElementById('shuffleBtn').classList.toggle('active', state.shuffle);
  showToast(state.shuffle ? 'Shuffle on' : 'Shuffle off');
};

document.getElementById('repeatBtn').onclick = () => {
  const modes = ['off', 'all', 'one'];
  const idx   = modes.indexOf(state.repeat);
  state.repeat = modes[(idx + 1) % modes.length];

  const btn = document.getElementById('repeatBtn');
  btn.classList.toggle('active', state.repeat !== 'off');
  btn.textContent = state.repeat === 'one' ? '↺¹' : '↺';
  showToast(`Repeat: ${state.repeat}`);
};

document.getElementById('heroPlay').onclick = () => {
  if (state.currentPlaylist) {
    state.queue = [...state.currentPlaylist.tracks];
    playTrack(state.queue[0]);
  } else {
    state.queue = tracks.map(t => t.id);
    playTrack(tracks[0].id);
  }
};

// ---- Progress bar ----
document.getElementById('progressTrack').addEventListener('click', e => {
  const rect = e.currentTarget.getBoundingClientRect();
  setProgress((e.clientX - rect.left) / rect.width);
});

let draggingProgress = false;

document.getElementById('progressTrack').addEventListener('mousedown', e => {
  draggingProgress = true;
  const rect = e.currentTarget.getBoundingClientRect();
  setProgress((e.clientX - rect.left) / rect.width);
});

document.addEventListener('mousemove', e => {
  if (!draggingProgress) return;
  const rect = document.getElementById('progressTrack').getBoundingClientRect();
  setProgress(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
});

document.addEventListener('mouseup', () => { draggingProgress = false; });

// ---- Volume ----
document.getElementById('volTrack').addEventListener('click', e => {
  const rect = e.currentTarget.getBoundingClientRect();
  setVolume((e.clientX - rect.left) / rect.width);
});

let draggingVol = false;

document.getElementById('volTrack').addEventListener('mousedown', e => {
  draggingVol = true;
  const rect = e.currentTarget.getBoundingClientRect();
  setVolume((e.clientX - rect.left) / rect.width);
});

document.addEventListener('mousemove', e => {
  if (!draggingVol) return;
  const rect = document.getElementById('volTrack').getBoundingClientRect();
  setVolume(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
});

document.addEventListener('mouseup', () => { draggingVol = false; });

document.getElementById('muteBtn').onclick = () => {
  state.muted = !state.muted;
  updateVolumeUI();
};

// ---- Like buttons ----
document.getElementById('pbLikeBtn').onclick = () => {
  if (state.currentTrack) toggleLike(state.currentTrack.id);
};

document.getElementById('npLikeBtn').onclick = () => {
  if (state.currentTrack) toggleLike(state.currentTrack.id);
};

document.getElementById('npShare').onclick = () => {
  if (state.currentTrack) showToast(`Link copied: ${state.currentTrack.title}`);
};

document.getElementById('npAddQueue').onclick = () => {
  if (state.currentTrack) showToast('Added to queue');
};

// ---- Sort ----
let sortIdx = 0;

const sorts = [
  { label: 'Default',    fn: (a, b) => a.id - b.id },
  { label: 'Title A–Z',  fn: (a, b) => a.title.localeCompare(b.title) },
  { label: 'Artist A–Z', fn: (a, b) => a.artist.localeCompare(b.artist) },
  { label: 'Duration',   fn: (a, b) => a.duration - b.duration },
];

document.getElementById('sortBtn').onclick = () => {
  sortIdx = (sortIdx + 1) % sorts.length;
  const s = sorts[sortIdx];
  document.getElementById('sortBtn').textContent = `Sort by: ${s.label} ▾`;
  const sorted = [...state.filteredTracks].sort(s.fn);
  renderTracks(sorted);
};

// ---- Nav ----
document.querySelectorAll('.nav-item[data-view]').forEach(el => {
  el.onclick = () => loadView(el.dataset.view);
});

// ---- Waveform click ----
document.getElementById('waveCanvas').addEventListener('click', e => {
  const rect = e.currentTarget.getBoundingClientRect();
  setProgress((e.clientX - rect.left) / rect.width);
});

// ---- Keyboard shortcuts ----
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      togglePlay();
      break;
    case 'ArrowRight':
      state.progress = Math.min(state.duration, state.progress + 10);
      updateProgress();
      drawWaveform();
      break;
    case 'ArrowLeft':
      state.progress = Math.max(0, state.progress - 10);
      updateProgress();
      drawWaveform();
      break;
    case 'ArrowUp':
      setVolume(state.volume + 0.05);
      break;
    case 'ArrowDown':
      setVolume(state.volume - 0.05);
      break;
    case 'KeyM':
      state.muted = !state.muted;
      updateVolumeUI();
      break;
    case 'KeyN':
      nextTrack();
      break;
    case 'KeyP':
      prevTrack();
      break;
  }
});

// ---- Waveform on resize ----
window.addEventListener('resize', drawWaveform);

// ---- EQ button ----
document.getElementById('eqBtn').onclick = () => {
  document.getElementById('eqBtn').classList.toggle('active');
  showToast('Equalizer (coming soon)');
};

// ===================== INIT =====================
function init() {
  state.queue = tracks.map(t => t.id);
  renderPlaylists();
  renderTracks(tracks);
  updateVolumeUI();
  drawWaveform();
}

init();