import {baseModel} from './fleet.js'
// Everything here runs locally. One-shot sounds share PCM buffers across all vehicles.
const TAU = Math.PI * 2;
const RATE = 24000;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const wave = cycles => Math.sin(TAU * cycles);
const pitch = semis => 2 ** (semis / 12);
const ui = new Set(['click', 'start', 'win', 'lose']);
const variation = new Set(['gun','rocket','explosion','hit','crash','rail','scatter','arc','flame']);
// Intake timbre, final drive ratio, exhaust brightness and engine load.
const powertrains=[
  [0,1.00,1.00,1.00],[0,.84,.83,1.11],[1,1.10,1.35,.95],
  [1,.93,1.21,.94],[2,1.32,1.3,1.05],[0,.71,.75,1.12],
  [3,1.04,1.68,.78],[4,.90,1.03,1.04]
];
const upshifts=[
  [10,19,31,44,54],
  [13,23,33,43,54,68],
  [10,18,27,36,47,59]
];

// Exact periodic phase curves keep the two sirens continuous through loops.
// The slow wail carries over distance, while the quick yelp cuts through traffic.
function* scannerBank(make,noise){
  for(const [name,seconds,hz,sweep,count] of [['wail',3,914,344,1],['yelp',2,1107,398,7]]){
    make(name,seconds,t=>{
      const step=t*count/seconds,turn=TAU*step
      const phase=t*hz-sweep*seconds/(TAU*count)*(Math.sin(turn)+.084*Math.sin(2*turn))
      const horn=wave(phase)+.36*wave(2*phase+.019)+.22*wave(3*phase)+.09*wave(5*phase)
      return (.68-.11*Math.cos(turn))*Math.tanh(horn*1.14)
    },true)
    yield
  }
  let low=0,mid=0
  make('rotor',2,t=>{
    low+=.032*(noise()-low);mid+=.16*(noise()-mid)
    const blade=t*18+.017*wave(1.5*t)
    const pulse=.5+.5*wave(blade),vortex=.52+.35*wave(blade*.5)
    const chop=wave(4*blade)+.55*wave(6*blade+.08)+.18*wave(9*blade)
    const air=4.2*low+.51*mid+.15*wave(575*t+.52*wave(3*t))
    return Math.tanh((.4+.21*vortex)*air+pulse*pulse*vortex*(air+.72*chop))
  },true)
  yield
  // A clipped, narrow-band dispatch channel. Each cue has its own call tones
  // and a short burst of carrier noise as the transmission drops.
  for(const [name,hz,answer,beats] of [
    ['heat',765,1198,5],['found',722,993,3],['lost',1094,655,2],
    ['roadblock',674,812,4],['cooldown',881,1316,1]
  ]){
    let hiss=0,body=0
    const end=.24+.118*beats
    make(name,end+.126,t=>{
      const n=noise()
      hiss+=.49*(n-hiss);body+=.073*(hiss-body)
      const band=hiss-body
      const gate=t<.045||t>end?Math.max(0,1-(t>end?t-end:t)*11):.09
      const click=t<.042?Math.exp(-t*66):t>end?Math.exp((end-t)*53):0
      const key=t-.058,slot=key% .086
      const chirp=key>0&&key<.17?wave(slot*(key<.086?hz:answer))*Math.min(1,slot*320,(.086-slot)*75):0
      const z=t-.24,syllable=Math.floor(z/.118),env=Math.sin(Math.PI*((z/.118)%1))
      const pitch=138*t+.53*wave(t*5)+.37*wave(t*3)
      const carrier=wave(5*pitch)+.77*wave((syllable%2?9:7)*pitch)+.38*wave(13*pitch)
      const air=z>0&&t<end?env*env*Math.tanh(carrier*.78+band*2.7):0
      return .8*Math.tanh(.51*chirp+.24*air+band*gate*1.25+click*(wave(223*t)+.17*wave(921*t)))
    })
    yield
  }
}

function* sampleBank(ctx, samples) {
  let seed = 43187;
  const noise = () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return seed / 2147483648;
  };
  function make(name, length, fn, loop = false) {
    const n = Math.round(length * RATE);
    const buffer = ctx.createBuffer(1, n, RATE), data = buffer.getChannelData(0);
    for (let i = 0; i < n; ++i) {
      data[i] = fn(i / RATE, i) * (loop ? 1 : Math.min(i / 14, 1, (n - i - 1) / 260));
    }
    samples[name] = buffer;
  }
  // Integrate an exponentially falling pitch, preserving phase on the way down.
  const drop = (t, low, range, decay) => wave(low * t + range * (1 - Math.exp(-t * decay)) / decay);
  // Filtered noise bands for the snap and the low, rolling tail of each impact.
  function impact(name, duration, bodyHz, body, snap, rumble, metal) {
    let mid = 0, low = 0, sub = 0;
    make(name, duration, t => {
      const w = noise(), u = t / duration;
      mid += .38 * (w - mid);
      low += .061 * (w - low);
      sub += .049 * (low - sub);
      const spark = (w - mid) * snap * Math.exp(-42 * u);
      const ring = metal * (wave(493 * t) + wave(843 * t) * .63 + wave(1683 * t) * .55) * Math.exp(-10 * u);
      const thud = body * drop(t, bodyHz, bodyHz * 4.8, 33 / duration) * Math.exp(-12 * u);
      const tail = rumble * ((mid - low) * Math.exp(-14 * u) +
        (low + sub * 4) * Math.exp(-5.4 * u) * (.79 + .21 * wave(19 * t)));
      return .87 * Math.tanh(spark + thud + ring + tail);
    });
  }
  impact('gun', .23, 88, 1.35, 2.4, 1.24, .12);
  yield;
  impact('explosion', 1.95, 41, 1.02, 1.8, 3.8, .045);
  yield;
  impact('hit', .24, 166, .78, 1.4, .67, .38);
  impact('crash', .81, 69, .94, 1.3, 1.75, .32);
  impact('gatling',.187,138,1.3,2.1,1.58,.22);
  impact('cluster',.45,98,1.38,.75,1.13,.19);
  impact('land',.55,48,1.44,.36,1.71,.095);
  impact('roll',.92,53,.86,.98,1.61,.3);
  impact('break',.57,128,.5,1.55,1.55,.29);
  yield;
  // Distinct attack envelopes, pitch curves and resonances for the garage arsenal.
  for(const [name,seconds,hz,sweep,decay,grit,tail] of [
    ['swarm',.61,132,278,25,.89,4.1],
    ['plasma',.96,163,1054,16,.21,4.5],
    ['laser',.53,467,1841,19,.063,9.1],
    ['drone',.298,554,515,31,.14,15],
    ['airstrike',1.18,343,756,2.11,.42,1.36],
    ['freeze',.95,978,431,3.8,.29,5.34],
    ['shockwave',1.29,42,158,13,.67,3.4],
    ['leech',.83,625,-535,3.67,.17,4.36]
  ]){
    let hiss=0,body=0
    make(name,seconds,t=>{
      hiss+=.38*(noise()-hiss);body+=.062*(hiss-body)
      const tone=drop(t,hz,sweep,decay)+.36*drop(t,hz*1.49,sweep*.96,decay*.88)
      const wobble=.73+.27*wave((name==='airstrike'?7:27)*t)
      const crack=drop(t,86,359,51)*Math.exp(-31*t)
      return .85*Math.tanh((.63*tone*wobble+(body*3+hiss)*grit)*Math.exp(-t*tail)+crack*.7)
    })
    yield;
  }
  yield;
  // Delayed pressure reflections and the two strokes of a sliding action.
  let low=0,mid=0;
  make('scatter',1.17,t=>{
    const n=noise();
    low+=.057*(n-low);mid+=.42*(n-mid);
    const thud=drop(t,61,267,39)*Math.exp(-14*t);
    let blast=(n*2.35+thud)*Math.exp(-84*t)+thud+(mid*2.7+low*4.8)*Math.exp(-6.9*t);
    if(t>.092)blast+=.93*mid*Math.exp(-19*(t-.092));
    for(let i=0;i<2;i++){
      const u=t-.268-i*.146;
      if(u>=0)blast+=(.44*n+.17*wave(425*u)+.18*drop(u,771,611,87))*Math.exp(-47*u);
    }
    return .94*Math.tanh(blast);
  });
  yield;
  make('rail',1.48,t=>{
    const n=noise(),x=Math.max(0,t-.021);
    const coil=.3*wave(504*t+36500*t*t)*Math.exp(-87*t);
    const crack=(n*2.35+1.23*drop(x,83,576,77))*Math.exp(-30*x);
    const tail=drop(x,496,2943,18)*.37+drop(x,221,1289,8)*.28;
    const ring=(wave(787*x)+.65*wave(791*x))*.115*Math.exp(-2.87*x);
    return .93*Math.tanh(coil+Math.min(1,x*1100)*(crack+(tail+.41*n)*Math.exp(-5.84*x)+ring));
  });
  yield;
  make('emp',1.84,t=>{
    mid+=.36*(noise()-mid);
    const sweep=drop(t,52,656,8.94)+.41*drop(t,107,1148,7.26);
    const bass=drop(t,43,173,39)*Math.exp(-4.84*t);
    const pulse=.59+.41*wave(t*10.8-2.38*t*t);
    const arc=(mid*.84+.095*wave(1817*t+3.1*wave(63*t)))*pulse;
    return .89*Math.tanh((1.21*bass+sweep*.55*Math.exp(-3.45*t)+arc*Math.exp(-2.32*t))*Math.min(1,t*110));
  });
  yield;
  // Several branching discharge cracks separated by brief gaps. A game tick
  // can deliver the whole chain, so it only needs one acoustic transient.
  let fizz=0,arcLow=0;
  make('arc',1.08,t=>{
    const n=noise();
    fizz+=.31*(n-fizz);
    arcLow+=.064*(fizz-arcLow);
    let snap=0;
    for(let i=0;i<3;i++){
      const x=t-i*(.051+.006*i);
      if(x<0)break;
      const envelope=Math.min(1,x*2600)*Math.exp(-x*39)/(1+.42*i);
      const fracture=(n-fizz)*1.24+fizz*.96+arcLow*1.35;
      snap+=envelope*(fracture+.61*drop(x,212,1822+i*490,78));
    }
    const gate=Math.max(0,wave(59*t+.36*wave(31*t)));
    const hiss=(fizz-arcLow)*(.47+1.23*gate)*Math.exp(-6.3*t);
    const hum=wave(119*t+.21*wave(56*t))+.42*wave(477*t+.17*wave(82*t));
    const tail=(.21*hum+.14*drop(t,320,714,7.2))*Math.exp(-4.3*t);
    return .86*Math.tanh(1.23*snap+hiss+tail+.85*drop(t,69,298,54)*Math.exp(-19.1*t));
  });
  yield;
  // Valve strike, a bass pressure wave, a turbulent jet of air, then embers.
  let airLow=0,airMid=0,airSub=0,crackle=0,windForce=0;
  make('flame',1.34,t=>{
    const n=noise();
    airMid+=(.23+.14*Math.exp(-4.2*t))*(n-airMid);
    airLow+=.047*(airMid-airLow);
    airSub+=.013*(airLow-airSub);
    windForce+=.0031*(noise()-windForce);
    if(noise()>.997)crackle=1;
    crackle*=.939;
    const valve=(n-airMid)*Math.exp(-103*t);
    const wavefront=drop(t,54,184,30)*Math.exp(-11.7*t);
    const flame=Math.min(1,t*51)*Math.exp(-Math.max(0,t-.126)*4.85);
    const rumble=airLow*3.48+airSub*4.68+(airMid-airLow)*.88;
    const hiss=(n-airMid)*.121+(airMid-airLow)*crackle*1.76;
    const surge=clamp(1.06+windForce*7+.105*wave(32*t),.55,1.38);
    return .87*Math.tanh(valve+wavefront*.82+flame*surge*(rumble+hiss));
  });
  yield;
  make('shift',.294,t=>{
    const n=noise();mid+=.41*(n-mid);
    return .59*drop(t,84,219,47)*Math.exp(-46*t)+(mid-n)*Math.min(1,t*56)*Math.exp(-18*t);
  });
  impact('kick', .37, 52, 1.55, .4, .12, 0);
  impact('snare', .24, 183, .6, .9, .66, .036);
  let windy = 0;
  make('rocket', 1.14, t => {
    windy += (.45 / (1 + t * 9)) * (noise() - windy);
    const launch = drop(t, 56, 240, 32) * Math.exp(-13 * t);
    return Math.tanh(launch + (windy * 3.4 + .21 * drop(t, 180, 810, 4)) *
      Math.min(1, t * 30) * Math.exp(-2.95 * t));
  });
  make('mine', .6, t => Math.exp(-21*t) * (.65 * drop(t, 91, 292, 63) + .43 * noise()) +
    (t > .13 ? .38 * wave(1060 * (t - .13)) * Math.exp(-23 * (t - .13)) : 0));
  yield;
  function chime(name, base, steps, interval, decay, volume) {
    make(name, steps.length * interval + 5 / decay, t => {
      let sum = 0;
      for (let i = 0; i < steps.length; ++i) {
        const x = t - i * interval;
        if (x < 0) break;
        const p = x * base * pitch(steps[i]);
        sum += (wave(p) + .23 * wave(2.003 * p) + .13 * wave(3 * p)) *
          Math.exp(-x * decay) * Math.min(1, 540 * x);
      }
      return sum * volume;
    });
  }
  chime('pickup', 493.88, [0, 7, 12], .054, 11, .38);
  chime('lock', 1220, [0, 0], .089, 33, .29);
  chime('click', 770, [0], .015, 69, .32);
  chime('start', 146.83, [0, 12, 19, 24], .07, 8, .35);
  chime('smart',534,[0,12,7],.07,21,.29);
  chime('barrier',176,[0,7,12,19],.047,6.8,.34);
  chime('flag',392,[0,4,12],.069,8,.35);
  chime('capture',294,[0,7,11,14,19],.081,6,.35);
  chime('goal',330,[0,5,12],.066,7,.35);
  chime('escape',349.23,[0,7,12,16,19],.071,5,.36)
  chime('busted',220,[0,-5,-12],.154,4,.46)
  chime('arrest',516,[0,5],.083,14,.32)
  impact('spikes',.55,106,.71,2.1,1.34,.42)
  yield;
  chime('win', 293.66, [0, 4, 7, 12, 7, 16, 19], .125, 4, .32);
  yield;
  chime('lose', 220, [0, -3, -5, -12], .22, 3, .37);
  yield;

  // Sixteen two-revolution cycles at 960 RPM. Uneven pulses simulate two exhaust banks.
  const pulse = [1, .53, .9, .74, .6, .93, .61, .8];
  make('motor', 2, t => {
    const p = 64 * t + .055 * wave(3 * t) + .026 * wave(9.5 * t);
    const u = p % 1;
    const pop = Math.sin(Math.PI * u) * Math.exp(-3.2 * u) *
      (1.1 + .68 * wave(2.6 * u) + .46 * wave(5.3 * u) + noise() * .22);
    return .44 * wave(p) + .25 * wave(.5 * p) + .18 * wave(2 * p) +
      pulse[Math.floor(p) & 7] * pop - .16;
  }, true);
  make('air', 2, () => noise(), true);
  yield;
  // A smoother inline six and a short, uneven, flat-four exhaust pulse.
  for(let family=1;family<=2;family++){
    const count=family===1?6:4,rate=count*10;
    make('engine'+family,1,t=>{
      const p=rate*t+.029*wave(t*3)+.014*wave(t*17);
      const phase=p%1;
      const firing=(family===1?.83:[1,.62,.91,.68][Math.floor(p)&3]);
      const exhaust=wave(p)+.47*wave(2*p)+.24*wave(3*p)+.13*wave(4*p);
      const intake=(noise()*.36+wave(5*p)*.41)*Math.exp(-5*phase)*Math.sin(phase*Math.PI);
      return Math.tanh(firing*(exhaust*.59+intake)+.19*wave(p/2));
    },true);
    yield;
  }
  // The superbike's four cylinders fire twice per revolution. The loop is
  // exactly fifty turns at 3000 RPM, with a bright intake and chain whine.
  make('engine3',1,t=>{
    const p=t*100+.013*wave(3*t)+.019*wave(13*t);
    const cycle=p%1;
    const pressure=.46*wave(p)+.255*wave(2*p)+.19*wave(3*p)+.097*wave(4*p);
    const intake=Math.sin(Math.PI*cycle)*Math.exp(-3.72*cycle)*
      (.61*wave(5*p)+.41*wave(7*p)+noise()*.36);
    const whine=.086*wave(2.5*p)+.049*wave(4.5*p+.08*wave(4*t));
    return Math.tanh(pressure+intake+whine+.116*wave(.5*p));
  },true);
  yield;
  // The adventure bike's parallel twin alternates 270 and 450 degree
  // ignition intervals. Each pressure pulse has a brief resonant tail.
  const twinPulse=x=>{
    const valve=Math.sin(Math.PI*x)*Math.exp(-8.1*x);
    return valve*(4.42*wave(4*x)+2.7*wave(7*x)+1.62*wave(11*x)+.81*noise());
  };
  make('engine4',1,t=>{
    const crank=t*21+.015*wave(3*t)+.007*wave(11*t);
    const pulses=twinPulse(crank%1)+.9*twinPulse((crank+.625)%1);
    return .94*Math.tanh(pulses+.34*wave(2*crank)+.27*wave(3*crank)+.098*wave(6*crank));
  },true);
  yield;
  make('rubber',1,t=>{
    const p=t*750+1.4*wave(t*11)+.53*wave(t*21);
    return .52*wave(p)+.32*wave(p*1.52)+.18*wave(p*2)+noise()*.24;
  },true);
  yield;
  let hat = 0;
  make('hat', .35, t => {
    const n = noise(); hat += .82 * (n - hat);
    return (n - hat) * Math.exp(-19 * t);
  });

  // A detuned power chord, asymmetric overdrive, then a short cabinet echo.
  let cabinet = 0, dc = 0;
  const line = new Float32Array(1583);
  make('chord', 1.6, (t, i) => {
    const p = 73.416 * t + .012 * Math.sin(t * 27);
    const strings = wave(p) + .72 * wave(1.498 * p) + .43 * wave(2.007 * p) +
      .31 * wave(2.995 * p) + .15 * wave(4.01 * p) + noise() * .14 * Math.exp(-44 * t);
    const grit = Math.tanh(3.2 * strings + .18);
    cabinet += .38 * (grit - cabinet); dc += .022 * (cabinet - dc);
    const out = (cabinet - dc) * Math.min(1, t * 370) * Math.exp(-2.75 * t);
    const j = i % line.length, delayed = line[j];
    line[j] = out;
    return out * .75 + delayed * .25;
  });
  make('bass', .86, t => {
    const p = t * 36.708;
    return Math.tanh(1.65 * wave(p) + .58 * wave(2*p) + .2 * wave(3*p)) * Math.exp(-5.2*t);
  });
  yield
  yield* scannerBank(make,noise)
}

const riff = [
  0, 0, null, 3, 0, null, 5, 3, 0, 0, null, 7, null, 5, 3, null,
  0, 0, null, 3, 0, null, 5, 7, 10, null, 10, 7, null, 5, 3, 5
];
const limits = {gun:.045,explosion:.068,hit:.065,crash:.18,lock:.3,rocket:.07,scatter:.082,emp:.26,rail:.12,shift:.19,arc:.135,flame:.19,
 gatling:.052,cluster:.28,drone:.12,airstrike:.43,break:.13,land:.19,smart:.22,shockwave:.21};
Object.assign(limits,{heat:2.1,found:2.7,lost:3.1,cooldown:3.4,roadblock:2.5,arrest:.34,spikes:.28})
const levels={gun:.48,explosion:.92,scatter:.92,rail:.82,emp:.82,arc:.91,flame:.82,
 heat:.48,found:.37,lost:.35,cooldown:.37,roadblock:.45,arrest:.43,spikes:.66};

export class GameAudio {
  constructor() {
    this.enabled = true;
    this.muted = this.paused = this.playing = false;
    this.last = Object.create(null);
    this.voices = 0;
    this.gear = 0;
    this.next = 0;
    this.buffers = Object.create(null);
    // Warm up short batches in idle time without opening an audio device.
    if (globalThis.requestIdleCallback && globalThis.AudioBuffer) {
      this.generator = sampleBank({
        createBuffer: (numberOfChannels, length, sampleRate) =>
          new AudioBuffer({numberOfChannels, length, sampleRate})
      }, this.buffers);
      const warm = deadline => {
        if (this.ctx || !this.generator) return;
        try {
          do {
            if (this.generator.next().done) return;
          } while (deadline.timeRemaining() > 5);
          requestIdleCallback(warm);
        } catch { this.generator = null; }
      };
      requestIdleCallback(warm);
    }
  }

  unlock() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      try { this.init(new Context()); }
      catch { this.ctx?.close().catch(() => {}); this.ctx = null; return; }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  init(ctx) {
    this.ctx = ctx;
    const gain = (to, initial) => {
      const g = ctx.createGain(); g.gain.value = initial; g.connect(to); return g;
    };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 9; comp.ratio.value = 5;
    comp.attack.value = .002; comp.release.value = .143;
    comp.connect(ctx.destination);
    this.master = gain(comp, this.muted ? 0 : .82);
    this.world = gain(this.master, this.paused ? 0 : .86);
    this.amp = gain(this.world, 0);
    this.track = gain(this.world, 0);
    const bank = this.generator || sampleBank(ctx, this.buffers);
    while (!bank.next().done) { /* finish any pending samples before playback */ }
    this.generator = null;
    const loop = (sound, type, hz, q, rate, stereo=false) => {
      const source = ctx.createBufferSource(), tone = ctx.createBiquadFilter();
      source.buffer = this.buffers[sound]; source.loop = true; source.playbackRate.value = rate;
      tone.type = type; tone.frequency.value = hz; tone.Q.value = q;
      const pan=stereo&&ctx.createStereoPanner?ctx.createStereoPanner():null
      if(pan)pan.connect(this.amp)
      const output = gain(pan||this.amp, 0);
      source.connect(tone); tone.connect(output); source.start();
      return {rate: source.playbackRate, hz: tone.frequency, gain: output.gain,pan:pan?.pan};
    };
    this.motor = loop('motor', 'lowpass', 480, .5, 1);
    this.engines=[this.motor,loop('engine1','lowpass',690,.55,1),loop('engine2','lowpass',610,.56,1),
      loop('engine3','lowpass',960,.56,.52),loop('engine4','lowpass',670,.62,.56)];
    this.rubber=loop('rubber','lowpass',1680,.7,1);
    this.weatherBed=loop('air','bandpass',1170,.75,.73);
    this.cutUntil=0;
    this.road = loop('air', 'lowpass', 400, .74, .81);
    this.skid = loop('air', 'bandpass', 1050, 5, 1.14);
    this.jet = loop('air', 'bandpass', 325, 1.11, 1);
    this.createChase=()=>[loop('wail','lowpass',1600,.6,1,true),
      loop('yelp','lowpass',1800,.57,.97,true),loop('rotor','lowpass',860,.62,1,true)]
    this.arrestCue=0
  }
  smooth(param, value, duration = .032) {
    param.setTargetAtTime(value, this.ctx.currentTime, duration);
  }
  mute(v) {
    this.muted = !!v;
    if (this.ctx) this.smooth(this.master.gain, v ? 0 : .82, .012);
  }
  pause(v) {
    this.paused = !!v;
    if(v)this.silenceChase()
    if (this.ctx) this.smooth(this.world.gain, v ? 0 : .86, .016);
  }
  music(v) {
    this.enabled = !!v;
    if (this.ctx) this.mixMusic();
  }
  mixMusic() {
    this.smooth(this.track.gain, this.playing && this.enabled ? .22 : 0, .084);
  }
  trigger(name, dest, level, pan, rate, at) {
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = this.buffers[name]; src.playbackRate.value = rate;
    g.gain.value = level;
    src.connect(g);
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(dest);
    } else g.connect(dest);
    ++this.voices;
    src.onended = () => --this.voices;
    src.start(at);
  }
  play(name, volume = 1, pan = 0) {
    if (!this.ctx || !this.buffers[name] || this.muted || volume <= .003) return;
    const menu = ui.has(name), time = this.ctx.currentTime;
    if ((!menu && (this.paused || this.voices >= 42)) ||
        time - this.last[name] < (limits[name] || .025)) return;
    this.last[name] = time;
    const level = levels[name]??.66;
    const rate = variation.has(name) ? .91 + .18 * Math.random() : 1;
    this.trigger(name, menu ? this.master : this.world, clamp(volume) * level, pan, rate, time);
  }
  score(now) {
    if (this.next < now) this.next = now + .01;
    while (this.next < now + .16) {
      const i = this.beat % 32, k = i % 8;
      const note = (name, level, pan = 0, rate = 1) =>
        this.trigger(name, this.track, level, pan, rate, this.next);
      const fret = riff[i];
      if (fret !== null) {
        note('bass', .55, 0, pitch(fret));
        note('chord', k % 2 ? .31 : .44, k % 2 ? .29 : -.32, pitch(fret));
      }
      if (k === 0 || k === 4 || (k === 3 && i > 8)) note('kick', .93);
      if (k === 2 || k === 6 || (i === 31 && this.beat % 64 === 63)) note('snare', .73, .11);
      note('hat', k % 2 ? .36 : .22, -.43, k === 7 ? .79 : 1.43);
      this.next += 30 / 114;
      ++this.beat;
    }
  }
  silenceChase(){
    if(!this.chasing)return
    this.chasing=false
    for(const channel of this.sirens)this.smooth(channel.gain,0,.026)
    this.arrestCue=0
  }
  pursuit(b,p,now){
    if(b?.mode!==7||!p||!p.hp||p.busted||b.end||b.chase==='escaped'||b.chase==='busted'){
      this.silenceChase();return
    }
    if(!this.sirens)this.sirens=this.createChase()
    this.chasing=true
    const [wail,yelp,rotor]=this.sirens
    const heat=b.heat||1,near=Math.sin(p.yaw),forward=Math.cos(p.yaw)
    let closest=null,next=null,d=Infinity,d2=Infinity
    for(const u of b.units){
      if(!u.police||!u.hp)continue
      const dist=Math.hypot(u.x-p.x,u.z-p.z)
      if(dist<d){next=closest;d2=d;closest=u;d=dist}
      else if(dist<d2){next=u;d2=dist}
    }
    const spatial=(channel,u,dist,level)=>{
      if(!u||dist>140){this.smooth(channel.gain,0,.28);return}
      const x=u.x-p.x,z=u.z-p.z,len=Math.max(2,dist)
      const pan=(x*forward-z*near)/len
      const closing=((p.vx-u.vx)*x+(p.vz-u.vz)*z)/len
      const gain=level*clamp((132-dist)/114)/(1+dist*.034)
      const sight=p.hidden?.22:p.spotted===false?.53:1
      if(channel.pan)this.smooth(channel.pan,.74*pan,.065)
      this.smooth(channel.gain,gain*sight,.108)
      this.smooth(channel.rate,1+clamp((closing||0)/343,-.12,.13)+(u.i%3-1)*.025,.074)
      this.smooth(channel.hz,520+clamp(1-dist/96)*2890*sight,.147)
    }
    spatial(wail,closest,d,.126+.009*heat)
    spatial(yelp,next,d2,.046+.008*heat)
    const air=heat>=4&&b.chase==='pursuit'&&!p.hidden
    this.smooth(rotor.gain,air?.165+.022*wave(now*.17):0,.45)
    this.smooth(rotor.hz,720+144*wave(now*.24),.2)
    if(rotor.pan)this.smooth(rotor.pan,.55*wave(now*.098),.16)
    if(p.arrest>.08&&now>=this.arrestCue){
      this.play('arrest',.78)
      this.arrestCue=now+.78-.4*p.arrest
    }
  }
  update(dt, {speed=0, throttle=0, skid=0, boost=false, hp=1, playing=false,type=0,weather=0,kit,battle,listener}={}) {
    if (!this.ctx) return;
    if (this.playing !== !!playing) {
      this.playing = !!playing;
      this.smooth(this.amp.gain, playing ? 1 : 0);
      this.mixMusic();
      this.gear = this.beat = this.next = 0;
    }
    if (!playing || this.paused || this.muted){this.silenceChase();return}
    const now = this.ctx.currentTime;
    this.pursuit(battle,listener||battle?.p,now)
    if (this.enabled) this.score(now);
    const v = Math.abs(speed), a = clamp(Math.abs(throttle)), slide = clamp(skid);
    const [family,ratio,brightness,gain]=powertrains[baseModel(type)]||powertrains[0];
    const tuning=1+(kit?.engine||0)*.023
    const breathing=1+(kit?.exhaust||0)*.077
    if(this.motor!==this.engines[family]){
      this.smooth(this.motor.gain,0,.065);
      this.motor=this.engines[family];
    }
    const wet=weather===1,snow=weather===3,bike=family>=3,sport=family===3;
    const limits=upshifts[sport?1:bike?2:0];
    this.gear=Math.min(this.gear,limits.length-1);
    const previous=this.gear;
    while(this.gear<limits.length-1&&v>limits[this.gear])++this.gear;
    while(this.gear>0&&v<limits[this.gear-1]-2)--this.gear;
    if(this.gear>previous&&a>.27){
      this.cutUntil=now+(sport?.059:bike?.091:.096);
      this.play('shift',bike?.36:.29+.12*family);
    }
    const rev=clamp(v/limits[this.gear]);
    const rough = hp < .22 ? .07 * wave(now * 5.2) : .014 * wave(now * 3.1);
    const load=now<this.cutUntil?.5:1;
    const rpm=bike?.53+(sport?3.13:2.86)*rev+.38*a:.92+2.72*rev+.48*a;
    const limiter=bike&&rev>.98&&a>.78?.12*wave(now*21):0;
    this.smooth(this.motor.rate,tuning*ratio*(rpm+rough+(boost?.44:0)),sport?.046:bike?.066:.082);
    this.smooth(this.motor.hz,breathing*brightness*(420+1040*rev+690*a)*load);
    this.smooth(this.motor.gain,gain*(load+limiter)*(.155+.107*a+.04*rev),bike?.023:.035);
    this.smooth(this.road.hz,215+v*(wet?26:snow?6:11));
    this.smooth(this.road.gain,(wet?.54:snow?.33:.46)*clamp(v/48)*(bike?.75:1),.12);
    this.smooth(this.weatherBed.hz,wet?1800:242+40*wave(now*.22),.28);
    this.smooth(this.weatherBed.gain,wet?.117+.16*clamp(v/56):snow?.3+.06*wave(now*.19):0,.14);
    this.smooth(this.rubber.rate,(bike?1.06:.83)+slide*.28+.034*wave(now*13));
    this.smooth(this.rubber.gain,(wet?.049:snow?.026:.09)*slide*slide*(bike?.69:1),.061);
    this.smooth(this.skid.hz, 930 + slide * 315 + 61 * wave(now * 8));
    this.smooth(this.skid.gain,(wet?.62:snow?.38:.81)*slide,.048);
    this.smooth(this.jet.hz,boost?(bike?1550:1120):bike?315+v*9:240,.23);
    this.smooth(this.jet.gain,boost?(bike?.72:.97):bike?.24*clamp(v/56):0,boost?.051:.098);
  }
}
