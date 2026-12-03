---
name: "Carin — Catatan Harian"
description: "Warm, editorial mobile-first PWA design system for an Indonesian internship (PKL) daily logbook and task deadline tracker."
---

## Overview

Jurnal PKL is a calm, tactile personal productivity workspace for Indonesian vocational/university interns (PKL) to record daily work logs, attach documentation, and stay ahead of task deadlines. The interface pairs warm off-white paper surfaces with crisp white and subtle sage-tinted cards, deep forest-charcoal accents, and occasional handwritten micro-notes that feel personal and encouraging without adding visual noise.

## Colors

The palette pairs a warm cream canvas (`#F7F6F2`) with crisp white (`#FFFFFF`) and sage-tinted (`#EEF2EB`) surfaces, separated by soft hairline borders (`#E6E4DD`). Deep forest charcoal (`#1A2421`) anchors active navigation states, primary actions, and the floating quick-add button. Semantic status colors are reserved strictly for deadline urgency (Urgent, Soon, Scheduled) and journal completion indicators.

```yaml
colors:
  urgent: "#BA1A1A"
  on-urgent: "#FFFFFF"
  urgent-container: "#FEEAE6"
  on-urgent-container: "#8C1D18"
  soon: "#8A5A00"
  on-soon: "#FFFFFF"
  soon-container: "#FEF4D6"
  on-soon-container: "#5C3C00"
  scheduled-container: "#EEF2EB"
  on-scheduled-container: "#374B41"
  success: "#2B6A4A"
  on-success: "#FFFFFF"
  success-container: "#DFF6E8"
  on-success-container: "#1B4730"
  light:
    primary: "#1A2421"
    on-primary: "#FFFFFF"
    primary-container: "#222624"
    on-primary-container: "#E8F3EE"
    secondary: "#4E6358"
    on-secondary: "#FFFFFF"
    secondary-container: "#EEF2EB"
    on-secondary-container: "#21342B"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F6F2"
    on-background: "#1A2421"
    surface: "#F7F6F2"
    on-surface: "#1A2421"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EEF2EB"
    surface-container: "#EFEEEA"
    surface-container-high: "#E6E4DD"
    surface-variant: "#E6E4DD"
    on-surface-variant: "#434846"
    outline: "#737876"
    outline-variant: "#E6E4DD"
  dark:
    primary: "#BEC9C4"
    on-primary: "#1A2421"
    primary-container: "#28332F"
    on-primary-container: "#E8F3EE"
    secondary: "#B5CCBF"
    on-secondary: "#21342B"
    secondary-container: "#374B41"
    on-secondary-container: "#DFF6E8"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#121412"
    on-background: "#E3E2DF"
    surface: "#121412"
    on-surface: "#E3E2DF"
    surface-container-lowest: "#1B1C1A"
    surface-container-low: "#212623"
    surface-container: "#262825"
    surface-container-high: "#30312E"
    surface-variant: "#373B39"
    on-surface-variant: "#C3C8C5"
    outline: "#8D928F"
    outline-variant: "#373B39"
```

## Typography

Clean, friendly neo-grotesque **Instrument Sans** handles headings and UI hierarchy, paired with **PT Sans** for comfortable body reading and **Caveat** for small handwritten micro-notes (motivational whispers or status annotations). Every display and headline token above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  note-hand:
    fontFamily: "Caveat"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first fluid layout (`390px` base) that expands cleanly into a centered `1200px` max-width responsive grid on laptop and desktop, swapping the floating bottom navigation bar for a clean left sidebar rail on `lg:` viewports. An 8px base rhythm (`4px` half-step) keeps cards airy and scannable.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy relies on tonal layering and soft `1px` hairline borders (`#E6E4DD`) rather than heavy drop shadows. Crisp white cards (`#FFFFFF`) and sage-tinted highlight cards (`#EEF2EB`) sit gently on the warm cream ground (`#F7F6F2`). Only floating navigation chrome and the primary `+` FAB use a subtle ambient shadow.

## Shapes

Generous, friendly corner radii define the tactile aesthetic: `16px` (`lg`) to `24px` (`xl`) on cards and banners, `12px` (`md`) on form inputs and inner thumbnails, and `9999px` (`full`) pill badges for status tags, segmented switchers, and floating action buttons.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are gentle and immediate. Interactive taps and tab switches settle in `120ms`, while collapsible sections and modal drawers ease in over `220ms` without layout-shifting animations.

### Navigasi (Navbar Animation)

Navigasi memiliki 4 item: **Dashboard**, **Kalender**, **Jurnal & Tugas**, dan **Profil**.

**Desktop Sidebar:**
- Sliding indicator berupa pill setinggi item aktif dan selebar item aktif (`bg-light-primary`) yang dianimasikan mengikuti posisi item aktif pada `120ms` (`DURATION.state`).
- Posisi dan lebar indikator diukur dari elemen nav aktif (`offsetLeft`/`offsetWidth`), bukan nilai hardcoded, sehingga tetap akurat saat label/lebar berubah.
- Indicator appears only in non-reduced-motion mode; in reduced motion, active item shows solid background without animation.

**Mobile Bottom Pill:**
- Sliding indicator (8px wide × 4px tall) animates position below active icon at `120ms` (`DURATION.state`).
- Posisi indikator diukur dari tombol nav aktif; ukuran pill menyesuaikan 4 item.
- Indicator transitions horizontally with smooth easing (`EASE.state`).
- Fallback `prefers-reduced-motion`: indikator tidak ditampilkan, active state tetap ditandai background.

### Login & Profil

**LoginPage:**
- Satu-satunya pintu masuk; tidak ada halaman publik lain.
- Kartu terpusat di canvas `#F7F6F2`, maksimal `420px`, dengan brand Carin, copywriting Indonesia, dan tombol **“Masuk dengan Google”**.
- Tombol memakai ikon Google resmi dan menjelaskan bahwa login sekaligus mengaktifkan sinkronisasi Google Calendar.
- Pesan error OAuth ditampilkan di dalam kartu dengan token error-container.

**ProfilePage:**
- Mengikuti tata letak `profile.html`: header “Profil & Pengaturan”, kartu identitas, kartu Google Calendar, dan kartu akun.
- Kartu identitas: avatar Google, nama, email, badge akun Google.
- Kartu Google Calendar: status “Terhubung otomatis”, email Calendar, `calendar_id`, tombol “Sinkronkan Semua Tugas”, dan aksi “Hubungkan Ulang” bila token tidak valid.
- Kartu akun: tombol Logout dengan konfirmasi modal Motion; logout tidak menghapus token Google Calendar.
- Navigasi Profil juga tersedia melalui item navbar (desktop/mobile) dan kartu identitas user di sidebar/header.

### Page Transition

- Content pages use `AnimatePresence mode="wait"` with fade-in (opacity 0→1) and subtle vertical slide (y: 20→0) at `120ms` (`DURATION.state`).
- Transition occurs **only** within the main content area; header, sidebar, FAB, and modals are excluded.
- In reduced motion mode, pages cross-fade without slide movement.

```yaml

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

### Pembagian Peran Engine

| Engine | Dipakai untuk | Tidak dipakai untuk |
|---|---|---|
| **Motion (`motion/react`)** | Modal/backdrop, toast, menu FAB, accordion, lightbox, sliding indicator navbar (desktop & mobile), page transition, dan transisi yang dikendalikan state React. | Stagger daftar hasil fetch. |
| **GSAP** | Entrance/stagger daftar setelah data siap (maks. 10 item), dengan `gsap.context()` dan cleanup `revert()`. | Modal, accordion, hover, atau animasi layout. |
| **Lens** | Kaca pembesar pada pratinjau gambar bukti dokumentasi di perangkat pointer halus. | Perangkat sentuh dan mode reduced motion. |

Aturan:
- Satu elemen hanya boleh dianimasikan oleh satu engine pada satu waktu. Bila perlu keduanya, gunakan wrapper bersarang (GSAP di luar, Motion di dalam).
- GSAP wajib di-*code-split* lewat `dynamic import` dan tidak boleh memuat `ScrollTrigger` untuk daftar pendek.
- Lens hanya aktif pada `@media (hover: hover) and (pointer: fine)`; di mobile gunakan lightbox biasa.
- Hormati `prefers-reduced-motion: reduce` di Motion (`MotionConfig reducedMotion="user"`), GSAP (lewati animasi), Lens (nonaktif), dan CSS global (durasi transisi mendekati nol).
- Modal mengunci scroll halaman saat terbuka, memindahkan fokus ke panel dialog, dan mengembalikan fokus ke elemen pemicu saat ditutup.
- Elemen yang dianimasikan GSAP tidak boleh memakai `transition-all`; gunakan transisi spesifik seperti `transition-colors` agar CSS tidak bertabrakan dengan `transform`/`opacity` dari GSAP.

## Voice & Content Strategy

- **Tone of voice:** Warm, encouraging, and practical in natural Indonesian (e.g., *"Langkah kecil, hasil besar"*, *"Catat progres hari ini"*, *"Export Excel"*).
- **Capitalisation:** Sentence case for headings and task titles; concise title/label case for navigation and pill badges.
- **Terminology:** Consistent Indonesian terms across all views: *Dashboard*, *Hari Ini*, *Minggu Ini*, *Bulan Ini*, *Jurnal Harian*, *Tugas Mendekati Deadline*, *Kendala & Solusi*, *Bukti Dokumentasi*, *Kalender*, *Export Excel*.
- **Numbers & dates:** Indonesian short date format (`29 Nov 2026`, `Sen, 30 Nov`) with `tabular-nums` on all countdowns, streaks, and progress counts.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`

## Change Log

- **2026-12-03:** Penambahan LoginPage dan ProfilePage, tombol Google Sign-In, status koneksi Google Calendar otomatis, serta navbar 4 item (termasuk Profil) dengan indikator geser berbasis pengukuran posisi. Token warna, tipografi, spacing, dan aturan Motion/GSAP/Lens tidak berubah.
- **2026-12-03:** Penambahan UI Subtask/Checklist pada modal edit tugas (daftar nested, tambah/hapus/centang) dan progress bar checklist pada kartu tugas; tetap mobile-first, hormati `prefers-reduced-motion`, dan memakai token warna/spacing yang sama.
