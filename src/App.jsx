import { useState, useEffect, useRef, useCallback } from "react";
import { db, auth, googleProvider } from "./firebase";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

const XP_MAP = { E: 5, D: 15, C: 30, B: 60, A: 100, S: 200 };
const RANKS = [
  { rank: "S", min: 10000, color: "#ff4444", glow: "rgba(255,68,68,0.3)", title: "Monarca de las Sombras" },
  { rank: "A", min: 4000, color: "#ffaa00", glow: "rgba(255,170,0,0.3)", title: "Cazador de Élite" },
  { rank: "B", min: 1500, color: "#aa44ff", glow: "rgba(170,68,255,0.3)", title: "Cazador Avanzado" },
  { rank: "C", min: 600, color: "#4488ff", glow: "rgba(68,136,255,0.3)", title: "Cazador Plata" },
  { rank: "D", min: 200, color: "#44cc44", glow: "rgba(68,204,68,0.3)", title: "Cazador Bronce" },
  { rank: "E", min: 0, color: "#888888", glow: "rgba(136,136,136,0.2)", title: "Aprendiz" },
];
const STREAK_BONUS = [
  { days: 30, xp: 1500, type: "celebration", msg: "30 DÍAS DE CONSISTENCIA ABSOLUTA. El Sistema nunca había registrado tal determinación. Eres digno del rango más alto, Cazador." },
  { days: 14, xp: 500, type: "celebration", msg: "14 días sin rendirte. El Sistema observa y reconoce tu disciplina inquebrantable. Continúa, Cazador." },
  { days: 7, xp: 200, type: "celebration", msg: "Una semana completa sin fallar. Estás cambiando. Eres más fuerte que hace 7 días." },
  { days: 3, xp: 75, type: "celebration", msg: "3 días consecutivos completados. El Sistema detecta un patrón de crecimiento. Mantén el ritmo." },
];
const NEG_STREAK = [
  { days: 4, xp: 350, type: "warning", msg: "AVISO CRÍTICO. Llevas 4 días ignorando tus misiones. Esta es tu última advertencia, Cazador." },
  { days: 3, xp: 200, type: "warning", msg: "ALERTA. Tres días sin cumplir tus misiones clave. Tu progreso está en peligro." },
  { days: 2, xp: 100, type: "warning", msg: "El Sistema te observa. Dos días sin completar tus misiones prioritarias." },
];
const QUOTES = [
  { text: "Somos lo que hacemos repetidamente. La excelencia no es un acto, sino un hábito.", author: "Aristóteles", src: "Filósofo, 384–322 a.C." },
  { text: "El arte de vivir es más parecido a luchar que a bailar.", author: "Marco Aurelio", src: "Emperador estoico" },
  { text: "La disciplina es el puente entre metas y logros.", author: "Jim Rohn", src: "Empresario y filósofo" },
  { text: "No cuentes los días. Haz que los días cuenten.", author: "Muhammad Ali", src: "Campeón mundial" },
  { text: "Cae siete veces, levántate ocho.", author: "Proverbio japonés", src: "Sabiduría ancestral" },
  { text: "La motivación te pone en marcha. El hábito te mantiene avanzando.", author: "Jim Ryun", src: "Atleta olímpico" },
];
const ROADMAP = [
  { phase: 1, title: "Fundamentos Sónicos del Techno", status: "current", duration: "1–3 meses", progress: "En consolidación — kick y bass tocados, primer track completado", items: ["Kick en 3 capas: Sub (40–80Hz), Mid-punch (80–200Hz), Top/Click (2–8kHz).", "Saturación unificadora en el bus del kick.", "Reverb de kick como bassline: 100% wet, filtrar >150Hz, sidechain al kick.", "Kick en mono obligatorio: todo <150Hz debe ser mono.", "Bassline sidechained: ataque 1–5ms, release 100–200ms.", "Estructura Techno: intro 32–64 bars → build → drop → outro.", "Referencias: Adam Beyer, Alignment, Len Faki, Blawan."], tip: "Cloakroom test: pon un low-pass a 150Hz en kick+bass. Debe sonar sólido sin barro." },
  { phase: 2, title: "Textura, Groove y Percusión Industrial", status: "pending", duration: "2–4 meses", progress: "", items: ["Hi-hats offbeat, claps/snares, rimshots con distorsión.", "Distorsión paralela en drum bus al 10–20%.", "Groove Pool de Ableton: micro-timing para humanizar.", "Atmósferas: drones filtrados, field recordings procesados.", "Referencias: Surgeon, Paula Temple, Kobosil, I Hate Models."], tip: "Automatiza algo en cada canal. Cada elemento debe evolucionar un 1% cada 32 compases." },
  { phase: 3, title: "Mezcla en el Contexto del Club", status: "pending", duration: "2–3 meses", progress: "", items: ["Gain staging: apunta a -18 dBFS RMS.", "Compresión paralela en drum bus: ratio 8:1, ataque 20–40ms.", "Mono bajo 150Hz en drum bus y canal de bass.", "Test en múltiples sistemas: auriculares, altavoces baratos, el coche.", "Bass 3–6 dB por debajo del kick."], tip: "La dinámica es tu aliada. El silencio y los picos son la energía del track." },
  { phase: 4, title: "Identidad Sonora y Hardware Analógico", status: "pending", duration: "3–6 meses", progress: "", items: ["Roland T8 como esqueleto rítmico.", "Roland S1 para basslines y elementos melódicos.", "Field recordings procesados hasta que no se reconozcan.", "Estructuras largas: intros y outros de 2+ minutos para DJ sets.", "Referencias: Blawan, Sara Landry, Rebekah."], tip: "El T8 y el S1 son tu ventaja real. Graba siempre, incluso explorando." },
  { phase: 5, title: "Masterización y Publicación", status: "pending", duration: "1–2 meses", progress: "", items: ["LUFS objetivo: -6 a -9 LUFS para Techno de club.", "True peak máximo: -1 dBTP.", "Distribución: Bandcamp, SoundCloud Pro, Beatport Submit.", "Envío a sellos: carta + bio + 2–3 WAV."], tip: "No esperes a ser perfecto para publicar. La perfección es el mayor bloqueador creativo." },
];
const ACHIEVEMENTS_DEF = [
  { id: "first_habit", icon: "⚔", name: "Primera Misión", desc: "Completa tu primera misión", check: s => s.totalCompleted >= 1 },
  { id: "streak_3", icon: "🔥", name: "Racha de Fuego", desc: "3 días consecutivos", check: s => s.bestStreak >= 3 },
  { id: "streak_7", icon: "⚡", name: "Semana de Sombra", desc: "7 días consecutivos", check: s => s.bestStreak >= 7 },
  { id: "streak_14", icon: "💎", name: "Cazador Imparable", desc: "14 días consecutivos", check: s => s.bestStreak >= 14 },
  { id: "streak_30", icon: "👑", name: "Monarca de la Consistencia", desc: "30 días de racha", check: s => s.bestStreak >= 30 },
  { id: "rank_d", icon: "🟢", name: "Ascenso a Bronce", desc: "Alcanza el Rango D", check: s => s.xp >= 200 },
  { id: "rank_c", icon: "🔵", name: "Ascenso a Plata", desc: "Alcanza el Rango C", check: s => s.xp >= 600 },
  { id: "rank_b", icon: "🟣", name: "Ascenso a Oro", desc: "Alcanza el Rango B", check: s => s.xp >= 1500 },
  { id: "rank_a", icon: "🟡", name: "Cazador de Élite", desc: "Alcanza el Rango A", check: s => s.xp >= 4000 },
  { id: "rank_s", icon: "🔴", name: "Monarca de las Sombras", desc: "Alcanza el Rango S", check: s => s.xp >= 10000 },
  { id: "missions_10", icon: "📋", name: "Disciplinado", desc: "Completa 10 misiones", check: s => s.totalCompleted >= 10 },
  { id: "missions_50", icon: "🎯", name: "Consistente", desc: "Completa 50 misiones", check: s => s.totalCompleted >= 50 },
  { id: "missions_100", icon: "💯", name: "Centurión", desc: "Completa 100 misiones", check: s => s.totalCompleted >= 100 },
  { id: "pomodoro_10", icon: "⏱", name: "En Zona", desc: "10 sesiones Pomodoro", check: s => (s.totalSessions || 0) >= 10 },
  { id: "diary_5", icon: "📓", name: "Cronista", desc: "5 entradas en el diario", check: s => (s.diaryEntries || []).length >= 5 },
  { id: "shadow_mode", icon: "🌑", name: "Modo Sombra", desc: "5 días perfectos consecutivos", check: s => s.bestStreak >= 5 },
];
const DEFAULT_HABITS = [
  { name: "Sesión libre en Ableton", rank: "S", cat: "🎛", penalizable: true, penaltyXP: 150 },
  { name: "Estudiar teoría musical Techno", rank: "A", cat: "🎛", penalizable: true, penaltyXP: 75 },
  { name: "Analizar un track de referencia", rank: "B", cat: "🎛", penalizable: false, penaltyXP: 0 },
  { name: "Trabajar el sonido de un elemento", rank: "A", cat: "🎛", penalizable: false, penaltyXP: 0 },
  { name: "Escucha activa de sets y mixes", rank: "C", cat: "🎛", penalizable: false, penaltyXP: 0 },
  { name: "Sesión de DJ", rank: "B", cat: "🎛", penalizable: false, penaltyXP: 0 },
  { name: "Experimentación Roland T8/S1", rank: "A", cat: "🎛", penalizable: false, penaltyXP: 0 },
  { name: "Lectura 20 min", rank: "C", cat: "📚", penalizable: false, penaltyXP: 0 },
  { name: "Tutorial de Ableton o producción", rank: "B", cat: "📚", penalizable: false, penaltyXP: 0 },
  { name: "Aprender mezcla y masterización", rank: "A", cat: "📚", penalizable: false, penaltyXP: 0 },
  { name: "Meditación o respiración (5-10 min)", rank: "C", cat: "🧠", penalizable: false, penaltyXP: 0 },
  { name: "Journaling o intención matutina", rank: "C", cat: "🧠", penalizable: false, penaltyXP: 0 },
  { name: "Desconexión digital 30 min antes de dormir", rank: "B", cat: "🧠", penalizable: true, penaltyXP: 30 },
  { name: "Ejercicio", rank: "B", cat: "⚔", penalizable: true, penaltyXP: 50 },
  { name: "Hidratación consciente", rank: "D", cat: "⚔", penalizable: false, penaltyXP: 0 },
  { name: "Momento de ocio sin culpa", rank: "D", cat: "🌱", penalizable: false, penaltyXP: 0 },
  { name: "Orden del espacio antes de producir", rank: "C", cat: "🌱", penalizable: false, penaltyXP: 0 },
];
const CATS = [
  { k: "🎛", n: "Producción" }, { k: "📚", n: "Aprendizaje" },
  { k: "🧠", n: "Mental" }, { k: "⚔", n: "Físico" }, { k: "🌱", n: "Bienestar" },
];
const TABS = ["⚔ Misiones", "⏱ Sesión", "📅 Semana", "📓 Diario", "🏆 Logros", "🗺 Roadmap", "📊 Stats"];
const TAB_KEYS = ["missions", "pomodoro", "weekly", "diary", "achievements", "roadmap", "stats"];

const getRank = xp => RANKS.find(r => xp >= r.min) || RANKS[RANKS.length - 1];
const getLevel = xp => Math.floor(xp / 100) + 1;
const getLevelPct = xp => ((xp % 100) / 100) * 100;
const todayStr = () => new Date().toISOString().slice(0, 10);
const isPenaltyDay = (dateStr) => { const d = new Date(dateStr + "T12:00:00"); return d.getDay() >= 1 && d.getDay() <= 4; };
const isFreeDay = (dateStr) => { const d = new Date(dateStr + "T12:00:00"); return d.getDay() === 0 || d.getDay() === 5 || d.getDay() === 6; };
const getDayName = () => ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"][new Date().getDay()];
const getWeekKey = () => {
  const d = new Date(), day = d.getDay(), diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(new Date(d).setDate(diff)).toISOString().slice(0, 10);
};
const freshState = () => ({
  xp: 0, totalCompleted: 0, habits: [], log: [], dailyActivity: {}, weeklyXP: {},
  lastReset: null, posStreak: 0, negStreak: 0, bestStreak: 0, daysClosed: {},
  totalSessions: 0, totalPenaltyXP: 0, achievements: {},
  diaryEntries: [], weeklyMissions: [], sessionLog: [], intentions: {}, pomoDuration: 25,
  habitsDoneByDay: {}, roadmapChecked: {},
});

let audioCtx = null;
const getAudio = () => { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); return audioCtx; };
const playSound = (type) => {
  try {
    const ctx = getAudio();
    if (type === "complete") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.setValueAtTime(440, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
      g.gain.setValueAtTime(0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      o.start(); o.stop(ctx.currentTime + 0.3);
    } else if (type === "rankup") {
      [330, 440, 550, 660, 880].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0, ctx.currentTime + i * 0.1);
        g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + i * 0.1 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.35);
        o.frequency.value = f;
        o.start(ctx.currentTime + i * 0.1); o.stop(ctx.currentTime + i * 0.1 + 0.35);
      });
    } else if (type === "penalty") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth"; o.connect(g); g.connect(ctx.destination);
      o.frequency.setValueAtTime(200, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.4);
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      o.start(); o.stop(ctx.currentTime + 0.5);
    } else if (type === "pomo_done") {
      [440, 554, 659, 880].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0, ctx.currentTime + i * 0.15);
        g.gain.linearRampToValueAtTime(0.15, ctx.currentTime + i * 0.15 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.4);
        o.frequency.value = f;
        o.start(ctx.currentTime + i * 0.15); o.stop(ctx.currentTime + i * 0.15 + 0.4);
      });
    }
  } catch (e) {}
};

const loadFromFirebase = async (uid) => {
  try {
    const ref = doc(db, "users", uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return { ...freshState(), ...snap.data() };
  } catch (e) { console.error(e); }
  return freshState();
};
const saveToFirebase = async (uid, state) => {
  try {
    const ref = doc(db, "users", uid);
    await setDoc(ref, state);
  } catch (e) { console.error(e); }
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;500;600;700&family=Share+Tech+Mono&family=Orbitron:wght@400;700;900&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  :root{--bg:#03050f;--surface:#080c1a;--surface2:#0d1225;--border:#1a2a5e;--glow:#2244cc;--blue:#4488ff;--blue-dim:#2255bb;--cyan:#00d4ff;--cyan-dim:#007799;--gold:#ffd700;--gold-dim:#998800;--purple:#9966ff;--purple-dim:#553399;--red:#ff3355;--red-dim:#991122;--green:#00ff88;--green-dim:#00994d;--text:#c8d8ff;--dim:#5566aa;}
  body{background:var(--bg);color:var(--text);font-family:'Rajdhani',sans-serif;font-size:15px;line-height:1.4;overflow-x:hidden;}
  .app{min-height:100vh;background:var(--bg);position:relative;}
  .app::before{content:'';position:fixed;inset:0;background:radial-gradient(ellipse 60% 40% at 15% 20%,rgba(30,60,200,.08) 0%,transparent 70%),radial-gradient(ellipse 40% 60% at 85% 80%,rgba(100,40,200,.06) 0%,transparent 70%);pointer-events:none;z-index:0;}
  .scanlines{position:fixed;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,.04) 2px,rgba(0,0,0,.04) 4px);pointer-events:none;z-index:1;}
  .wrap{position:relative;z-index:2;max-width:1140px;margin:0 auto;padding:14px;}
  .login-screen{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);position:relative;}
  .login-box{background:var(--surface);border:1px solid var(--glow);padding:40px;text-align:center;clip-path:polygon(0 0,calc(100% - 20px) 0,100% 20px,100% 100%,0 100%);max-width:400px;width:90%;}
  .login-title{font-family:'Orbitron',monospace;font-size:14px;font-weight:900;color:var(--cyan);letter-spacing:4px;margin-bottom:8px;}
  .login-sub{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--dim);letter-spacing:3px;margin-bottom:30px;}
  .btn-google{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:12px;background:rgba(68,136,255,.12);border:1px solid var(--blue-dim);color:var(--blue);font-family:'Rajdhani',sans-serif;font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:all .2s;}
  .btn-google:hover{background:rgba(68,136,255,.22);border-color:var(--blue);color:#fff;}
  .hdr{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border);padding-bottom:10px;margin-bottom:14px;flex-wrap:wrap;gap:8px;}
  .hdr-logo{font-family:'Orbitron',monospace;font-size:10px;font-weight:700;letter-spacing:3px;color:var(--blue);}
  .hdr-logo span{color:var(--cyan);}
  .hdr-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
  .hdr-status{font-family:'Share Tech Mono',monospace;font-size:10px;color:var(--dim);letter-spacing:2px;}
  .online{color:var(--green);}
  .day-badge{font-family:'Share Tech Mono',monospace;font-size:9px;padding:2px 8px;border:1px solid var(--border);color:var(--dim);}
  .day-badge.pen{border-color:var(--red-dim);color:var(--red);}
  .day-badge.free{border-color:var(--green-dim);color:var(--green);}
  .btn-logout{padding:4px 10px;font-family:'Share Tech Mono',monospace;font-size:8px;cursor:pointer;border:1px solid var(--border);background:none;color:var(--dim);transition:all .2s;letter-spacing:1px;}
  .btn-logout:hover{border-color:var(--red-dim);color:var(--red);}
  .quote{background:var(--surface);border:1px solid var(--glow);padding:18px 24px;margin-bottom:14px;position:relative;overflow:hidden;text-align:center;clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px));}
  .quote::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--cyan),var(--blue),transparent);}
  .quote::after{content:'';position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--blue),var(--cyan),transparent);}
  .q-author{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--gold-dim);letter-spacing:3px;margin-bottom:8px;}
  .q-text{font-family:'Orbitron',monospace;font-size:12px;color:var(--cyan);letter-spacing:.5px;line-height:1.8;font-style:italic;transition:opacity .6s;}
  .q-src{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--dim);margin-top:6px;letter-spacing:2px;}
  .pc{background:var(--surface);border:1px solid var(--border);padding:14px 18px;margin-bottom:14px;position:relative;overflow:hidden;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,0 100%);}
  .pc::before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(68,136,255,.04),transparent 60%);}
  .pc-inner{position:relative;display:flex;align-items:center;gap:14px;flex-wrap:wrap;}
  .rank-hex{width:56px;height:56px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:'Orbitron',monospace;font-size:19px;font-weight:900;clip-path:polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%);background:var(--surface2);transition:all .5s;}
  .pc-info{flex:1;min-width:180px;}
  .pc-name{font-family:'Orbitron',monospace;font-size:14px;font-weight:700;color:#fff;letter-spacing:2px;margin-bottom:2px;}
  .pc-title{font-size:10px;color:var(--dim);letter-spacing:3px;text-transform:uppercase;margin-bottom:8px;}
  .xp-lbl{display:flex;justify-content:space-between;font-family:'Share Tech Mono',monospace;font-size:10px;color:var(--dim);margin-bottom:3px;}
  .xp-bar{height:5px;background:var(--surface2);border:1px solid var(--border);overflow:hidden;}
  .xp-fill{height:100%;background:linear-gradient(90deg,var(--blue-dim),var(--cyan));transition:width .8s cubic-bezier(.4,0,.2,1);}
  .pc-stats{display:flex;gap:14px;margin-top:8px;flex-wrap:wrap;}
  .stat{text-align:center;}
  .stat-v{font-family:'Orbitron',monospace;font-size:15px;font-weight:700;color:var(--gold);}
  .stat-l{font-size:8px;color:var(--dim);letter-spacing:2px;text-transform:uppercase;}
  .lv-wrap{display:flex;flex-direction:column;align-items:center;flex-shrink:0;}
  .lv-num{font-family:'Orbitron',monospace;font-size:26px;font-weight:900;color:var(--gold);line-height:1;}
  .lv-lbl{font-size:8px;letter-spacing:2px;color:var(--gold-dim);font-family:'Share Tech Mono',monospace;}
  .tabs{display:flex;gap:1px;margin-bottom:14px;border-bottom:1px solid var(--border);flex-wrap:wrap;}
  .tab{padding:8px 12px;font-family:'Orbitron',monospace;font-size:8px;font-weight:700;letter-spacing:2px;color:var(--dim);cursor:pointer;border:none;border-bottom:2px solid transparent;background:none;text-transform:uppercase;transition:all .2s;}
  .tab:hover{color:var(--blue);}
  .tab.active{color:var(--cyan);border-bottom-color:var(--cyan);}
  .sh{display:flex;align-items:center;gap:8px;font-family:'Orbitron',monospace;font-size:9px;font-weight:700;letter-spacing:3px;color:var(--blue);text-transform:uppercase;margin-bottom:8px;}
  .sh::before{content:'▶';font-size:6px;}
  .sh::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--border),transparent);}
  .g2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;}
  .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:12px;}
  @media(max-width:720px){.g2,.g3{grid-template-columns:1fr;}}
  .panel{background:var(--surface);border:1px solid var(--border);padding:12px;position:relative;overflow:hidden;margin-bottom:12px;}
  .panel::after{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--glow),transparent);}
  .cat-lbl{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--dim);letter-spacing:2px;margin:8px 0 3px;padding-left:2px;}
  .habit{border:1px solid var(--border);background:var(--surface2);padding:8px 10px;margin-bottom:4px;display:flex;align-items:center;gap:8px;cursor:pointer;transition:border-color .2s,background .2s;clip-path:polygon(0 0,calc(100% - 6px) 0,100% 6px,100% 100%,0 100%);}
  .habit:hover{border-color:var(--blue-dim);background:#0f162e;}
  .habit.done{border-color:var(--green-dim);background:#021a0d;}
  .habit.done .h-name{color:var(--green);}
  .habit.key{border-left:2px solid var(--red-dim);}
  .h-check{width:16px;height:16px;flex-shrink:0;border:1px solid var(--glow);background:var(--surface);display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--green);}
  .habit.done .h-check{background:rgba(0,255,136,.15);border-color:var(--green-dim);}
  .h-info{flex:1;min-width:0;}
  .h-name{font-weight:600;font-size:12px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .h-meta{display:flex;gap:5px;margin-top:1px;align-items:center;flex-wrap:wrap;}
  .rank-badge{font-family:'Share Tech Mono',monospace;font-size:8px;font-weight:700;padding:1px 4px;border:1px solid;}
  .rE{color:#888;border-color:#888;}.rD{color:#44cc44;border-color:#44cc44;}.rC{color:#4488ff;border-color:#4488ff;}
  .rB{color:#aa44ff;border-color:#aa44ff;}.rA{color:#ffaa00;border-color:#ffaa00;}.rS{color:#ff4444;border-color:#ff4444;}
  .h-xp{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--gold-dim);}
  .h-streak{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--purple-dim);}
  .h-streak.hot{color:var(--gold);}
  .pen-icon{font-size:8px;color:var(--red);font-family:'Share Tech Mono',monospace;}
  .h-actions{display:flex;gap:2px;flex-shrink:0;}
  .h-btn{background:none;border:none;cursor:pointer;font-size:11px;color:var(--dim);padding:2px 4px;opacity:0;transition:opacity .2s,color .2s;}
  .habit:hover .h-btn{opacity:1;}
  .h-btn:hover{color:var(--blue);}
  .h-del:hover{color:var(--red) !important;}
  .q-count{font-family:'Orbitron',monospace;font-size:22px;font-weight:900;color:#fff;line-height:1;}
  .q-lbl{font-size:9px;color:var(--dim);letter-spacing:2px;text-transform:uppercase;margin:2px 0 7px;}
  .pen-warn{background:rgba(255,51,85,.06);border:1px solid var(--red-dim);padding:8px 10px;margin-bottom:8px;font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--red);letter-spacing:1px;line-height:1.6;}
  .free-notice{background:rgba(0,255,136,.05);border:1px solid var(--green-dim);padding:8px 10px;margin-bottom:8px;font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--green);letter-spacing:1px;}
  .day-closed-notice{background:rgba(68,136,255,.05);border:1px solid var(--blue-dim);padding:8px 10px;margin-bottom:8px;font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--blue);letter-spacing:1px;}
  .btn-add{width:100%;padding:8px;background:none;border:1px dashed var(--border);color:var(--dim);font-family:'Rajdhani',sans-serif;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:all .2s;margin-top:5px;}
  .btn-add:hover{border-color:var(--blue-dim);color:var(--blue);background:rgba(68,136,255,.05);}
  .btn-end{width:100%;padding:9px;background:rgba(255,51,85,.07);border:1px solid var(--red-dim);color:var(--red);font-family:'Rajdhani',sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:all .2s;margin-top:5px;}
  .btn-end:hover{background:rgba(255,51,85,.15);border-color:var(--red);}
  .btn-end.closed{border-color:var(--blue-dim);color:var(--blue);background:rgba(68,136,255,.05);cursor:pointer;}
  .btn-end.closed:hover{background:rgba(68,136,255,.12);}
  .btn-primary{background:rgba(68,136,255,.12);border:1px solid var(--blue-dim);color:var(--blue);font-family:'Rajdhani',sans-serif;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:8px 16px;cursor:pointer;transition:all .2s;}
  .btn-primary:hover{background:rgba(68,136,255,.22);border-color:var(--blue);color:#fff;}
  .btn-cancel{background:none;border:1px solid var(--border);color:var(--dim);font-family:'Rajdhani',sans-serif;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;padding:8px 14px;cursor:pointer;transition:all .2s;}
  .btn-cancel:hover{border-color:var(--dim);color:var(--text);}
  .btn-sm{padding:4px 10px;font-size:10px;letter-spacing:1px;}
  .btn-wm{padding:4px 8px;font-family:'Share Tech Mono',monospace;font-size:8px;cursor:pointer;border:1px solid var(--border);background:none;color:var(--dim);transition:all .2s;}
  .btn-wm:hover{border-color:var(--green-dim);color:var(--green);}
  .streak-row{display:flex;gap:7px;flex-wrap:wrap;}
  .streak-box{flex:1;min-width:60px;background:var(--surface2);border:1px solid var(--border);padding:7px 8px;text-align:center;}
  .sk-v{font-family:'Orbitron',monospace;font-size:17px;font-weight:700;line-height:1;}
  .sk-l{font-size:8px;color:var(--dim);letter-spacing:1px;text-transform:uppercase;margin-top:2px;}
  .sk-pos .sk-v{color:var(--green);}.sk-neg .sk-v{color:var(--red);}.sk-best .sk-v{color:var(--gold);}
  .log-wrap{max-height:130px;overflow-y:auto;}
  .log-item{display:flex;gap:7px;margin-bottom:4px;font-family:'Share Tech Mono',monospace;font-size:9px;}
  .log-t{color:var(--dim);flex-shrink:0;}
  .log-tx{color:var(--text);line-height:1.5;}
  .xpg{color:var(--gold);}.lvup{color:var(--purple);}.pens{color:var(--red);}.bonx{color:var(--green);}
  .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-top:4px;}
  .cal-d{aspect-ratio:1;border:1px solid var(--border);background:var(--surface2);display:flex;align-items:center;justify-content:center;font-family:'Share Tech Mono',monospace;font-size:7px;color:var(--dim);cursor:pointer;transition:all .2s;position:relative;}
  .cal-d:hover{border-color:var(--blue-dim);color:var(--blue);}
  .cal-d.done{background:rgba(0,255,136,.1);border-color:var(--green-dim);color:var(--green);}
  .cal-d.partial{background:rgba(68,136,255,.07);border-color:var(--blue-dim);color:var(--blue);}
  .cal-d.missed{background:rgba(255,51,85,.06);border-color:var(--red-dim);color:var(--red-dim);}
  .cal-d.today{border-color:var(--blue);}
  .cal-d.free{opacity:.5;}
  .cal-d.selected{border-color:var(--cyan) !important;box-shadow:0 0 6px var(--cyan);}
  .cal-detail{background:var(--surface2);border:1px solid var(--border);padding:10px 12px;margin-top:8px;animation:mIn .2s ease;}
  .cal-detail-title{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--gold-dim);letter-spacing:2px;margin-bottom:8px;}
  .cal-habit-item{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(26,42,94,.5);cursor:pointer;}
  .cal-habit-item:last-child{border-bottom:none;}
  .cal-habit-item:hover{background:rgba(68,136,255,.04);}
  .cal-h-check{width:14px;height:14px;flex-shrink:0;border:1px solid var(--glow);background:var(--surface);display:flex;align-items:center;justify-content:center;font-size:8px;color:var(--green);}
  .cal-h-check.done{background:rgba(0,255,136,.15);border-color:var(--green-dim);}
  .cal-h-name{font-size:11px;flex:1;color:var(--text);}
  .cal-h-name.done{color:var(--green);}
  .cal-h-xp{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--gold-dim);}
  .pomo-wrap{text-align:center;padding:10px 0;}
  .pomo-disp{font-family:'Orbitron',monospace;font-size:52px;font-weight:900;color:var(--cyan);line-height:1;letter-spacing:4px;margin:10px 0;transition:color .3s;}
  .pomo-disp.running{color:var(--green);}.pomo-disp.brk{color:var(--gold);}
  .pomo-lbl{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--dim);letter-spacing:3px;margin-bottom:6px;}
  .pomo-prog{height:3px;background:var(--surface2);border:1px solid var(--border);margin:10px 0;overflow:hidden;}
  .pomo-fill{height:100%;background:linear-gradient(90deg,var(--blue-dim),var(--cyan));transition:width .5s linear;}
  .pomo-durs{display:flex;gap:6px;justify-content:center;margin-bottom:8px;flex-wrap:wrap;}
  .dur-btn{padding:4px 10px;font-family:'Share Tech Mono',monospace;font-size:9px;cursor:pointer;border:1px solid var(--border);background:none;color:var(--dim);transition:all .2s;}
  .dur-btn.active,.dur-btn:hover{border-color:var(--blue-dim);color:var(--blue);}
  .pomo-btns{display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap;}
  .pomo-btn{padding:8px 20px;font-family:'Orbitron',monospace;font-size:9px;font-weight:700;letter-spacing:2px;cursor:pointer;transition:all .2s;border:1px solid;}
  .pb-start{background:rgba(0,255,136,.08);border-color:var(--green-dim);color:var(--green);}
  .pb-start:hover{background:rgba(0,255,136,.18);}
  .pb-pause{background:rgba(255,215,0,.08);border-color:var(--gold-dim);color:var(--gold);}
  .pb-pause:hover{background:rgba(255,215,0,.18);}
  .pb-reset{background:none;border-color:var(--border);color:var(--dim);}
  .pb-reset:hover{border-color:var(--dim);color:var(--text);}
  .pomo-info{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--dim);margin-top:8px;}
  .pomo-count{font-family:'Orbitron',monospace;color:var(--gold);}
  .int-disp{background:rgba(68,136,255,.04);border:1px solid var(--border);padding:10px 12px;font-family:'Rajdhani',sans-serif;font-size:13px;color:var(--cyan);min-height:44px;margin-bottom:6px;font-style:italic;}
  .int-disp.empty{color:var(--dim);font-size:10px;font-style:normal;font-family:'Share Tech Mono',monospace;}
  .wm{border:1px solid var(--border);background:var(--surface2);padding:10px 12px;margin-bottom:6px;clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,0 100%);}
  .wm.done{border-color:var(--green-dim);background:#021a0d;}
  .wm-hdr{display:flex;align-items:center;gap:8px;margin-bottom:4px;}
  .wm-name{font-weight:600;font-size:13px;flex:1;}
  .wm.done .wm-name{color:var(--green);}
  .wm-xp{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--gold-dim);}
  .wm-desc{font-size:11px;color:var(--dim);line-height:1.4;}
  .wk-stat{background:var(--surface2);border:1px solid var(--border);padding:8px 10px;text-align:center;}
  .wk-sv{font-family:'Orbitron',monospace;font-size:20px;font-weight:700;color:var(--cyan);}
  .wk-sl{font-size:8px;color:var(--dim);letter-spacing:2px;text-transform:uppercase;margin-top:2px;}
  .cat-bar{display:flex;align-items:center;gap:6px;margin-bottom:5px;font-family:'Share Tech Mono',monospace;font-size:8px;}
  .cat-bar-wrap{flex:1;height:4px;background:var(--surface2);border:1px solid var(--border);}
  .cat-bar-fill{height:100%;background:linear-gradient(90deg,var(--blue-dim),var(--cyan));transition:width .6s;}
  .diary-entry{border:1px solid var(--border);background:var(--surface2);padding:10px 12px;margin-bottom:6px;}
  .diary-dt{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--gold-dim);margin-bottom:4px;}
  .diary-txt{font-size:12px;color:var(--text);line-height:1.5;}
  .ach{border:1px solid var(--border);background:var(--surface2);padding:10px 12px;display:flex;gap:10px;align-items:center;margin-bottom:5px;transition:all .3s;}
  .ach.unlocked{border-color:var(--gold-dim);background:rgba(255,215,0,.04);}
  .ach.locked{opacity:.4;}
  .ach-icon{font-size:22px;flex-shrink:0;width:32px;text-align:center;}
  .ach-info{flex:1;}
  .ach-name{font-weight:700;font-size:12px;color:var(--text);}
  .ach.unlocked .ach-name{color:var(--gold);}
  .ach-desc{font-size:10px;color:var(--dim);margin-top:2px;}
  .ach-date{font-family:'Share Tech Mono',monospace;font-size:8px;color:var(--gold-dim);margin-top:3px;}
  .rp{border:1px solid var(--border);background:var(--surface2);padding:12px;margin-bottom:8px;position:relative;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);}
  .rp.cur{border-color:var(--blue-dim);}
  .rp.cur::after{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--blue),transparent);}
  .rp-hdr{display:flex;align-items:center;gap:8px;cursor:pointer;}
  .rp-num{font-family:'Orbitron',monospace;font-size:11px;font-weight:700;color:var(--blue);width:20px;}
  .rp-title{font-weight:700;font-size:13px;flex:1;}
  .rp-status{font-family:'Share Tech Mono',monospace;font-size:8px;padding:2px 6px;border:1px solid;letter-spacing:1px;}
  .rps-cur{color:var(--cyan);border-color:var(--cyan-dim);}
  .rps-done{color:var(--green);border-color:var(--green-dim);}
  .rps-pend{color:var(--dim);border-color:var(--border);}
  .rp-body{margin-top:8px;}
  .rp-dur{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--gold-dim);margin-bottom:6px;}
  .rp-prog{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--cyan);margin-bottom:6px;background:rgba(0,212,255,.05);padding:4px 8px;border-left:2px solid var(--cyan-dim);}
  .rp-item{display:flex;gap:6px;align-items:flex-start;margin-bottom:4px;font-size:11px;color:var(--text);cursor:pointer;padding:3px 4px;border-radius:2px;transition:background .15s;}
  .rp-item:hover{background:rgba(68,136,255,.06);}
  .rp-item.checked{color:var(--green-dim);text-decoration:line-through;}
  .rp-item-check{width:12px;height:12px;flex-shrink:0;border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:8px;margin-top:2px;transition:all .2s;}
  .rp-item.checked .rp-item-check{border-color:var(--green-dim);color:var(--green);background:rgba(0,255,136,.1);}
  .rp-tip{background:rgba(68,136,255,.05);border-left:2px solid var(--blue-dim);padding:6px 10px;margin-top:8px;font-size:11px;color:var(--dim);line-height:1.5;}
  .rp-arrow{color:var(--dim);font-size:10px;}
  .ranks-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;}
  .rank-chip{display:flex;align-items:center;gap:3px;font-family:'Share Tech Mono',monospace;font-size:8px;}
  .modal-bg{position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:16px;}
  .modal{background:var(--surface);border:1px solid var(--glow);padding:20px;width:420px;max-width:100%;position:relative;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,0 100%);animation:mIn .2s ease;}
  @keyframes mIn{from{transform:scale(.95) translateY(-10px);opacity:0;}to{transform:none;opacity:1;}}
  .modal::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,var(--blue),var(--cyan),transparent);}
  .modal-title{font-family:'Orbitron',monospace;font-size:11px;font-weight:700;color:var(--cyan);letter-spacing:3px;text-transform:uppercase;margin-bottom:14px;}
  .modal-warn{background:rgba(255,51,85,.07);border:1px solid var(--red-dim);padding:10px 12px;font-family:'Share Tech Mono',monospace;font-size:10px;color:var(--red);letter-spacing:1px;line-height:1.7;margin-bottom:12px;}
  .fg{margin-bottom:10px;}
  .fl{font-size:9px;color:var(--dim);letter-spacing:2px;text-transform:uppercase;display:block;margin-bottom:4px;font-family:'Share Tech Mono',monospace;}
  .fi{width:100%;background:var(--surface2);border:1px solid var(--border);color:var(--text);font-family:'Rajdhani',sans-serif;font-size:13px;font-weight:500;padding:7px 9px;outline:none;transition:border-color .2s;}
  .fi:focus{border-color:var(--blue-dim);}
  .fi option{background:var(--surface2);}
  .sysmsg{position:fixed;top:0;left:0;right:0;z-index:300;background:rgba(3,5,15,.97);border-bottom:1px solid var(--glow);padding:20px;animation:smIn .3s ease;}
  @keyframes smIn{from{transform:translateY(-100%);}to{transform:none;}}
  .sysmsg-inner{max-width:700px;margin:0 auto;text-align:center;}
  .sysmsg-type{font-family:'Share Tech Mono',monospace;font-size:9px;color:var(--dim);letter-spacing:4px;margin-bottom:10px;}
  .sysmsg-text{font-family:'Orbitron',monospace;font-size:12px;color:var(--cyan);letter-spacing:.5px;line-height:1.9;}
  .sysmsg-text.warn{color:var(--red);}.sysmsg-text.cel{color:var(--gold);}
  .sysmsg-close{margin-top:14px;background:none;border:1px solid var(--border);color:var(--dim);font-family:'Share Tech Mono',monospace;font-size:10px;padding:5px 20px;cursor:pointer;letter-spacing:2px;}
  .sysmsg-close:hover{border-color:var(--dim);color:var(--text);}
  .notif{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:200;background:var(--surface);border:1px solid var(--glow);padding:8px 18px;font-family:'Orbitron',monospace;font-size:10px;color:var(--cyan);letter-spacing:2px;text-align:center;clip-path:polygon(0 0,calc(100% - 7px) 0,100% 7px,100% 100%,0 100%);max-width:90vw;animation:nIn .3s ease;}
  @keyframes nIn{from{transform:translateX(-50%) translateY(20px);opacity:0;}to{transform:translateX(-50%) translateY(0);opacity:1;}}
  .notif.xp{border-color:var(--gold-dim);color:var(--gold);}
  .notif.lv{border-color:var(--purple);color:var(--purple);}
  .notif.pen{border-color:var(--red-dim);color:var(--red);}
  .notif.bon{border-color:var(--green-dim);color:var(--green);}
  textarea.fi{height:80px;resize:none;}
  ::-webkit-scrollbar{width:3px;}::-webkit-scrollbar-track{background:var(--surface2);}::-webkit-scrollbar-thumb{background:var(--glow);}
`;

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("missions");
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * QUOTES.length));
  const [quoteFade, setQuoteFade] = useState(true);
  const [sysMsg, setSysMsg] = useState(null);
  const [notif, setNotif] = useState(null);
  const [modal, setModal] = useState(null); // 'habit' | 'weekly' | 'endday'
  const [openPhases, setOpenPhases] = useState(new Set([1]));
  const [pomoState, setPomoState] = useState({ running: false, break: false, remaining: 25*60, duration: 25*60, display: "25:00" });
  const [habitForm, setHabitForm] = useState({ name: "", rank: "C", cat: "🎛", penalizable: "0" });
  const [weeklyForm, setWeeklyForm] = useState({ name: "", desc: "", xp: "250" });
  const [diaryInput, setDiaryInput] = useState("");
  const [intentionInput, setIntentionInput] = useState("");
  const [selectedCalDay, setSelectedCalDay] = useState(null);
  const pomoRef = useRef(null);
  const notifRef = useRef(null);
  const stateRef = useRef(null);
  const saveTimer = useRef(null);
  const dragItem = useRef(null);
  const dragOver = useRef(null);

  // ── AUTH ──
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const loaded = await loadFromFirebase(u.uid);
        const today = todayStr();
        if (loaded.lastReset !== today) {
          loaded.habits.forEach(h => h.doneToday = false);
          loaded.lastReset = today;
        }
        if (!loaded.habits.length) {
          loaded.habits = DEFAULT_HABITS.map((h, i) => ({ ...h, id: Date.now()+i, doneToday: false, streak: 0 }));
        }
        if (!loaded.habitsDoneByDay) loaded.habitsDoneByDay = {};
        if (!loaded.roadmapChecked) loaded.roadmapChecked = {};
        setState(loaded);
        stateRef.current = loaded;
      } else { setState(null); }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (state && user) {
      stateRef.current = state;
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => saveToFirebase(user.uid, state), 1500);
    }
  }, [state, user]);

  useEffect(() => {
    const t = setInterval(() => {
      setQuoteFade(false);
      setTimeout(() => { setQuoteIdx(i => (i+1)%QUOTES.length); setQuoteFade(true); }, 600);
    }, 14000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!pomoState.running) return;
    pomoRef.current = setInterval(() => {
      setPomoState(p => {
        const next = p.remaining - 1;
        const m = Math.floor(next/60), s = next%60;
        const display = `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
        if (next <= 0) {
          clearInterval(pomoRef.current);
          playSound("pomo_done");
          if (!p.break) {
            setState(prev => {
              const ns = { ...prev, totalSessions: (prev.totalSessions||0)+1 };
              ns.sessionLog = [{ date: todayStr(), time: new Date().toTimeString().slice(0,5), dur: p.duration/60 }, ...(ns.sessionLog||[])].slice(0,50);
              addLogEntry(ns, `<span class='bonx'>⏱ Sesión ${p.duration/60} min completada</span>`);
              checkAchievementsInState(ns);
              return ns;
            });
            showNotif("◈ Sesión completada. ¡Descansa, Cazador!", "bon", 4000);
            return { ...p, running: false, break: true, remaining: 5*60, duration: 5*60, display: "05:00" };
          } else {
            showNotif("◈ Descanso terminado. ¡A por la siguiente!", "xp", 3000);
            const d = (stateRef.current?.pomoDuration||25)*60;
            return { ...p, running: false, break: false, remaining: d, duration: d, display: `${String(Math.floor(d/60)).padStart(2,"0")}:00` };
          }
        }
        return { ...p, remaining: next, display };
      });
    }, 1000);
    return () => clearInterval(pomoRef.current);
  }, [pomoState.running]);

  const showNotif = useCallback((msg, type, dur=2500) => {
    clearTimeout(notifRef.current);
    setNotif({ msg, type });
    notifRef.current = setTimeout(() => setNotif(null), dur);
  }, []);
  const showSys = useCallback((msg, type) => setSysMsg({ msg, type }), []);

  const addLogEntry = (s, html) => {
    const t = new Date().toTimeString().slice(0,5);
    s.log = [{ t, html }, ...(s.log||[])].slice(0,60);
  };

  const checkAchievementsInState = (s) => {
    ACHIEVEMENTS_DEF.forEach(def => {
      if (!s.achievements[def.id] && def.check(s)) {
        s.achievements[def.id] = { date: todayStr() };
        addLogEntry(s, `<span class='bonx'>🏆 LOGRO: ${def.name}</span>`);
        setTimeout(() => showNotif(`🏆 ${def.name}`, "bon", 3500), 600);
      }
    });
  };

  // ── TOGGLE HABIT (hoy o día pasado) ──
  const toggleHabit = (id, dateKey) => {
    const isToday = !dateKey || dateKey === todayStr();
    setState(prev => {
      const s = { ...prev, habits: prev.habits.map(h => ({ ...h })) };
      const h = s.habits.find(h => h.id===id);
      if (!h) return prev;

      if (isToday) {
        if (!h.doneToday) {
          h.doneToday = true; h.streak = (h.streak||0)+1;
          const xp = XP_MAP[h.rank]||5;
          const prevXP = s.xp; s.xp += xp; s.totalCompleted = (s.totalCompleted||0)+1;
          s.dailyActivity = { ...s.dailyActivity, [todayStr()]: (s.dailyActivity[todayStr()]||0)+1 };
          const wk = getWeekKey(); s.weeklyXP = { ...s.weeklyXP, [wk]: (s.weeklyXP[wk]||0)+xp };
          // Save to habitsDoneByDay
          const dayDone = s.habitsDoneByDay[todayStr()] || [];
          if (!dayDone.includes(id)) s.habitsDoneByDay = { ...s.habitsDoneByDay, [todayStr()]: [...dayDone, id] };
          addLogEntry(s, `+${xp} XP — ${h.cat} <span class='xpg'>${h.name}</span>`);
          const pr = getRank(prevXP), nr = getRank(s.xp), pl = getLevel(prevXP), nl = getLevel(s.xp);
          playSound("complete");
          if (nr.rank !== pr.rank) {
            addLogEntry(s, `<span class='lvup'>⬆ RANGO ${nr.rank} — ${nr.title}!</span>`);
            playSound("rankup");
            setTimeout(() => showSys(`El Sistema reconoce tu ascenso al Rango ${nr.rank}: ${nr.title}.`, "cel"), 300);
          } else if (nl > pl) {
            addLogEntry(s, `<span class='lvup'>⬆ NIVEL ${nl} alcanzado!</span>`);
            showNotif(`⬆ ¡NIVEL ${nl} ALCANZADO!`, "lv", 3000);
          } else { showNotif(`+${xp} XP — ${h.name}`, "xp", 1800); }
          checkAchievementsInState(s);
        } else {
          h.doneToday = false; h.streak = Math.max(0,(h.streak||1)-1);
          const xp = XP_MAP[h.rank]||5;
          s.xp = Math.max(0,s.xp-xp); s.totalCompleted = Math.max(0,(s.totalCompleted||1)-1);
          s.dailyActivity = { ...s.dailyActivity, [todayStr()]: Math.max(0,(s.dailyActivity[todayStr()]||1)-1) };
          const dayDone = (s.habitsDoneByDay[todayStr()] || []).filter(i => i !== id);
          s.habitsDoneByDay = { ...s.habitsDoneByDay, [todayStr()]: dayDone };
          addLogEntry(s, `Cancelada: ${h.name} (-${xp} XP)`);
        }
      } else {
        // Past day toggle
        const dayDone = s.habitsDoneByDay[dateKey] || [];
        const wasDone = dayDone.includes(id);
        const xp = XP_MAP[h.rank]||5;
        if (!wasDone) {
          s.habitsDoneByDay = { ...s.habitsDoneByDay, [dateKey]: [...dayDone, id] };
          s.xp += xp; s.totalCompleted = (s.totalCompleted||0)+1;
          s.dailyActivity = { ...s.dailyActivity, [dateKey]: (s.dailyActivity[dateKey]||0)+1 };
          addLogEntry(s, `+${xp} XP (retro ${dateKey}) — <span class='xpg'>${h.name}</span>`);
          showNotif(`+${xp} XP registrado para ${dateKey}`, "xp", 2000);
        } else {
          s.habitsDoneByDay = { ...s.habitsDoneByDay, [dateKey]: dayDone.filter(i => i !== id) };
          s.xp = Math.max(0,s.xp-xp); s.totalCompleted = Math.max(0,(s.totalCompleted||1)-1);
          s.dailyActivity = { ...s.dailyActivity, [dateKey]: Math.max(0,(s.dailyActivity[dateKey]||1)-1) };
          addLogEntry(s, `Cancelado retro ${dateKey}: ${h.name} (-${xp} XP)`);
        }
      }
      return s;
    });
  };

  // ── END DAY (ya no bloquea, solo calcula penalizaciones) ──
  const endDay = () => {
    const today = todayStr();
    setState(prev => {
      const s = { ...prev, habits: prev.habits.map(h=>({...h})), daysClosed: { ...prev.daysClosed, [today]: true } };
      const penDay = isPenaltyDay(today);
      const missed = s.habits.filter(h => h.penalizable && !h.doneToday);
      let totalPen = 0;
      if (penDay) {
        missed.forEach(h => {
          const p = h.penaltyXP||0; totalPen += p;
          s.xp = Math.max(0,s.xp-p);
          s.totalPenaltyXP = (s.totalPenaltyXP||0)+p;
          addLogEntry(s, `<span class='pens'>PENALIZACIÓN -${p} XP: "${h.name}"</span>`);
        });
        if (totalPen > 0) playSound("penalty");
      }
      const keyH = s.habits.filter(h => h.penalizable);
      const allDone = keyH.length > 0 && keyH.every(h => h.doneToday);
      if (allDone) {
        s.posStreak = (s.posStreak||0)+1; s.negStreak = 0;
        if (s.posStreak > (s.bestStreak||0)) s.bestStreak = s.posStreak;
        const b = STREAK_BONUS.find(x => x.days===s.posStreak);
        if (b) {
          s.xp += b.xp;
          addLogEntry(s, `<span class='bonx'>⚡ BONUS +${b.xp} XP — ${s.posStreak} días!</span>`);
          setTimeout(() => showSys(b.msg, b.type), 400);
        } else { addLogEntry(s, `<span class='bonx'>✓ Día cerrado. Racha: ${s.posStreak}d</span>`); }
      } else if (penDay) {
        s.negStreak = (s.negStreak||0)+1; s.posStreak = 0;
        const ns = NEG_STREAK.find(x => x.days===s.negStreak)||(s.negStreak>4?{xp:350,msg:`${s.negStreak} días sin misiones clave. Actúa AHORA.`,type:"warning"}:null);
        if (ns) {
          s.xp = Math.max(0,s.xp-ns.xp);
          s.totalPenaltyXP = (s.totalPenaltyXP||0)+ns.xp;
          addLogEntry(s, `<span class='pens'>⚠ RACHA NEG. DÍA ${s.negStreak}: -${ns.xp} XP</span>`);
          setTimeout(() => showSys(ns.msg, ns.type), 400);
        }
      } else { addLogEntry(s, `Día libre cerrado (${getDayName()})`); }
      checkAchievementsInState(s);
      if (penDay && totalPen > 0) setTimeout(() => showNotif(`⚠ Penalización: -${totalPen} XP`, "pen", 3500), 200);
      else if (allDone) setTimeout(() => showNotif("◈ ¡Día cerrado, Cazador!", "bon", 3000), 200);
      else setTimeout(() => showNotif("Día cerrado. Puedes seguir añadiendo hábitos.", "", 2500), 200);
      return s;
    });
    setModal(null);
  };

  const addHabit = () => {
    if (!habitForm.name.trim()) return;
    const pen = habitForm.penalizable==="1";
    const penXP = pen ? Math.round(XP_MAP[habitForm.rank]*2.5) : 0;
    const h = { id: Date.now(), name: habitForm.name.trim(), rank: habitForm.rank, cat: habitForm.cat, penalizable: pen, penaltyXP: penXP, doneToday: false, streak: 0 };
    setState(prev => { const s = { ...prev, habits: [...prev.habits, h] }; addLogEntry(s, `<span class='xpg'>MISIÓN:</span> ${h.cat} ${h.name}`); return s; });
    setHabitForm({ name:"",rank:"C",cat:"🎛",penalizable:"0" }); setModal(null);
    showNotif(`◈ Misión: ${h.name}`, "", 2000);
  };

  const deleteHabit = (id, e) => {
    e.stopPropagation();
    if (!confirm("¿Eliminar esta misión?")) return;
    setState(prev => ({ ...prev, habits: prev.habits.filter(h => h.id!==id) }));
  };

  // ── REORDER ──
  const moveHabit = (id, dir, e) => {
    e.stopPropagation();
    setState(prev => {
      const habits = [...prev.habits];
      const idx = habits.findIndex(h => h.id===id);
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= habits.length) return prev;
      [habits[idx], habits[newIdx]] = [habits[newIdx], habits[idx]];
      return { ...prev, habits };
    });
  };

  const onDragStart = (e, id) => { dragItem.current = id; e.dataTransfer.effectAllowed = "move"; };
  const onDragOver = (e, id) => { e.preventDefault(); dragOver.current = id; };
  const onDrop = () => {
    if (dragItem.current === dragOver.current) return;
    setState(prev => {
      const habits = [...prev.habits];
      const from = habits.findIndex(h => h.id===dragItem.current);
      const to = habits.findIndex(h => h.id===dragOver.current);
      if (from < 0 || to < 0) return prev;
      habits.splice(to, 0, habits.splice(from, 1)[0]);
      return { ...prev, habits };
    });
    dragItem.current = null; dragOver.current = null;
  };

  const addWeeklyMission = () => {
    if (!weeklyForm.name.trim()) return;
    const m = { id: Date.now(), name: weeklyForm.name.trim(), desc: weeklyForm.desc.trim(), xp: parseInt(weeklyForm.xp), week: getWeekKey(), done: false };
    setState(prev => ({ ...prev, weeklyMissions: [...(prev.weeklyMissions||[]), m] }));
    setWeeklyForm({ name:"",desc:"",xp:"250" }); setModal(null);
  };

  const toggleWeeklyMission = (id) => {
    setState(prev => {
      const s = { ...prev, weeklyMissions: prev.weeklyMissions.map(m => m.id===id?{...m,done:!m.done}:m) };
      const m = s.weeklyMissions.find(m => m.id===id);
      if (m.done) {
        s.xp += m.xp; s.totalCompleted = (s.totalCompleted||0)+1;
        const wk = getWeekKey(); s.weeklyXP = { ...s.weeklyXP, [wk]: (s.weeklyXP[wk]||0)+m.xp };
        addLogEntry(s, `<span class='xpg'>MISIÓN SEMANAL: +${m.xp} XP — ${m.name}</span>`);
        playSound("rankup"); showNotif(`+${m.xp} XP — Misión semanal!`, "bon", 3000);
      } else {
        s.xp = Math.max(0,s.xp-m.xp);
        addLogEntry(s, `Misión semanal cancelada: ${m.name}`);
      }
      return s;
    });
  };

  const saveDiary = () => {
    if (!diaryInput.trim()) return;
    const entry = { date: todayStr(), time: new Date().toTimeString().slice(0,5), text: diaryInput.trim() };
    setState(prev => { const s = { ...prev, diaryEntries: [entry,...(prev.diaryEntries||[])].slice(0,100) }; checkAchievementsInState(s); return s; });
    setDiaryInput(""); showNotif("◈ Entrada guardada","",1800);
  };

  const saveIntention = () => {
    if (!intentionInput.trim()) return;
    setState(prev => ({ ...prev, intentions: { ...prev.intentions, [todayStr()]: intentionInput.trim() } }));
    showNotif("◈ Intención guardada","",1500);
  };

  // ── ROADMAP ITEM TOGGLE ──
  const toggleRoadmapItem = (phase, itemIdx) => {
    const key = `${phase}-${itemIdx}`;
    setState(prev => {
      const checked = { ...(prev.roadmapChecked||{}) };
      checked[key] = !checked[key];
      return { ...prev, roadmapChecked: checked };
    });
  };

  const startPomo = () => setPomoState(p => ({ ...p, running: true }));
  const pausePomo = () => { clearInterval(pomoRef.current); setPomoState(p => ({ ...p, running: false })); };
  const resetPomo = () => {
    clearInterval(pomoRef.current);
    const dur = (state?.pomoDuration||25)*60;
    setPomoState({ running:false,break:false,remaining:dur,duration:dur,display:`${String(Math.floor(dur/60)).padStart(2,"0")}:00` });
  };
  const setDuration = (min) => {
    if (pomoState.running) return;
    const dur = min*60;
    setPomoState({ running:false,break:false,remaining:dur,duration:dur,display:`${String(min).padStart(2,"0")}:00` });
    setState(prev => ({ ...prev, pomoDuration: min }));
  };

  if (authLoading) return <div style={{ background:"#03050f",color:"#4488ff",display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",fontFamily:"monospace",letterSpacing:3 }}>INICIALIZANDO SISTEMA...</div>;

  if (!user) return (
    <>
      <style>{css}</style>
      <div className="login-screen">
        <div className="scanlines"/>
        <div className="login-box">
          <div className="login-title">◈ HABIT PROTOCOL ◈</div>
          <div className="login-sub">SISTEMA DE EVOLUCIÓN DEL CAZADOR</div>
          <button className="btn-google" onClick={() => signInWithPopup(auth, googleProvider)}>
            <svg width="18" height="18" viewBox="0 0 18 18"><path fill="#4285F4" d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 0 0 2.38-5.88c0-.57-.05-.66-.15-1.18z"/><path fill="#34A853" d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2.04a4.8 4.8 0 0 1-7.18-2.54H1.83v2.07A8 8 0 0 0 8.98 17z"/><path fill="#FBBC05" d="M4.5 10.48A4.8 4.8 0 0 1 4.5 7.5V5.43H1.83a8 8 0 0 0 0 7.14L4.5 10.48z"/><path fill="#EA4335" d="M8.98 3.18c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 0 0 1.83 5.43L4.5 7.5c.69-2.05 2.6-4.32 4.48-4.32z"/></svg>
            Entrar con Google
          </button>
        </div>
      </div>
    </>
  );

  if (!state) return <div style={{ background:"#03050f",color:"#4488ff",display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",fontFamily:"monospace" }}>CARGANDO DATOS...</div>;

  const rank = getRank(state.xp);
  const level = getLevel(state.xp);
  const lvPct = getLevelPct(state.xp);
  const today = todayStr();
  const done = state.habits.filter(h => h.doneToday).length;
  const total = state.habits.length;
  const penDay = isPenaltyDay(today);
  const freeDay = isFreeDay(today);
  const dayClosed = !!state.daysClosed?.[today];
  const pendingKey = state.habits.filter(h => h.penalizable && !h.doneToday);
  const totalPending = pendingKey.reduce((s,h) => s+(h.penaltyXP||0),0);
  const q = QUOTES[quoteIdx];
  const intention = state.intentions?.[today];
  const wk = getWeekKey();
  const weekMissions = (state.weeklyMissions||[]).filter(m => m.week===wk);

  const renderMissions = () => (
    <div className="g2">
      <div>
        <div className="sh">Misiones Diarias</div>
        <div className="panel">
          <div className="q-count">{done}<span style={{color:"var(--dim)",fontSize:15}}> / {total}</span></div>
          <div className="q-lbl">Completadas hoy</div>
          <div className="xp-bar" style={{height:3,marginBottom:10}}><div className="xp-fill" style={{width:`${total>0?done/total*100:0}%`,background:"linear-gradient(90deg,#00994d,#00ff88)"}}/></div>
          <div className="sh" style={{marginTop:4}}>Intención del día</div>
          {intention?<div className="int-disp">{intention}</div>:<div className="int-disp empty">Sin intención registrada hoy...</div>}
          {freeDay&&<div className="free-notice">◈ DÍA LIBRE — Sin penalizaciones hoy.</div>}
          {dayClosed&&<div className="day-closed-notice">◈ Día cerrado — puedes seguir marcando hábitos sin penalizaciones adicionales.</div>}
          {!freeDay&&!dayClosed&&pendingKey.length>0&&<div className="pen-warn">⚠ MISIONES CLAVE PENDIENTES: {pendingKey.map(h=>h.name).join(" · ")}<br/>Penalización si cierras: -{totalPending} XP</div>}
          {CATS.map(({k,n}) => {
            const ch = state.habits.filter(h => h.cat===k);
            if (!ch.length) return null;
            return <div key={k}>
              <div className="cat-lbl">{k} {n}</div>
              {ch.map((h,idx) => (
                <div key={h.id} className={`habit ${h.doneToday?"done":""} ${h.penalizable?"key":""}`}
                  draggable onDragStart={e=>onDragStart(e,h.id)} onDragOver={e=>onDragOver(e,h.id)} onDrop={onDrop}
                  onClick={()=>toggleHabit(h.id)}>
                  <div className="h-check">{h.doneToday?"✓":""}</div>
                  <div className="h-info">
                    <div className="h-name">{h.name}</div>
                    <div className="h-meta">
                      <span className={`rank-badge r${h.rank}`}>{h.rank}</span>
                      <span className="h-xp">+{XP_MAP[h.rank]} XP</span>
                      <span className={`h-streak ${(h.streak||0)>=7?"hot":""}`}>🔥{h.streak||0}d</span>
                      {h.penalizable&&penDay&&!dayClosed&&<span className="pen-icon">⚠-{h.penaltyXP}XP</span>}
                    </div>
                  </div>
                  <div className="h-actions">
                    <button className="h-btn" title="Subir" onClick={e=>moveHabit(h.id,-1,e)}>▲</button>
                    <button className="h-btn" title="Bajar" onClick={e=>moveHabit(h.id,1,e)}>▼</button>
                    <button className="h-btn h-del" title="Eliminar" onClick={e=>deleteHabit(h.id,e)}>✕</button>
                  </div>
                </div>
              ))}
            </div>;
          })}
          <button className="btn-add" onClick={()=>setModal("habit")}>+ [ NUEVA MISIÓN ]</button>
          <button className={`btn-end ${dayClosed?"closed":""}`} onClick={()=>setModal("endday")}>
            {dayClosed?"✓ [ VOLVER A CERRAR DÍA ]":"⚠ [ CERRAR DÍA ]"}
          </button>
        </div>
      </div>
      <div>
        <div className="sh">Rachas</div>
        <div className="panel">
          <div className="streak-row">
            <div className="streak-box sk-pos"><div className="sk-v">{state.posStreak||0}</div><div className="sk-l">Positivos</div></div>
            <div className="streak-box sk-neg"><div className="sk-v">{state.negStreak||0}</div><div className="sk-l">Negativos</div></div>
            <div className="streak-box sk-best"><div className="sk-v">{state.bestStreak||0}</div><div className="sk-l">Mejor</div></div>
          </div>
        </div>
        <div className="sh">Registro del Sistema</div>
        <div className="panel"><div className="log-wrap">
          {!(state.log||[]).length?<div style={{color:"var(--dim)",fontFamily:"monospace",fontSize:9,textAlign:"center",padding:"10px 0"}}>Sistema inicializado...</div>
            :state.log.slice(0,20).map((l,i)=><div key={i} className="log-item"><span className="log-t">{l.t}</span><span className="log-tx" dangerouslySetInnerHTML={{__html:l.html}}/></div>)}
        </div></div>
        <div className="sh">Actividad — 14 días (clic para editar)</div>
        <div className="panel">
          <div className="cal">
            {Array.from({length:14},(_,i)=>{
              const d=new Date(); d.setDate(d.getDate()-(13-i));
              const k=d.toISOString().slice(0,10),n=d.getDate();
              const dw=d.getDay(),isFree=dw===0||dw===5||dw===6;
              const act=state.dailyActivity?.[k]||0,closed=!!state.daysClosed?.[k];
              const cls=act>0&&closed?"done":act>0?"partial":closed&&!isFree?"missed":isFree?"free":"";
              const isSelected = selectedCalDay===k;
              return <div key={k} className={`cal-d ${cls} ${k===today?"today":""} ${isSelected?"selected":""}`}
                onClick={()=>setSelectedCalDay(isSelected?null:k)}>{n}</div>;
            })}
          </div>
          {selectedCalDay && (
            <div className="cal-detail">
              <div className="cal-detail-title">
                {new Date(selectedCalDay+"T12:00:00").toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})}
                {selectedCalDay===today?" — HOY":""}
                {selectedCalDay!==today?" — clic para marcar/desmarcar":""}
              </div>
              {state.habits.map(h => {
                const isDone = selectedCalDay===today ? h.doneToday : (state.habitsDoneByDay?.[selectedCalDay]||[]).includes(h.id);
                return (
                  <div key={h.id} className="cal-habit-item" onClick={()=>toggleHabit(h.id, selectedCalDay)}>
                    <div className={`cal-h-check ${isDone?"done":""}`}>{isDone?"✓":""}</div>
                    <div className={`cal-h-name ${isDone?"done":""}`}>{h.cat} {h.name}</div>
                    <span className={`rank-badge r${h.rank}`}>{h.rank}</span>
                    <div className="cal-h-xp">+{XP_MAP[h.rank]}XP</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderPomodoro = () => {
    const pct = pomoState.remaining/pomoState.duration*100;
    return (
      <div className="g2">
        <div>
          <div className="sh">Temporizador de Sesión</div>
          <div className="panel">
            <div className="pomo-wrap">
              <div className="pomo-lbl">{pomoState.running?(pomoState.break?"DESCANSO EN CURSO":"SESIÓN EN CURSO"):"SELECCIONA DURACIÓN"}</div>
              <div className={`pomo-disp ${pomoState.running&&!pomoState.break?"running":pomoState.break?"brk":""}`}>{pomoState.display}</div>
              <div className="pomo-prog"><div className="pomo-fill" style={{width:`${pct}%`}}/></div>
              <div className="pomo-durs">
                {[25,45,60,90].map(m=><button key={m} className={`dur-btn ${(state.pomoDuration||25)===m&&!pomoState.running?"active":""}`} onClick={()=>setDuration(m)}>{m} min</button>)}
              </div>
              <div className="pomo-btns">
                {!pomoState.running?<button className="pomo-btn pb-start" onClick={startPomo}>▶ INICIAR</button>
                  :<button className="pomo-btn pb-pause" onClick={pausePomo}>⏸ PAUSAR</button>}
                <button className="pomo-btn pb-reset" onClick={resetPomo}>↺ RESET</button>
              </div>
              <div className="pomo-info">Sesiones hoy: <span className="pomo-count">{(state.sessionLog||[]).filter(s=>s.date===today).length}</span></div>
            </div>
          </div>
          <div className="sh">Intención del día</div>
          <div className="panel">
            <textarea className="fi" style={{width:"100%",marginBottom:6}} value={intentionInput} onChange={e=>setIntentionInput(e.target.value)} placeholder="¿Qué vas a trabajar hoy?..."/>
            <button className="btn-primary btn-sm" onClick={saveIntention}>[ GUARDAR INTENCIÓN ]</button>
            {intention&&<div className="int-disp" style={{marginTop:8}}>{intention}</div>}
          </div>
        </div>
        <div>
          <div className="sh">Historial de Sesiones</div>
          <div className="panel" style={{maxHeight:300,overflowY:"auto"}}>
            {!(state.sessionLog||[]).filter(s=>s.date===today).length
              ?<div style={{color:"var(--dim)",fontFamily:"monospace",fontSize:9,textAlign:"center",padding:20}}>Sin sesiones hoy...</div>
              :(state.sessionLog||[]).filter(s=>s.date===today).map((s,i)=>(
                <div key={i} style={{border:"1px solid var(--border)",background:"var(--surface2)",padding:"8px 10px",marginBottom:4,fontFamily:"monospace",fontSize:9}}>
                  <span style={{color:"var(--gold-dim)"}}>{s.time}</span> &nbsp; <span style={{color:"var(--green)"}}>◈ Sesión {s.dur} min</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    );
  };

  const renderWeekly = () => {
    const catCounts={};
    state.habits.forEach(h=>{ if(!catCounts[h.cat])catCounts[h.cat]=0; if(h.doneToday)catCounts[h.cat]++; });
    const maxCat=Math.max(1,...Object.values(catCounts));
    const weekXP=state.weeklyXP?.[wk]||0;
    const mkDays = (fn) => Array.from({length:7},(_,i)=>{ const d=new Date(),day=d.getDay(),diff=d.getDate()-day+(day===0?-6:1); d.setDate(diff+i); return d.toISOString().slice(0,10); });
    const weekDays=mkDays().filter(k=>state.dailyActivity?.[k]>0).length;
    const weekClosed=mkDays().filter(k=>state.daysClosed?.[k]).length;
    return (
      <div className="g2">
        <div>
          <div className="sh">Misiones Semanales</div>
          <div className="panel">
            {!weekMissions.length?<div style={{textAlign:"center",padding:20,fontFamily:"monospace",fontSize:9,color:"var(--dim)"}}>Sin misiones semanales.</div>
              :weekMissions.map(m=>(
                <div key={m.id} className={`wm ${m.done?"done":""}`}>
                  <div className="wm-hdr">
                    <div className="wm-name">{m.name}</div>
                    <div className="wm-xp">+{m.xp} XP</div>
                    <button className="btn-wm" onClick={()=>toggleWeeklyMission(m.id)}>{m.done?"✓":"COMPLETAR"}</button>
                  </div>
                  {m.desc&&<div className="wm-desc">{m.desc}</div>}
                </div>
              ))}
            <button className="btn-add" onClick={()=>setModal("weekly")}>+ [ NUEVA MISIÓN SEMANAL ]</button>
          </div>
        </div>
        <div>
          <div className="sh">Stats de esta semana</div>
          <div className="panel">
            <div className="g2" style={{gap:8}}>
              <div className="wk-stat"><div className="wk-sv">{weekClosed}</div><div className="wk-sl">Días cerrados</div></div>
              <div className="wk-stat"><div className="wk-sv">{weekXP}</div><div className="wk-sl">XP ganada</div></div>
              <div className="wk-stat"><div className="wk-sv">{weekDays}</div><div className="wk-sl">Días activos</div></div>
              <div className="wk-stat"><div className="wk-sv" style={{color:"var(--gold)"}}>{weekClosed>0?Math.round(weekDays/Math.min(weekClosed,5)*100):0}%</div><div className="wk-sl">Consistencia</div></div>
            </div>
            <div style={{marginTop:12}}>
              {CATS.map(({k,n})=>(
                <div key={k} className="cat-bar">
                  <span style={{width:70}}>{k} {n}</span>
                  <div className="cat-bar-wrap"><div className="cat-bar-fill" style={{width:`${((catCounts[k]||0)/maxCat)*100}%`}}/></div>
                  <span style={{color:"var(--gold-dim)",minWidth:20,textAlign:"right"}}>{catCounts[k]||0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDiary = () => (
    <div>
      <div className="sh">Diario de Producción</div>
      <div className="panel">
        <label className="fl">{new Date().toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})}</label>
        <textarea className="fi" style={{width:"100%",height:80,marginBottom:8}} value={diaryInput} onChange={e=>setDiaryInput(e.target.value)} placeholder="¿Qué probaste? ¿Qué sonó bien? ¿Qué explorar mañana?..."/>
        <button className="btn-primary btn-sm" onClick={saveDiary}>[ GUARDAR ENTRADA ]</button>
      </div>
      <div className="sh">Entradas anteriores</div>
      {!(state.diaryEntries||[]).length
        ?<div style={{textAlign:"center",padding:20,fontFamily:"monospace",fontSize:9,color:"var(--dim)"}}>Sin entradas aún.</div>
        :(state.diaryEntries||[]).map((e,i)=>(
          <div key={i} className="diary-entry">
            <div className="diary-dt">{new Date(e.date+"T12:00:00").toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} — {e.time}</div>
            <div className="diary-txt">{e.text}</div>
          </div>
        ))}
    </div>
  );

  const renderAchievements = () => {
    const unlocked=ACHIEVEMENTS_DEF.filter(d=>state.achievements?.[d.id]);
    const locked=ACHIEVEMENTS_DEF.filter(d=>!state.achievements?.[d.id]);
    return (
      <div>
        <div className="sh">Logros — {unlocked.length}/{ACHIEVEMENTS_DEF.length}</div>
        {[...unlocked,...locked].map(def=>{
          const ach=state.achievements?.[def.id];
          return (
            <div key={def.id} className={`ach ${ach?"unlocked":"locked"}`}>
              <div className="ach-icon">{def.icon}</div>
              <div className="ach-info">
                <div className="ach-name">{def.name}</div>
                <div className="ach-desc">{def.desc}</div>
                {ach&&<div className="ach-date">Desbloqueado: {new Date(ach.date+"T12:00:00").toLocaleDateString("es-ES",{day:"numeric",month:"short",year:"numeric"})}</div>}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderRoadmap = () => (
    <div>
      <div className="sh">Roadmap — Producción Techno en Ableton</div>
      {ROADMAP.map(p=>{
        const open=openPhases.has(p.phase);
        const checkedItems = state.roadmapChecked || {};
        const doneCount = p.items.filter((_,i) => checkedItems[`${p.phase}-${i}`]).length;
        return (
          <div key={p.phase} className={`rp ${p.status==="current"?"cur":""}`}>
            <div className="rp-hdr" onClick={()=>setOpenPhases(prev=>{ const s=new Set(prev); s.has(p.phase)?s.delete(p.phase):s.add(p.phase); return s; })}>
              <div className="rp-num">0{p.phase}</div>
              <div className="rp-title">{p.title}</div>
              <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:8,color:"var(--gold-dim)",marginRight:6}}>{doneCount}/{p.items.length}</div>
              <div className={`rp-status ${p.status==="current"?"rps-cur":p.status==="done"?"rps-done":"rps-pend"}`}>
                {p.status==="current"?"EN CURSO":p.status==="done"?"COMPLETADO":"PENDIENTE"}
              </div>
              <span className="rp-arrow">{open?"▲":"▼"}</span>
            </div>
            {open&&(
              <div className="rp-body">
                <div className="rp-dur">⏱ {p.duration}</div>
                {p.progress&&<div className="rp-prog">▶ {p.progress}</div>}
                {p.items.map((item,i)=>{
                  const key=`${p.phase}-${i}`;
                  const checked=!!checkedItems[key];
                  return (
                    <div key={i} className={`rp-item ${checked?"checked":""}`} onClick={()=>toggleRoadmapItem(p.phase,i)}>
                      <div className="rp-item-check">{checked?"✓":""}</div>
                      <span>{item}</span>
                    </div>
                  );
                })}
                <div className="rp-tip">💡 {p.tip}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderStats = () => {
    const catTotal={};
    state.habits.forEach(h=>{ catTotal[h.cat]=(catTotal[h.cat]||0)+1; });
    const maxV=Math.max(1,...Object.values(catTotal));
    return (
      <div>
        <div className="sh">Estadísticas Globales</div>
        <div className="g3">
          {[
            {v:state.xp,l:"XP Total",c:"var(--cyan)"},
            {v:state.totalCompleted||0,l:"Completadas",c:"var(--gold)"},
            {v:state.bestStreak||0,l:"Mejor Racha",c:"var(--green)"},
            {v:state.totalSessions||0,l:"Sesiones Pomodoro",c:"var(--purple)"},
            {v:state.totalPenaltyXP||0,l:"XP Penalizadas",c:"#ff8800"},
            {v:Object.keys(state.achievements||{}).length,l:"Logros",c:"var(--gold)"},
          ].map(({v,l,c})=>(
            <div key={l} className="panel" style={{textAlign:"center"}}>
              <div style={{fontFamily:"'Orbitron',monospace",fontSize:28,fontWeight:900,color:c,lineHeight:1}}>{v}</div>
              <div style={{fontSize:9,color:"var(--dim)",letterSpacing:2,marginTop:4,textTransform:"uppercase"}}>{l}</div>
            </div>
          ))}
        </div>
        <div className="sh">Distribución por categoría</div>
        <div className="panel">
          {CATS.map(({k,n})=>(
            <div key={k} className="cat-bar" style={{marginBottom:8}}>
              <span style={{width:80,fontFamily:"monospace",fontSize:9}}>{k} {n}</span>
              <div className="cat-bar-wrap" style={{height:6}}><div className="cat-bar-fill" style={{width:`${((catTotal[k]||0)/maxV)*100}%`,height:6}}/></div>
              <span style={{color:"var(--gold-dim)",minWidth:30,textAlign:"right",fontFamily:"monospace",fontSize:9}}>{catTotal[k]||0}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const today_penDay = isPenaltyDay(today);
  const pendingKeyForModal = state.habits.filter(h => h.penalizable && !h.doneToday);
  const totalPendingModal = pendingKeyForModal.reduce((s,h) => s+(h.penaltyXP||0),0);

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <div className="scanlines"/>
        {sysMsg&&(
          <div className="sysmsg">
            <div className="sysmsg-inner">
              <div className="sysmsg-type">{sysMsg.type==="warning"?"⚠ ADVERTENCIA DEL SISTEMA":"◈ EL SISTEMA RECONOCE TU PODER"}</div>
              <div className={`sysmsg-text ${sysMsg.type==="warning"?"warn":"cel"}`}>{sysMsg.msg}</div>
              <button className="sysmsg-close" onClick={()=>setSysMsg(null)}>[ ACEPTAR ]</button>
            </div>
          </div>
        )}
        {notif&&<div className={`notif ${notif.type}`}>{notif.msg}</div>}
        <div className="wrap">
          <div className="hdr">
            <div className="hdr-logo"><span>◈</span> HABIT PROTOCOL <span>◈</span></div>
            <div className="hdr-right">
              <div className={`day-badge ${penDay?"pen":freeDay?"free":""}`}>{getDayName()}</div>
              <div className="hdr-status"><span className="online">● ONLINE</span> &nbsp;|&nbsp; {new Date().toLocaleDateString("es-ES",{weekday:"short",day:"2-digit",month:"short"}).toUpperCase()}</div>
              <button className="btn-logout" onClick={()=>signOut(auth)}>SALIR</button>
            </div>
          </div>
          <div className="quote">
            <div className="q-author">— {q.author} —</div>
            <div className="q-text" style={{opacity:quoteFade?1:0}}>"{q.text}"</div>
            <div className="q-src">{q.src}</div>
          </div>
          <div className="pc">
            <div className="pc-inner">
              <div className="rank-hex" style={{color:rank.color,borderColor:rank.color+"55",boxShadow:`0 0 12px ${rank.glow}`}}>{rank.rank}</div>
              <div className="pc-info">
                <div className="pc-name">{user.displayName?.toUpperCase()||"CAZADOR"}</div>
                <div className="pc-title">Rango {rank.rank} — {rank.title}</div>
                <div className="xp-lbl"><span>EXP</span><span>{state.xp} XP | Nv.{level}: {state.xp%100}/100</span></div>
                <div className="xp-bar"><div className="xp-fill" style={{width:`${lvPct}%`}}/></div>
                <div className="pc-stats">
                  <div className="stat"><div className="stat-v" style={{color:"var(--cyan)"}}>{state.xp}</div><div className="stat-l">XP Total</div></div>
                  <div className="stat"><div className="stat-v">{state.totalCompleted||0}</div><div className="stat-l">Completadas</div></div>
                  <div className="stat"><div className="stat-v">{state.habits.length}</div><div className="stat-l">Misiones</div></div>
                  <div className="stat"><div className="stat-v">{state.bestStreak||0}</div><div className="stat-l">Mejor racha</div></div>
                </div>
              </div>
              <div className="lv-wrap">
                <div className="lv-num">{level}</div>
                <div className="lv-lbl">NIVEL</div>
              </div>
            </div>
          </div>
          <div className="tabs">
            {TABS.map((t,i)=>(
              <button key={t} className={`tab ${tab===TAB_KEYS[i]?"active":""}`} onClick={()=>setTab(TAB_KEYS[i])}>{t}</button>
            ))}
          </div>
          {tab==="missions"&&renderMissions()}
          {tab==="pomodoro"&&renderPomodoro()}
          {tab==="weekly"&&renderWeekly()}
          {tab==="diary"&&renderDiary()}
          {tab==="achievements"&&renderAchievements()}
          {tab==="roadmap"&&renderRoadmap()}
          {tab==="stats"&&renderStats()}
        </div>

        {/* MODAL CERRAR DÍA — doble confirmación */}
        {modal==="endday"&&(
          <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setModal(null)}>
            <div className="modal">
              <div className="modal-title">⚠ Confirmar cierre de día</div>
              {today_penDay && pendingKeyForModal.length > 0 ? (
                <div className="modal-warn">
                  ¡ATENCIÓN! Tienes misiones clave pendientes:<br/>
                  {pendingKeyForModal.map(h=>`• ${h.name} (-${h.penaltyXP} XP)`).join("\n")}<br/><br/>
                  Penalización total: <strong>-{totalPendingModal} XP</strong><br/><br/>
                  Podrás seguir marcando hábitos después de cerrar, pero las penalizaciones ya se aplicarán.
                </div>
              ) : (
                <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:10,color:"var(--dim)",marginBottom:12,lineHeight:1.7}}>
                  {dayClosed ? "El día ya fue cerrado. ¿Quieres volver a procesar el cierre?" : "¿Confirmas el cierre del día? Las penalizaciones se calcularán ahora. Podrás seguir marcando hábitos después."}
                </div>
              )}
              <div style={{display:"flex",gap:7,marginTop:4}}>
                <button className="btn-end" style={{flex:1,marginTop:0}} onClick={endDay}>[ CONFIRMAR CIERRE ]</button>
                <button className="btn-cancel" onClick={()=>setModal(null)}>CANCELAR</button>
              </div>
            </div>
          </div>
        )}

        {modal==="habit"&&(
          <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setModal(null)}>
            <div className="modal">
              <div className="modal-title">◈ Registrar Nueva Misión</div>
              <div className="fg"><label className="fl">Nombre</label><input className="fi" value={habitForm.name} onChange={e=>setHabitForm(p=>({...p,name:e.target.value}))} placeholder="Ej: Sesión en Ableton" maxLength={60} onKeyDown={e=>e.key==="Enter"&&addHabit()}/></div>
              <div className="fg"><label className="fl">Dificultad</label>
                <select className="fi" value={habitForm.rank} onChange={e=>setHabitForm(p=>({...p,rank:e.target.value}))}>
                  <option value="E">E — Hierro (5 XP)</option><option value="D">D — Bronce (15 XP)</option>
                  <option value="C">C — Plata (30 XP)</option><option value="B">B — Oro (60 XP)</option>
                  <option value="A">A — Diamante (100 XP)</option><option value="S">S — Sombra (200 XP)</option>
                </select></div>
              <div className="fg"><label className="fl">Categoría</label>
                <select className="fi" value={habitForm.cat} onChange={e=>setHabitForm(p=>({...p,cat:e.target.value}))}>
                  <option value="🎛">🎛 Producción Musical</option><option value="📚">📚 Aprendizaje</option>
                  <option value="🧠">🧠 Salud Mental</option><option value="⚔">⚔ Físico</option><option value="🌱">🌱 Bienestar</option>
                </select></div>
              <div className="fg"><label className="fl">¿Penalizable?</label>
                <select className="fi" value={habitForm.penalizable} onChange={e=>setHabitForm(p=>({...p,penalizable:e.target.value}))}>
                  <option value="0">No — Misión opcional</option><option value="1">Sí — Penalizar si no se completa</option>
                </select></div>
              <div style={{display:"flex",gap:7,marginTop:14}}>
                <button className="btn-primary" style={{flex:1}} onClick={addHabit}>[ CONFIRMAR ]</button>
                <button className="btn-cancel" onClick={()=>setModal(null)}>CANCELAR</button>
              </div>
            </div>
          </div>
        )}

        {modal==="weekly"&&(
          <div className="modal-bg" onClick={e=>e.target===e.currentTarget&&setModal(null)}>
            <div className="modal">
              <div className="modal-title">◈ Nueva Misión Semanal</div>
              <div className="fg"><label className="fl">Nombre</label><input className="fi" value={weeklyForm.name} onChange={e=>setWeeklyForm(p=>({...p,name:e.target.value}))} placeholder="Ej: Terminar un loop" maxLength={60}/></div>
              <div className="fg"><label className="fl">Descripción</label><input className="fi" value={weeklyForm.desc} onChange={e=>setWeeklyForm(p=>({...p,desc:e.target.value}))} placeholder="Detalle" maxLength={120}/></div>
              <div className="fg"><label className="fl">XP</label>
                <select className="fi" value={weeklyForm.xp} onChange={e=>setWeeklyForm(p=>({...p,xp:e.target.value}))}>
                  <option value="100">100 XP — Pequeña</option><option value="250">250 XP — Media</option>
                  <option value="500">500 XP — Grande</option><option value="1000">1000 XP — Épica</option>
                </select></div>
              <div style={{display:"flex",gap:7,marginTop:14}}>
                <button className="btn-primary" style={{flex:1}} onClick={addWeeklyMission}>[ CONFIRMAR ]</button>
                <button className="btn-cancel" onClick={()=>setModal(null)}>CANCELAR</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}