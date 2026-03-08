import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, onSnapshot, addDoc, deleteDoc, query, where, getDocs, doc, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBcp-zcch6VhGsJuQjlTEfIEfqpP_5rHpM",
  authDomain: "kyka-d53f0.firebaseapp.com",
  projectId: "kyka-d53f0",
  storageBucket: "kyka-d53f0.firebasestorage.app",
  messagingSenderId: "569770132117",
  appId: "1:569770132117:web:4c8fd0c3cd225946ab919c",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const YURTLAR = [
  { id: "ahmetcevdet", ad: "Ahmetcevdet Paşa KYK Yurdu" },
  { id: "semsettin",   ad: "Şemsettin Sami KYK Yurdu" },
  { id: "hundi",       ad: "Hundi Hatun KYK Yurdu" },
  { id: "evladi",      ad: "Evladı Fatihan KYK Yurdu" },
];

const MENU = [
  { id: 1, kategori: "Döner",  isim: "Tavuk Döner Dürüm",   fiyat: 120, emoji: "🌯" },
  { id: 2, kategori: "Döner",  isim: "Et Döner Dürüm",      fiyat: 140, emoji: "🌯" },
  { id: 3, kategori: "Döner",  isim: "Karışık Döner Tabak", fiyat: 160, emoji: "🍽️" },
  { id: 4, kategori: "Döner",  isim: "Yarım Ekmek Döner",   fiyat: 90,  emoji: "🥙" },
  { id: 5, kategori: "İçecek", isim: "Ayran",               fiyat: 20,  emoji: "🥛" },
  { id: 6, kategori: "İçecek", isim: "Kola (kutu)",         fiyat: 35,  emoji: "🥤" },
  { id: 7, kategori: "Ekstra", isim: "Patates Kızartması",  fiyat: 50,  emoji: "🍟" },
  { id: 8, kategori: "Ekstra", isim: "Ek Sos",              fiyat: 10,  emoji: "🫙" },
];

const RESTORAN_SIFRE = "1234";

export default function App() {
  const [ekran, setEkran]             = useState("giris");
  const [secilenYurt, setSecilenYurt] = useState(null);
  const [isim, setIsim]               = useState("");
  const [sepet, setSepet]             = useState([]);
  const [siparisler, setSiparisler]   = useState({});
  const [esikler, setEsikler]         = useState({ ahmetcevdet: 5, semsettin: 5, hundi: 5, evladi: 5 });
  const [tamamlandi, setTamamlandi]   = useState(false);
  const [bildirim, setBildirim]       = useState(null);
  const [aktifKat, setAktifKat]       = useState("Döner");
  const [sifre, setSifre]             = useState("");
  const [sifreHata, setSifreHata]     = useState(false);
  const [yukleniyor, setYukleniyor]   = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "siparisler"), (snapshot) => {
      const yeni = {};
      YURTLAR.forEach(y => yeni[y.id] = []);
      snapshot.forEach(d => {
        const data = { id: d.id, ...d.data() };
        if (yeni[data.yurtId]) yeni[data.yurtId].push(data);
      });
      setSiparisler(yeni);
      setYukleniyor(false);
    });

    const unsubEsik = onSnapshot(doc(db, "ayarlar", "esikler"), (d) => {
      if (d.exists()) setEsikler(d.data());
    });

    return () => { unsub(); unsubEsik(); };
  }, []);

  const sepetToplam = sepet.reduce((t, i) => t + i.fiyat * i.adet, 0);
  const sepetAdet   = sepet.reduce((t, i) => t + i.adet, 0);
  const kategoriler = [...new Set(MENU.map(m => m.kategori))];

  function bildirimGoster(msg, tip = "basari") {
    setBildirim({ msg, tip });
    setTimeout(() => setBildirim(null), 2600);
  }

  function sepeteEkle(urun) {
    setSepet(prev => {
      const v = prev.find(i => i.id === urun.id);
      if (v) return prev.map(i => i.id === urun.id ? { ...i, adet: i.adet + 1 } : i);
      return [...prev, { ...urun, adet: 1 }];
    });
    bildirimGoster(`${urun.emoji} eklendi`);
  }

  function sepettenCikar(id) {
    setSepet(prev => {
      const item = prev.find(i => i.id === id);
      if (!item) return prev;
      if (item.adet === 1) return prev.filter(i => i.id !== id);
      return prev.map(i => i.id === id ? { ...i, adet: i.adet - 1 } : i);
    });
  }

  async function siparisVer() {
    if (!isim.trim()) { bildirimGoster("Lütfen adını gir!", "hata"); return; }
    if (sepet.length === 0) { bildirimGoster("Sepet boş!", "hata"); return; }
    for (const item of sepet) {
      await addDoc(collection(db, "siparisler"), {
        yurtId: secilenYurt.id,
        isim: isim.trim(),
        urun: `${item.emoji} ${item.isim}${item.adet > 1 ? ` x${item.adet}` : ""}`,
        fiyat: item.fiyat * item.adet,
        zaman: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
        tarih: Date.now(),
      });
    }
    setSepet([]);
    setTamamlandi(true);
  }

  async function yurduSifirla(yurtId) {
    const q = query(collection(db, "siparisler"), where("yurtId", "==", yurtId));
    const snap = await getDocs(q);
    for (const d of snap.docs) await deleteDoc(d.ref);
    bildirimGoster("Siparişler sıfırlandı!");
  }

  async function esikGuncelle(yurtId, yeniDeger) {
    const yeniEsikler = { ...esikler, [yurtId]: yeniDeger };
    setEsikler(yeniEsikler);
    await setDoc(doc(db, "ayarlar", "esikler"), yeniEsikler);
  }

  function yeniSiparis() {
    setTamamlandi(false); setSepet([]); setIsim("");
    setEkran("giris"); setSecilenYurt(null);
  }

  function restoranGir() {
    if (sifre === RESTORAN_SIFRE) {
      setSifre(""); setSifreHata(false); setEkran("restoran");
    } else { setSifreHata(true); }
  }

  if (yukleniyor) {
    return (
      <div style={{ ...S.wrap, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🥙</div>
          <div style={{ fontWeight: 700, color: "#e85d04" }}>Yükleniyor...</div>
        </div>
      </div>
    );
  }

  if (ekran === "restoran-giris") {
    return (
      <div style={S.wrap}>
        <div style={S.container}>
          <button onClick={() => { setEkran("giris"); setSifre(""); setSifreHata(false); }} style={{ ...S.geriBtn, marginBottom: 24 }}>← Geri</button>
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <div style={{ fontSize: 52, marginBottom: 10 }}>🔐</div>
            <div style={{ fontWeight: 800, fontSize: 22, color: "#1a1a1a", marginBottom: 6 }}>Restoran Paneli</div>
            <div style={S.gri}>Devam etmek için şifreyi gir</div>
          </div>
          <input
            style={{ ...S.input, marginBottom: 10, letterSpacing: 6, textAlign: "center", fontSize: 20 }}
            type="password" placeholder="••••" value={sifre}
            onChange={e => { setSifre(e.target.value); setSifreHata(false); }}
            onKeyDown={e => e.key === "Enter" && restoranGir()}
          />
          {sifreHata && <div style={{ color: "#dc2626", fontSize: 13, textAlign: "center", marginBottom: 10 }}>Hatalı şifre</div>}
          <button onClick={restoranGir} style={{ ...S.btnAna, width: "100%" }}>Giriş Yap</button>
          <div style={{ ...S.gri, textAlign: "center", marginTop: 10, fontSize: 11 }}>Şifre: 1234</div>
        </div>
      </div>
    );
  }

  if (ekran === "restoran") {
    return (
      <div style={S.wrap}>
        <div style={S.container}>
          {bildirim && <div style={{ ...S.bildirim, background: "#dcfce7", color: "#166534" }}>{bildirim.msg}</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <button onClick={() => setEkran("giris")} style={S.geriBtn}>← Çıkış</button>
            <div>
              <div style={{ fontWeight: 800, fontSize: 18, color: "#1a1a1a" }}>🍽️ Restoran Paneli</div>
              <div style={S.gri}>Canlı siparişler · Eşik ayarla · Sıfırla</div>
            </div>
          </div>

          {YURTLAR.map(yurt => {
            const ys     = siparisler[yurt.id] || [];
            const esik   = esikler[yurt.id] || 5;
            const dolu   = ys.length >= esik;
            const yuzde  = Math.min(100, (ys.length / esik) * 100);
            const toplam = ys.reduce((t, s) => t + s.fiyat, 0);

            return (
              <div key={yurt.id} style={{ ...S.kart, marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                  <div style={{ flex: 1, marginRight: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: "#1a1a1a", marginBottom: 2 }}>{yurt.ad}</div>
                    <div style={S.gri}>{ys.length} sipariş alındı</div>
                  </div>
                  <div style={{ ...S.badge, background: dolu ? "#dcfce7" : "#fef3c7", color: dolu ? "#166534" : "#92400e" }}>
                    {dolu ? "🚴 Kurye Yolda!" : "⏳ Bekliyor"}
                  </div>
                </div>

                <div style={S.progressBar}>
                  <div style={{ ...S.progressFill, width: `${yuzde}%`, background: dolu ? "#22c55e" : "#f59e0b" }} />
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, padding: "10px 12px", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
                  <span style={{ fontSize: 12, color: "#64748b", flex: 1 }}>🎯 Gönderim eşiği</span>
                  <button onClick={() => esikGuncelle(yurt.id, Math.max(1, (esikler[yurt.id] || 5) - 1))} style={S.esikBtn}>−</button>
                  <span style={{ fontWeight: 800, fontSize: 16, minWidth: 28, textAlign: "center", color: "#e85d04" }}>{esikler[yurt.id] || 5}</span>
                  <button onClick={() => esikGuncelle(yurt.id, (esikler[yurt.id] || 5) + 1)} style={S.esikBtn}>+</button>
                  <span style={{ fontSize: 11, color: "#94a3b8" }}>sipariş</span>
                </div>

                {ys.length === 0
                  ? <div style={{ ...S.gri, marginTop: 12, textAlign: "center" }}>Henüz sipariş yok</div>
                  : <>
                    <div style={{ marginTop: 10 }}>
                      {ys.sort((a, b) => a.tarih - b.tarih).map(s => (
                        <div key={s.id} style={S.sipKutu}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <div>
                              <span style={{ fontWeight: 600, fontSize: 13 }}>{s.isim}</span>
                              <span style={{ ...S.gri, marginLeft: 6 }}>{s.zaman}</span>
                            </div>
                            <span style={{ fontWeight: 700, color: "#e85d04", fontSize: 13 }}>₺{s.fiyat}</span>
                          </div>
                          <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>{s.urun}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, paddingTop: 10, borderTop: "1px solid #f0f0f0" }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#e85d04" }}>Toplam: ₺{toplam}</span>
                      <button onClick={() => yurduSifirla(yurt.id)} style={{ background: "#fee2e2", color: "#dc2626", border: "1.5px solid #fca5a5", borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                        🗑️ Sıfırla
                      </button>
                    </div>
                  </>
                }
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tamamlandi) {
    const ys    = siparisler[secilenYurt?.id] || [];
    const esik  = esikler[secilenYurt?.id] || 5;
    const kal   = Math.max(0, esik - ys.length);
    const yuzde = Math.min(100, (ys.length / esik) * 100);

    return (
      <div style={S.wrap}>
        <div style={S.container}>
          <div style={{ textAlign: "center", padding: "36px 0 24px" }}>
            <div style={{ fontSize: 60, marginBottom: 10 }}>✅</div>
            <div style={{ fontWeight: 800, fontSize: 22, color: "#1a1a1a", marginBottom: 6 }}>Sipariş Alındı!</div>
            <div style={S.gri}>{isim}, siparişin kuyruğa eklendi</div>
          </div>
          <div style={{ ...S.kart, background: "#fffbeb", border: "1.5px solid #fcd34d", marginBottom: 20 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>📍 {secilenYurt?.ad}</div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={S.gri}>{ys.length} sipariş var</span>
              {kal === 0
                ? <span style={{ color: "#166534", fontWeight: 700, fontSize: 13 }}>🚴 Kurye yola çıkıyor!</span>
                : <span style={{ color: "#92400e", fontSize: 13 }}>⏳ {kal} sipariş daha bekleniyor</span>
              }
            </div>
            <div style={S.progressBar}>
              <div style={{ ...S.progressFill, width: `${yuzde}%`, background: kal === 0 ? "#22c55e" : "#f59e0b" }} />
            </div>
          </div>
          <button onClick={yeniSiparis} style={{ ...S.btnAna, width: "100%" }}>🏠 Ana Sayfaya Dön</button>
        </div>
      </div>
    );
  }

  if (ekran === "siparis") {
    const ys    = siparisler[secilenYurt?.id] || [];
    const esik  = esikler[secilenYurt?.id] || 5;
    const dol   = ys.length;
    const kal   = Math.max(0, esik - dol);
    const yuzde = Math.min(100, (dol / esik) * 100);

    return (
      <div style={S.wrap}>
        <div style={S.container}>
          {bildirim && <div style={{ ...S.bildirim, background: bildirim.tip === "hata" ? "#fee2e2" : "#dcfce7", color: bildirim.tip === "hata" ? "#991b1b" : "#166534" }}>{bildirim.msg}</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <button onClick={() => setEkran("giris")} style={S.geriBtn}>←</button>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Menü</div>
              <div style={S.gri}>{secilenYurt?.ad}</div>
            </div>
          </div>
          <div style={{ ...S.kart, background: "#fffbeb", border: "1.5px solid #fcd34d", marginBottom: 18, padding: "12px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#92400e" }}>Yurttan gelen sipariş</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>{dol} sipariş</span>
            </div>
            <div style={S.progressBar}>
              <div style={{ ...S.progressFill, width: `${yuzde}%`, background: kal === 0 ? "#22c55e" : "#f59e0b" }} />
            </div>
            <div style={{ fontSize: 12, marginTop: 6, color: kal === 0 ? "#166534" : "#b45309", fontWeight: kal === 0 ? 700 : 400 }}>
              {kal === 0 ? "🚴 Kurye yola çıkıyor!" : "⏳ Sipariş havuzu doluyor..."}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, overflowX: "auto", paddingBottom: 4 }}>
            {kategoriler.map(k => (
              <button key={k} onClick={() => setAktifKat(k)} style={{
                padding: "6px 16px", borderRadius: 20, border: "none", cursor: "pointer",
                fontSize: 13, fontWeight: 600, whiteSpace: "nowrap",
                background: aktifKat === k ? "#e85d04" : "#f3f4f6",
                color: aktifKat === k ? "#fff" : "#555",
              }}>{k}</button>
            ))}
          </div>
          {MENU.filter(m => m.kategori === aktifKat).map(urun => {
            const si = sepet.find(i => i.id === urun.id);
            return (
              <div key={urun.id} style={{ ...S.kart, marginBottom: 10, display: "flex", alignItems: "center", padding: "12px 16px" }}>
                <div style={{ fontSize: 30, marginRight: 12 }}>{urun.emoji}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{urun.isim}</div>
                  <div style={{ color: "#e85d04", fontWeight: 700, marginTop: 2 }}>₺{urun.fiyat}</div>
                </div>
                {si
                  ? <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button onClick={() => sepettenCikar(urun.id)} style={S.sayacBtn}>−</button>
                      <span style={{ fontWeight: 700, minWidth: 18, textAlign: "center" }}>{si.adet}</span>
                      <button onClick={() => sepeteEkle(urun)} style={S.sayacBtn}>+</button>
                    </div>
                  : <button onClick={() => sepeteEkle(urun)} style={S.ekleBtn}>+ Ekle</button>
                }
              </div>
            );
          })}
          {sepet.length > 0 && (
            <div style={{ position: "sticky", bottom: 16, marginTop: 20 }}>
              <button onClick={siparisVer} style={{ ...S.btnAna, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>🛒 Sipariş Ver · {sepetAdet} ürün</span>
                <span>₺{sepetToplam}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={S.wrap}>
      <div style={S.container}>
        {bildirim && <div style={{ ...S.bildirim, background: "#fee2e2", color: "#991b1b" }}>{bildirim.msg}</div>}
        <div style={{ textAlign: "center", padding: "28px 0 20px" }}>
          <div style={{ fontSize: 52, marginBottom: 8 }}>🥙</div>
          <div style={{ fontWeight: 800, fontSize: 26, color: "#1a1a1a", marginBottom: 4 }}>KYK Sipariş</div>
          <div style={S.gri}>Yurdunu seç, siparişini ver</div>
        </div>
        <div style={{ marginBottom: 20 }}>
          <label style={S.label}>Adın Soyadın</label>
          <input style={S.input} placeholder="örn: Ahmet Yılmaz" value={isim} onChange={e => setIsim(e.target.value)} />
        </div>
        <label style={{ ...S.label, marginBottom: 10 }}>Yurdunu Seç</label>
        {YURTLAR.map(yurt => {
          const ys     = siparisler[yurt.id] || [];
          const esik   = esikler[yurt.id] || 5;
          const dol    = ys.length;
          const kal    = Math.max(0, esik - dol);
          const yuzde  = Math.min(100, (dol / esik) * 100);
          const secili = secilenYurt?.id === yurt.id;
          return (
            <div key={yurt.id} onClick={() => setSecilenYurt(yurt)} style={{
              ...S.yurtKart,
              border: secili ? "2px solid #e85d04" : "1.5px solid #e5e7eb",
              background: secili ? "#fff7ed" : "#fff",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#1a1a1a", marginBottom: 3 }}>{yurt.ad}</div>
                  <div style={S.gri}>{dol} sipariş · {kal === 0 ? "🚴 Kurye yolda!" : "⏳ Havuz doluyor..."}</div>
                </div>
                {secili && <span style={{ color: "#e85d04", fontSize: 18, marginLeft: 8 }}>✓</span>}
              </div>
              <div style={{ ...S.progressBar, marginTop: 8 }}>
                <div style={{ ...S.progressFill, width: `${yuzde}%`, background: kal === 0 ? "#22c55e" : "#e85d04" }} />
              </div>
            </div>
          );
        })}
        <button onClick={() => {
          if (!isim.trim()) { bildirimGoster("Lütfen adını gir!", "hata"); return; }
          if (!secilenYurt) { bildirimGoster("Lütfen yurdunu seç!", "hata"); return; }
          setEkran("siparis");
        }} style={{ ...S.btnAna, width: "100%", marginTop: 20 }}>
          Menüye Git →
        </button>
        <button onClick={() => setEkran("restoran-giris")} style={{ ...S.btnIkincil, width: "100%", marginTop: 10 }}>
          🍽️ Restoran Paneli
        </button>
      </div>
    </div>
  );
}

const S = {
  wrap:         { minHeight: "100vh", background: "#f9fafb", fontFamily: "system-ui, sans-serif" },
  container:    { maxWidth: 420, margin: "0 auto", padding: "16px 16px 80px" },
  gri:          { fontSize: 12, color: "#9ca3af" },
  label:        { display: "block", fontWeight: 700, fontSize: 13, color: "#374151", marginBottom: 6 },
  kart:         { background: "#fff", borderRadius: 14, padding: 16, boxShadow: "0 1px 4px rgba(0,0,0,0.07)", border: "1.5px solid #f3f4f6" },
  yurtKart:     { borderRadius: 14, padding: "13px 15px", marginBottom: 10, cursor: "pointer", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" },
  input:        { width: "100%", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #e5e7eb", fontSize: 14, outline: "none", boxSizing: "border-box" },
  btnAna:       { background: "#e85d04", color: "#fff", border: "none", borderRadius: 12, padding: "14px 20px", fontSize: 15, fontWeight: 700, cursor: "pointer", boxSizing: "border-box" },
  btnIkincil:   { background: "#f3f4f6", color: "#374151", border: "none", borderRadius: 12, padding: "12px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer", boxSizing: "border-box" },
  geriBtn:      { background: "#f3f4f6", border: "none", borderRadius: 10, padding: "8px 14px", fontSize: 15, cursor: "pointer", fontWeight: 600 },
  badge:        { fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20 },
  progressBar:  { background: "#f3f4f6", borderRadius: 99, height: 6, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 99, transition: "width 0.4s ease" },
  sipKutu:      { background: "#fafafa", borderRadius: 8, padding: "9px 11px", marginTop: 7, border: "1px solid #f0f0f0" },
  ekleBtn:      { background: "#fff7ed", color: "#e85d04", border: "1.5px solid #fed7aa", borderRadius: 8, padding: "6px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer" },
  sayacBtn:     { background: "#f3f4f6", border: "none", borderRadius: 8, width: 30, height: 30, fontSize: 16, fontWeight: 700, cursor: "pointer", color: "#374151" },
  esikBtn:      { background: "#e2e8f0", border: "none", borderRadius: 7, width: 28, height: 28, fontSize: 16, fontWeight: 700, cursor: "pointer", color: "#374151" },
  bildirim:     { position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", padding: "10px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600, zIndex: 999, boxShadow: "0 4px 12px rgba(0,0,0,0.1)", whiteSpace: "nowrap" },
};
