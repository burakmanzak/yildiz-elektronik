// Yıldız Elektronik ürün kataloğu — ilk kurulumda veritabanına yüklenen kategoriler ve ürünler.
// Format: [ürün kodu, başlık, fiyat (TL)]
// Ürün fotoğrafları public/img/urunler/<ÜRÜN-KODU>.webp dosyalarındadır.

const categories = [
  { slug: 'anakart', name: 'Anakart', description: 'TV anakartları / Main Board', sort: 1 },
  { slug: 'besleme-karti', name: 'Besleme Kartı', description: 'Power Supply Board', sort: 2 },
  { slug: 't-con-karti', name: 'T-Con Kartı', description: 'Timing Controller Board', sort: 3 },
  { slug: 'panel-surucu', name: 'Panel Sürücü', description: 'LED sürücü, inverter, LVDS kablo', sort: 4 },
  { slug: 'tv-hoparlor', name: 'TV Hoparlörü', description: 'Speaker Set', sort: 5 },
  { slug: 'buton-ir', name: 'Buton & IR Modülü', description: 'Button / IR Receiver Board', sort: 6 },
  { slug: 'wifi-modul', name: 'Wi-Fi Modül', description: 'Wireless LAN Module', sort: 7 },
  { slug: 'tv-stand', name: 'TV Ayağı / Stand', description: 'Masa üstü ayak ve base', sort: 8 },
];

const products = {
  anakart: [
    ['YL-MB-000041', 'SAMSUNG | UE32H4000AW – BN41-02098 - BN41-02098A - BN94-07207A - HH032AGH-R1 Anakart / Main Board', 899.99],
    ['YL-MB-000024', 'SAMSUNG | UE40JU60700 – BN41-02443A - BN94-09749E Anakart / Main Board', 2399.99],
    ['YL-MB-000040', 'FINLUX | 32FX410H – 17MB82S Anakart / Main Board', 1699.99],
    ['YL-MB-000016', 'HI-LEVEL | 48HL550 – 17MB82S Anakart / Main Board', 1099.99],
    ['YL-MB-000029', 'SUNNY | SN049DLD12AT075 – 12AT075-V1.0 T.SİZ MNL (Y.M) Anakart / Main Board', 1099.99],
    ['YL-MB-000039', 'AXEN | AX32DAB3037/1032 – 16AT030TTV1.0 Y.M (1.0) Anakart / Main Board', 1199.99],
    ['YL-MB-000038', 'SEG | 32SC5650 – 17MB82S - 23355418 - 20271741 Anakart / Main Board', 1099.99],
    ['YL-MB-000036', 'PHILIPS | 32PF1000/62 – 05TA059A - YDP0011 Anakart / Main Board', 1499.99],
    ['YL-MB-000037', 'SHARP | LC-39LE752V – QPWBXG135WJZZ - DUNTKG135 Anakart / Main Board', 4499.99],
    ['YL-MB-000035', 'SAMSUNG | LE32B350F1W – BN41-01207C - BN94-02779P Anakart / Main Board', 1599.99],
    ['YL-MB-000034', 'SAMSUNG | UE46F6340SS – BN94-06725Z - BN41-01958B - BN94-06725 - CY-HF460CSLV1H Anakart / Main Board', 2499.99],
    ['YL-MB-000032', 'PHILIPS | 55PUK4900/12 – 715G7673-M0E-000-005T - XFCB0NB13100SX - 705TQFPL205 - FSC490406 Anakart / Main Board', 1999.99],
    ['YL-MB-000031', 'PHILIPS | 42PFL4007K/12 – 3139 123 65324-MB - 65334-SB - 705TQCPL011001 Anakart / Main Board', 2399.99],
    ['YL-MB-000030', 'BEKO | F82-203 3HD – YRQ190R-8 - 7MU DZZ - 7MKDZZ - XZWDZZ - KFCDZZ Anakart / Main Board', 799.99],
    ['YL-MB-000028', 'AXEN | AX43DIL023/1022 – 16AT017 Y.M - 16AT017 40-43 V1.0 MNL (Y.M) Anakart / Main Board', 1199.99],
    ['YL-MB-000027', 'PHILIPS | 40PFK4509/12 – 715G6165-M02-000-005N - 703TQEPL044 - CBPFD7WBBJCT Anakart / Main Board', 1499.99],
    ['YL-MB-000026', 'PHILIPS | 32PFS4131/12 – 715G8232-M01-B00-004T - XGCB0NB01403S Anakart / Main Board', 1099.99],
    ['YL-MB-000025', 'LG | 42LV3550 – EAX64272803 (0) - EBT61701214 Anakart / Main Board', 1499.99],
    ['YL-MB-000023', 'SAMSUNG | UE40K5000SS – BN94-10856C - BN41-02098C Anakart / Main Board', 1199.99],
    ['YL-MB-000022', 'SAMSUNG | UE55ES7000 – BN94-06149S - BN41-01800 Anakart / Main Board', 2999.99],
    ['YL-MB-000021', 'PANASONIC | TX-L42ET5E – TNPH0993 1A - TXN/A10UGUE (1A) Anakart / Main Board', 2699.99],
    ['YL-MB-000020', 'PHILIPS | 42PFL3606H/12 – 715G4609-M3A-000-005X Anakart / Main Board', 1299.99],
    ['YL-MB-000019', 'SAMSUNG | LE40D503F7XY – BN41-01702 Anakart / Main Board', 899.99],
    ['YL-MB-000010', 'TELEFUNKEN | 48TF6020 – 17MB97 / 23412699 Anakart / Main Board', 1799.00],
    ['YL-MB-000018', 'PHILIPS | 32PFL3606H/12 – 715G4609-M3A-000-005B Anakart / Main Board', 1499.99],
    ['YL-MB-000017', 'LG | 47LA640S – EAX64797003 (1.2) - EBR76405101 - EBT62345903 Anakart / Main Board', 2299.99],
    ['YL-MB-000015', 'WOON | WN32DEG04-202 – 17AT004V1.1 Y.M (1.1) Anakart / Main Board', 1899.99],
    ['YL-MB-000014', 'BEKO | B40-LB-4329 – ZU4190R-1,NEQZZZ Anakart / Main Board', 799.99],
    ['YL-MB-000013', 'LG | 47LS5600 – EAX64317403 (1.0) EBT62036646 EBR74499332 Anakart / Main Board', 1599.99],
    ['YL-MB-000012', 'LG | 43UF6407 – EAX66485502 (1.0) Anakart / Main Board', 2999.00],
    ['YL-MB-000011', 'SAMSUNG | UE48H5570AS – BN41-02156A Anakart / Main Board', 3499.99],
    ['YL-MB-000009', 'LG | 49UK6470PLC – EAX67872805 (1.1) Anakart / Main Board', 4399.00],
  ],
  'besleme-karti': [
    ['YL-PS-000033', 'SAMSUNG | UE32H4000AW – BN44-00696A - T31D310EW Besleme Kartı / Power Supply Board', 999.99],
    ['YL-PS-000032', 'FINLUX | 32FX410H – 17IPS62R4 Besleme Kartı / Power Supply Board', 1999.99],
    ['YL-PS-000031', 'SAMSUNG | UE40JU60700 – BN96-35335A - L40S5_FHSV Besleme Kartı / Power Supply Board', 1099.99],
    ['YL-PS-000030', 'PHILIPS | 40PFL5537K/12 – DPS-119AP - 2722 171 90581 (REV.00) Besleme Kartı / Power Supply Board', 2299.99],
    ['YL-PS-000029', 'SEG | 32SC5650 – 17IPS62 - 23355418 - 20271741 Besleme Kartı / Power Board', 1099.99],
    ['YL-PS-000028', 'PHILIPS | 55PUK4900/12 – 715G6973-P02-002-002H - PLTVFW401XAD8 - TPT550V2-EQYSHM.G Besleme Kartı / Power Supply Board', 1099.99],
    ['YL-PS-000027', 'SHARP | LC-39LE752V – FSP139-4F01 - RDENCA459WJQZ Besleme Kartı / Power Supply Board', 1499.99],
    ['YL-PS-000026', 'SAMSUNG | LE32B350F1W – BN44-00289A - HV32HD_9DY Besleme Kartı / Power Supply Board', 1199.99],
    ['YL-PS-000025', 'SAMSUNG | UE46F6340SS – BN44-00623D - L46X1QV_DSM - PSLF161X05A Besleme Kartı / Power Supply Board', 1999.99],
    ['YL-PS-000024', 'PHILIPS | 42PFL4007K/12 – 715G5246-P01-000-002H - 1Q656GAD2/QCSN08001 Besleme Kartı / Power Supply Board', 599.99],
    ['YL-PS-000023', 'BEKO | F82-203 3HD – FSP139-3F01 Besleme Kartı / Power Supply Board', 499.99],
    ['YL-PS-000022', 'SUNNY | SN049DLD12AT075 – AY156D-4SF67 - 12AT073 V1.1 - AY156D-4SF - 3BS0054914 (V1.1) Besleme Kartı / Power Supply Board', 1199.99],
    ['YL-PS-000021', 'TECHWOOD | CT32-912H – 17PW25-4 Besleme Kartı / Power Supply Board', 799.99],
    ['YL-PS-000020', 'PHILIPS | 40PFK4509/12 – 715G6353-P01-001-002H - PLTVDP331XAU1 - PLTVDP331XAU3 Besleme Kartı / Power Supply Board', 599.99],
    ['YL-PS-000019', 'PHILIPS | 32PFS4131/12 – 715G7734-P01-001-002H - PLTVFL261XAW6 Besleme Kartı / Power Supply Board', 899.99],
    ['YL-PS-000018', 'LG | 42LV3550 – EAX637290018 - EAY62171601 Besleme Kartı / Power Supply Board', 999.99],
    ['YL-PS-000017', 'SAMSUNG | UE40K5000SS – BN44-00852A - L48MSF_FDY Besleme Kartı / Power Supply Board', 1099.99],
    ['YL-PS-000016', 'SAMSUNG | UE55ES7000 – BN44-00523B - PD55B2Q_CDY Besleme Kartı / Power Supply Board', 1699.99],
    ['YL-PS-000015', 'PANASONIC | TX-L42ET5E – TNPA5608 - 2 P - TZRNP01TMUB (2 P) Besleme Kartı / Power Supply Board', 899.99],
    ['YL-PS-000014', 'PHILIPS | 42PFL3606H/12 – 715G4802-P01-H20-003H - PWTVBQ1GPR Besleme Kartı / Power Supply Board', 899.99],
    ['YL-PS-000013', 'SAMSUNG | LE40D503F7XY – BN44-00469B Besleme Kartı / Power Supply Board', 599.99],
    ['YL-PS-000012', 'PHILIPS | 32PFL3606H/12 – 715G4801-P1A-H20-002U Besleme Kartı / Power Supply Board', 1499.99],
    ['YL-PS-000011', 'LG | 47LA640S – EAX64908101 (2.2) - EAY62851201 - LGP4755-13P - 3PAGC10129A-R - 3PCR00117A - LC470EUN-SFF2 Besleme Kartı / Power Supply Board', 899.99],
    ['YL-PS-000010', 'BEKO | B40-LB-4329 – FSP115-3F02 VHR910R ZGC910R Besleme Kartı / Power Supply Board', 799.99],
    ['YL-PS-000009', 'LG | 47LS5600 – EAX64310401 (1.4) EAY62512701 LGP4247H-12LPB Besleme Kartı / Power Supply Board', 1099.99],
    ['YL-PS-000008', 'LG | 43UF6407 – EAX66472001 (1.4) Besleme Kartı / Power Supply Board', 899.00],
    ['YL-PS-000005', 'LG | 49UK6470PLC – EAX67189201 (1.6) Besleme Kartı / Power Board', 1399.00],
    ['YL-PS-000007', 'SAMSUNG | UE48H5570AS – BN44-00703A Besleme Kartı / Power Board', 899.00],
    ['YL-PS-000006', 'TELEFUNKEN | 48TF6020 – 17IPS12 / 23321119 Besleme Kartı / Power Board', 1099.00],
  ],
  't-con-karti': [
    ['YL-TC-000011', 'SAMSUNG | UE40JU60700 – BN95-02131A - BN95-02280A T-Con Kartı / Timing Controller Board', 399.99],
    ['YL-TC-000010', 'AXEN | AX32DAB3037/1032 – 6871L-4445A - 6870C-0442B - 32/37 ROW2.1 HD VER 0.1 T-Con Kartı / Timing Controller Board', 199.99],
    ['YL-TC-000009', 'PHILIPS | 55PUK4900/12 – 6870C-0535B - 6871L-3959A - Vizio D55U-D1 T-Con Kartı / Timing Controller Board', 499.99],
    ['YL-TC-000007', 'AXEN | AX43DIL023/1022 – 6870C-053 T-Con Kartı / Timing Controller Board', 299.99],
    ['YL-TC-000008', 'SAMSUNG | LE32B350F1W – 320AP03C2LV0.2 T-Con Kartı / Timing Controller Board', 499.99],
    ['YL-TC-000006', 'SAMSUNG | UE55ES7000 – BN41-01790C - BN95-00582C T-Con Kartı / Timing Controller Board', 699.99],
    ['YL-TC-000005', 'LG | 32LB582V – 6870C-0488A - 6871L-3512D T-Con Kartı / Timing Controller Board', 499.00],
  ],
  'panel-surucu': [
    ['YL-PD-000003', 'TECHWOOD | CT32-912H – VIC91801.BZ - VIC91801.ZZ - V327-001 HF - HV320 WXC-100 İnverter Kartı / Backlight Inverter Board', 499.99],
    ['YL-PD-000002', 'LG | 47LA640S – 6917L-0117A - PCLH-D201 A - PCLH-D201 A REV 0.7 - LC470EUN-SFF2 LED Sürücü Kartı / LED Driver Board', 499.99],
    ['YL-AC-000001', 'LG | 43UF6407 – EAD63525706 & EAD63525707 LVDS Flex Kablo Seti / Panel Signal Cable', 499.00],
  ],
  'tv-hoparlor': [
    ['YL-SP-000006', 'SHARP | LC-39LE752V – RSP-ZA614WJZZ TV Hoparlörü / TV Speaker', 1699.99],
    ['YL-SP-000005', 'SAMSUNG | LE32B350F1W – BN96-04769C TV Hoparlörü / TV Speaker', 399.99],
    ['YL-SP-000004', 'TECHWOOD | CT32-912H – 30060914 - D12C29 - 8Ω - 10W TV Hoparlörü Seti / TV Speaker Set', 199.99],
    ['YL-SP-000003', 'SAMSUNG | UE55ES7000 – BN96-16798G - BN96-16798L - BN96-16798E - BN96-16798A TV Hoparlörü / TV Speaker', 699.99],
    ['YL-SP-000002', 'LG | 32LB582V - 32LB561U – EAB62972201 - EAB62972202 - 8Ω - 10W / 14W (R - L) TV Hoparlör Takımı / TV Speaker Set', 599.00],
    ['YL-SP-000001', 'SAMSUNG | UE48H5570AS – BN96-30334A Right & Left (R - L) 6Ω 10W Hoparlör Seti', 599.00],
  ],
  'buton-ir': [
    ['YL-IR-000006', 'PHILIPS | 55PUK4900/12 – 715G7495-R01-000-004M - 715G7088-K01-000-004K Buton ve Kızılötesi Alıcı Kartı / Button & IR Receiver Board', 699.99],
    ['YL-IR-000005', 'SAMSUNG | LE32B350F1W – BN41-01208A - S-PROJECT Dokunmatik Buton & IR Kartı / Button / IR Receiver Board', 699.99],
    ['YL-IR-000004', 'SAMSUNG | UE55ES7000 – KITE-LED 7000 - BN96-22665A Kamera & Modülü / Camera & Module', 299.99],
    ['YL-IR-000002', 'LG | 32LB582V – MAZ639264 - EBR77970481 - Beyaz - Buton & IR / Button / IR Board', 699.00],
    ['YL-IR-000001', 'SAMSUNG | UE48H5570AS – BN96-30902C - BN59-01174A - WIDT30Q IR, Güç Tuşu / Butonu & Wi-Fi Modül Seti', 499.00],
  ],
  'wifi-modul': [
    ['YL-PR-000001', 'SAMSUNG | UE40JU6070U – BN59-01174E - WIDT30Q Wi-Fi Modülü / Wireless LAN Module', 299.99],
  ],
  'tv-stand': [
    ['YL-ST-000006', 'SAMSUNG | UE55ES6140 – UD5500 - BN61-07057X - BN96-16721G Masa Üstü Base Televizyon Ayağı / Tabletop Stand Base', 1799.00],
    ['YL-ST-000005', 'PHILIPS | 32PFL3606H – P37T0108011 - WK1112A3B Masa Üstü Base / Stand Base', 1699.00],
    ['YL-ST-000004', 'SUNNY | AL-324C1 – SU03 - LCD32S77/S78 - 55-833810-OCL Masa Üstü Base / Stand Base / TV Ayağı', 599.00],
    ['YL-ST-000002', 'VESTEL | SMART LED TV 32" 32PF7030 – Foot Support 32136 Masa Üstü Ayağı / Standı', 1099.00],
    ['YL-ST-000001', 'VESTEL | MİLLENİUM TFT-LCD 42750 – 32750 - 35015973 - 35015971 Gri Masa Üstü Ayağı / Standı', 1399.00],
    ['YL-ST-000003', 'BEKO | F94-203 LCD – XSQ35300-1 - XSN35200 Masa Üstü Ayağı / Standı', 1099.00],
  ],
};

// Ana sayfada öne çıkan ürünler
const featured = new Set([
  'YL-MB-000009', 'YL-MB-000011', 'YL-MB-000012', 'YL-PS-000007', 'YL-PS-000005',
  'YL-TC-000006', 'YL-SP-000006', 'YL-ST-000001', 'YL-IR-000002', 'YL-PR-000001',
]);

function parseTitle(title) {
  const [brandPart, rest = ''] = title.split('|');
  const brand = brandPart.trim().toUpperCase();
  const tvModel = rest.split('–')[0].trim();
  return { brand, tvModel };
}

function buildProducts() {
  const list = [];
  for (const [cat, items] of Object.entries(products)) {
    for (const [code, title, price] of items) {
      const { brand, tvModel } = parseTitle(title);
      list.push({
        code, title, price, brand, tv_model: tvModel, category: cat,
        image_url: `/img/urunler/${code}.webp`, featured: featured.has(code) ? 1 : 0, stock: 'stokta',
      });
    }
  }
  return list;
}

module.exports = { categories, buildProducts };
