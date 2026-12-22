// Pañchāṅga for Sankalp — computed on the phone with astronomy-engine (MIT), no network needed.
// Ported from the Sādhana app's engine (Lahiri ayanāṁśa, Amānta months), with the traditional
// weekday Dur muhūrta table (Tuesday has a night slot), Brahma muhūrta, sandhyās and the year name.
(function () {
  const A = window.Astronomy;
  const DEG = 360, norm = (x) => ((x % DEG) + DEG) % DEG;
  const TITHI = ['Pratipadā', 'Dvitīyā', 'Tṛtīyā', 'Chaturthī', 'Pañchamī', 'Ṣaṣṭhī', 'Saptamī', 'Aṣṭamī', 'Navamī', 'Daśamī', 'Ekādaśī', 'Dvādaśī', 'Trayodaśī', 'Chaturdaśī'];
  const NAK = ['Aśvinī', 'Bharaṇī', 'Kṛttikā', 'Rohiṇī', 'Mṛgaśira', 'Ārdrā', 'Punarvasu', 'Puṣya', 'Āśleṣā', 'Maghā', 'Pūrva Phalgunī', 'Uttara Phalgunī', 'Hasta', 'Chitrā', 'Svātī', 'Viśākhā', 'Anurādhā', 'Jyeṣṭhā', 'Mūla', 'Pūrvāṣāḍhā', 'Uttarāṣāḍhā', 'Śravaṇa', 'Dhaniṣṭhā', 'Śatabhiṣā', 'Pūrva Bhādrapadā', 'Uttara Bhādrapadā', 'Revatī'];
  const YOGA = ['Viṣkambha', 'Prīti', 'Āyuṣmān', 'Saubhāgya', 'Śobhana', 'Atigaṇḍa', 'Sukarma', 'Dhṛti', 'Śūla', 'Gaṇḍa', 'Vṛddhi', 'Dhruva', 'Vyāghāta', 'Harṣaṇa', 'Vajra', 'Siddhi', 'Vyatīpāta', 'Varīyān', 'Parigha', 'Śiva', 'Siddha', 'Sādhya', 'Śubha', 'Śukla', 'Brahma', 'Aindra', 'Vaidhṛti'];
  const KMOV = ['Bava', 'Bālava', 'Kaulava', 'Taitila', 'Garija', 'Vaṇija', 'Viṣṭi'], KFIX = ['Śakuni', 'Chatuṣpada', 'Nāga', 'Kiṃstughna'];
  const MASA = ['Vaiśākha', 'Jyeṣṭha', 'Āṣāḍha', 'Śrāvaṇa', 'Bhādrapada', 'Āśvina', 'Kārtika', 'Mārgaśīrṣa', 'Pauṣa', 'Māgha', 'Phālguna', 'Chaitra'];
  const SAMV = ['Prabhava', 'Vibhava', 'Śukla', 'Pramoduta', 'Prajotpatti', 'Āṅgīrasa', 'Śrīmukha', 'Bhāva', 'Yuva', 'Dhātu', 'Īśvara', 'Bahudhānya', 'Pramāthi', 'Vikrama', 'Vṛṣa', 'Chitrabhānu', 'Svabhānu', 'Tāraṇa', 'Pārthiva', 'Vyaya', 'Sarvajit', 'Sarvadhāri', 'Virodhi', 'Vikṛti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi', 'Hevilambi', 'Vilambi', 'Vikāri', 'Śārvari', 'Plava', 'Śubhakṛt', 'Śobhakṛt', 'Krodhi', 'Viśvāvasu', 'Parābhava', 'Plavaṅga', 'Kīlaka', 'Saumya', 'Sādhāraṇa', 'Virodhikṛt', 'Paridhāvi', 'Pramādīcha', 'Ānanda', 'Rākṣasa', 'Nala', 'Piṅgala', 'Kālayukti', 'Siddhārthi', 'Raudri', 'Durmati', 'Dundubhi', 'Rudhirodgāri', 'Raktākṣi', 'Krodhana', 'Akṣaya'];
  const SAMV_TE = ['ప్రభవ', 'విభవ', 'శుక్ల', 'ప్రమోదూత', 'ప్రజోత్పత్తి', 'ఆంగీరస', 'శ్రీముఖ', 'భావ', 'యువ', 'ధాత', 'ఈశ్వర', 'బహుధాన్య', 'ప్రమాథి', 'విక్రమ', 'వృష', 'చిత్రభాను', 'స్వభాను', 'తారణ', 'పార్థివ', 'వ్యయ', 'సర్వజిత్', 'సర్వధారి', 'విరోధి', 'వికృతి', 'ఖర', 'నందన', 'విజయ', 'జయ', 'మన్మథ', 'దుర్ముఖి', 'హేవిళంబి', 'విళంబి', 'వికారి', 'శార్వరి', 'ప్లవ', 'శుభకృత్', 'శోభకృత్', 'క్రోధి', 'విశ్వావసు', 'పరాభవ', 'ప్లవంగ', 'కీలక', 'సౌమ్య', 'సాధారణ', 'విరోధికృత్', 'పరిధావి', 'ప్రమాదీచ', 'ఆనంద', 'రాక్షస', 'నల', 'పింగళ', 'కాళయుక్తి', 'సిద్ధార్థి', 'రౌద్రి', 'దుర్మతి', 'దుందుభి', 'రుధిరోద్గారి', 'రక్తాక్షి', 'క్రోధన', 'అక్షయ'];
  const TARA = [['Janma', 'Mixed', 'mix'], ['Sampat', 'Good', 'ok'], ['Vipat', 'Avoid', 'bad'], ['Kṣema', 'Good', 'ok'], ['Pratyari', 'Avoid', 'bad'], ['Sādhaka', 'Good', 'ok'], ['Vadha', 'Avoid', 'bad'], ['Mitra', 'Good', 'ok'], ['Parama Mitra', 'Best', 'ok']];
  const RAHU = [7, 1, 6, 4, 5, 3, 2], YAMA = [4, 3, 2, 1, 0, 6, 5], GULI = [6, 5, 4, 3, 2, 1, 0];
  // Dur muhūrta: [day muhūrta slots (0-based of 15)], [night slots] — Sun 14th; Mon 9th & 12th; Tue 4th + night 7th;
  // Wed 8th; Thu 6th & 12th; Fri 4th & 9th; Sat 1st & 2nd
  const DUR = [[[13], []], [[8, 11], []], [[3], [6]], [[7], []], [[5, 11], []], [[3, 8], []], [[0, 1], []]];

  function ayan(d) { const y = d.getUTCFullYear() + (d.getUTCMonth() + 0.5) / 12; return 23.85 + (50.29 / 3600) * (y - 2000); }
  const sunSid = (d) => norm(A.SunPosition(d).elon - ayan(d));
  const moonSid = (d) => norm(A.EclipticGeoMoon(d).lon - ayan(d));
  const elong = (d) => norm(A.EclipticGeoMoon(d).lon - A.SunPosition(d).elon);
  function cross(from, target, f, dir = 1, step = 15) {
    let t0 = from, v0 = norm(f(t0) - target);
    for (let i = 0; i < 3500; i++) {
      const t1 = new Date(t0.getTime() + dir * step * 6e4), v1 = norm(f(t1) - target);
      if (dir > 0 ? v1 < v0 : v1 > v0) {
        let lo = dir > 0 ? t0 : t1, hi = dir > 0 ? t1 : t0;
        for (let b = 0; b < 22; b++) { const m = new Date((lo.getTime() + hi.getTime()) / 2); if (norm(f(m) - target) > 180) lo = m; else hi = m; }
        return hi;
      }
      t0 = t1; v0 = v1;
    }
    return new Date(from.getTime() + dir * 30 * 864e5);
  }
  function riseSet(obs, day) {
    const mid = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const r = A.SearchRiseSet(A.Body.Sun, obs, +1, mid, 1), s = A.SearchRiseSet(A.Body.Sun, obs, -1, r ? r.date : mid, 1);
    return { rise: r ? r.date : new Date(mid.getTime() + 6.5 * 36e5), set: s ? s.date : new Date(mid.getTime() + 18 * 36e5) };
  }
  const win = (a, b) => ({ start: new Date(a), end: new Date(b) });

  function compute(now, loc, janmaIdx) {
    const obs = new A.Observer(loc.lat, loc.lon, 0);
    const today = riseSet(obs, now), tom = riseSet(obs, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const yest = riseSet(obs, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const rise = today.rise.getTime(), set = today.set.getTime(), day = set - rise, wd = now.getDay();
    const nightM = (tom.rise.getTime() - set) / 15, dayM = day / 15, oct = day / 8;
    // the tithi etc. shown are the ones running now
    const e = elong(now), ti = Math.floor(e / 12), paksha = ti < 15 ? 'Śukla Pakṣa' : 'Kṛṣṇa Pakṣa', tp = ti % 15;
    const tithi = { name: tp === 14 ? (ti < 15 ? 'Pūrṇimā' : 'Amāvāsyā') : TITHI[tp], end: cross(now, (ti + 1) * 12, elong) };
    const ni = Math.floor(moonSid(now) / (DEG / 27)), nak = { name: NAK[ni], idx: ni, end: cross(now, (ni + 1) * (DEG / 27), moonSid) };
    const ys = (d) => norm(sunSid(d) + moonSid(d)), yi = Math.floor(ys(now) / (DEG / 27));
    const yoga = { name: YOGA[yi], end: cross(now, (yi + 1) * (DEG / 27), ys) };
    const ki = Math.floor(e / 6), karana = { name: ki === 0 ? KFIX[3] : ki >= 57 ? KFIX[ki - 57] : KMOV[(ki - 1) % 7], end: cross(now, (ki + 1) * 6, elong) };
    const amav = cross(now, 0, elong, -1), masa = MASA[Math.floor(sunSid(amav) / 30) % 12];
    // Śaka year turns at Ugādi (Chaitra śukla pratipadā)
    const mi = MASA.indexOf(masa), early = now.getMonth() <= 3 && (mi >= 8 && mi <= 10);
    const shaka = now.getFullYear() - (early ? 79 : 78), si = (((shaka + 11) % 60) + 60) % 60;
    // Brahma muhūrta: the two muhūrtas (of the night's 15) before sunrise. Show the next one.
    const nextRise = now.getTime() < rise ? rise : tom.rise.getTime();
    const prevSet = now.getTime() < rise ? yest.set.getTime() : set;
    const nm = (nextRise - prevSet) / 15;
    const brahma = win(nextRise - 2 * nm, nextRise - nm), pratah = win(nextRise - 1.5 * nm, nextRise);
    const sayam = win(set, set + 1.5 * nightM);
    const dur = DUR[wd][0].map((k) => win(rise + k * dayM, rise + (k + 1) * dayM)).concat(DUR[wd][1].map((k) => win(set + k * nightM, set + (k + 1) * nightM)));
    let tara = null;
    if (janmaIdx >= 0) { const c = (((ni - janmaIdx) % 9) + 9) % 9; tara = { n: c + 1, name: TARA[c][0], tag: TARA[c][1], tone: TARA[c][2], from: NAK[janmaIdx], next: TARA[(c + 1) % 9][0] }; }
    return {
      loc, now, masa, paksha, tithi, nak, yoga, karana, tara,
      year: { name: SAMV[si], te: SAMV_TE[si], shaka },
      sunrise: new Date(rise), sunset: new Date(set), brahma, brahmaTomorrow: now.getTime() >= rise, pratah, sayam,
      rahu: win(rise + RAHU[wd] * oct, rise + (RAHU[wd] + 1) * oct), yama: win(rise + YAMA[wd] * oct, rise + (YAMA[wd] + 1) * oct),
      gulika: win(rise + GULI[wd] * oct, rise + (GULI[wd] + 1) * oct), abhijit: win(rise + 7 * dayM, rise + 8 * dayM), dur,
    };
  }
  window.Panchang = { compute, NAK, LOC: { label: 'Hyderabad', lat: 17.385, lon: 78.4867 } };
})();
