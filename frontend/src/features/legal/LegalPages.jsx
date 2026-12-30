/**
 * Halaman hukum publik: /privacy dan /terms.
 * berdiri sendiri (di luar AppLayout) karena bisa dibuka tanpa login.
 * ponytail: konten statis; kalau nanti butuh versi multi-bahasa, pindahkan
 * teks ke file terpisah per locale.
 */

function LegalShell({ title, intro, children }) {
  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      <header className="border-b border-light-outline-variant bg-light-surface">
        <div className="max-w-3xl mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-gutter-sm">
            <img src="/pwa-192x192.png" alt="Logo Carin" className="w-9 h-9 rounded-lg object-cover shrink-0" />
            <span className="flex flex-col leading-tight">
              <span className="font-note text-note-hand text-light-secondary">Langkah kecil, hasil besar</span>
              <span className="font-headline text-title-md text-light-on-surface">Carin</span>
            </span>
          </a>
          <a href="/" className="font-label text-label-md text-light-primary hover:underline underline-offset-4">
            Buka aplikasi
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-page-margin py-gutter-lg">
        <p className="font-note text-note-hand text-light-secondary">Carin — Aplikasi Pencatatan Harian</p>
        <h1 className="font-headline text-headline-lg text-light-on-surface mt-1">{title}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">{intro}</p>

        <article className="mt-gutter-lg flex flex-col gap-gutter-lg">{children}</article>

        <p className="font-body text-body-sm text-light-on-surface-variant mt-gutter-lg pt-gutter-md border-t border-light-outline-variant">
          Terakhir diperbarui: 17 Desember 2026
        </p>
      </main>

      <footer className="border-t border-light-outline-variant bg-light-surface">
        <div className="max-w-3xl mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-3">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            © 2026 Carin. Langkah kecil, hasil besar.
          </span>
          <nav className="flex items-center gap-gutter-md">
            <a href="/privacy" className="font-label text-label-md text-light-primary hover:underline underline-offset-4">
              Kebijakan Privasi
            </a>
            <a href="/terms" className="font-label text-label-md text-light-primary hover:underline underline-offset-4">
              Syarat &amp; Ketentuan
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
      <div className="font-body text-body-md text-light-on-surface-variant mt-2 flex flex-col gap-2">{children}</div>
    </section>
  );
}

function Bullets({ items }) {
  return (
    <ul className="list-disc pl-5 flex flex-col gap-1">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      title="Kebijakan Privasi"
      intro="Kebijakan ini menjelaskan bagaimana Carin mengumpulkan, menggunakan, dan melindungi data Anda."
    >
      <Section title="1. Pendahuluan">
        <p>
          Carin adalah aplikasi pencatatan harian untuk mencatat jurnal, mengelola tugas dan tenggat,
          serta melihat jadwal dalam satu tempat. Kebijakan Privasi ini menjelaskan data apa yang kami
          kumpulkan saat Anda menggunakan Carin, mengapa data itu dikumpulkan, dan hak Anda atas data
          tersebut. Dengan menggunakan Carin, Anda setuju dengan cara kami memperlakukan data sesuai
          kebijakan ini.
        </p>
      </Section>

      <Section title="2. Data yang Kami Kumpulkan">
        <p>
          <strong>Data dari akun Google Anda.</strong> Saat Anda masuk menggunakan Google, Carin hanya
          meminta izin dasar (<em>scope</em> <code>email</code>, <code>profile</code>, dan{' '}
          <code>openid</code>) dan menerima:
        </p>
        <Bullets items={['Nama tampilan Anda', 'Alamat email Anda', 'Foto profil Anda']} />
        <p>
          <strong>Data yang Anda buat di dalam aplikasi.</strong> Termasuk namun tidak terbatas pada:
        </p>
        <Bullets
          items={[
            'Entri jurnal harian dan catatan kaya (rich text) Anda',
            'Daftar tugas, judul, tenggat waktu, dan status penyelesaian',
            'Jadwal dan kegiatan yang Anda catat di kalender',
            'Pengaturan profil, pengingat, dan preferensi notifikasi Anda',
            'Rekap dan ringkasan yang dihasilkan dari data Anda sendiri',
          ]}
        />
      </Section>

      <Section title="3. Cara Kami Menggunakan Data">
        <p>Data digunakan semata-mata untuk menyediakan layanan Carin, yaitu:</p>
        <Bullets
          items={[
            'Membuat dan mengelola akun Anda berdasarkan login Google',
            'Memproses proses masuk (login) ke aplikasi',
            'Menampilkan jurnal, tugas, kalender, dan rekap milik Anda',
            'Menyinkronkan tugas dengan Google Calendar jika Anda menghubungkannya',
            'Mengirim pengingat (notifikasi) yang Anda aktifkan sendiri',
          ]}
        />
      </Section>

      <Section title="4. Penyimpanan dan Keamanan">
        <p>
          Data Anda disimpan di database milik Carin. Kami melindunginya dengan langkah yang wajar,
          termasuk batasan akses hanya untuk proses aplikasi dan komunikasi melalui koneksi terenkripsi
          (HTTPS). Tidak ada sistem yang sepenuhnya kebal risiko, namun kami berusaha menjaga data Anda
          sebaik mungkin.
        </p>
      </Section>

      <Section title="5. Pembagian Data">
        <p>
          Carin <strong>tidak menjual</strong> data Anda dan tidak membagikannya kepada pihak ketiga
          untuk keperluan pemasaran. Data hanya dapat dibagikan jika diwajibkan oleh hukum yang berlaku
          atau untuk mematuhi proses hukum yang sah.
        </p>
      </Section>

      <Section title="6. Penggunaan Data Google">
        <p>
          Data yang diperoleh dari Google hanya digunakan untuk autentikasi (masuk ke Carin) dan
          menampilkan profil Anda di dalam aplikasi. Data Google tidak digunakan untuk tujuan lain,
          tidak dibagikan ke pihak lain, dan tidak dipakai untuk mengiklankan produk. Penggunaan data
          Google kami mengikuti ketentuan Limited Use dari Google API Services User Data Policy.
        </p>
      </Section>

      <Section title="7. Hak Pengguna">
        <p>Anda berhak untuk:</p>
        <Bullets
          items={[
            'Meminta salinan data yang kami simpan tentang Anda',
            'Meminta perbaikan data yang tidak akurat',
            'Meminta penghapusan akun beserta seluruh data di dalamnya',
          ]}
        />
        <p>
          Permintaan dapat dikirimkan ke email kontak di bawah. Kami akan menindaklanjutinya dalam
          waktu yang wajar.
        </p>
      </Section>

      <Section title="8. Cookie dan Token">
        <p>
          Carin menggunakan token sesi (bukan cookie pelacak) untuk mempertahankan status masuk Anda
          setelah login Google. Di perangkat Anda, browser menyimpan subscription notifikasi web push
          agar pengingat yang Anda aktifkan dapat terkirim. Token ini tidak berisi jurnal atau tugas
          Anda dan hanya dipakai untuk keamanan sesi serta pengiriman notifikasi.
        </p>
      </Section>

      <Section title="9. Perubahan Kebijakan">
        <p>
          Kebijakan ini dapat diperbarui sewaktu-waktu. Perubahan penting akan ditampilkan di halaman
          ini beserta tanggal pembaruan. Tanggal &ldquo;Terakhir diperbarui&rdquo; di bagian bawah
          selalu mencerminkan versi terbaru.
        </p>
      </Section>

      <Section title="10. Kontak">
        <p>
          Pertanyaan, permintaan data, atau keluhan mengenai privasi dapat dikirimkan ke:{' '}
          <a href="mailto:muhammadfadhlanaja27@gmail.com" className="text-light-primary underline underline-offset-4 break-all">
            muhammadfadhlanaja27@gmail.com
          </a>
        </p>
      </Section>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Syarat & Ketentuan"
      intro="Syarat ini mengatur penggunaan aplikasi Carin. Dengan menggunakan Carin, Anda dianggap membaca dan menyetujuinya."
    >
      <Section title="1. Penerimaan Syarat">
        <p>
          Dengan mengakses atau menggunakan Carin, Anda menyetujui syarat dan ketentuan ini. Jika Anda
          tidak setuju, mohon untuk tidak menggunakan aplikasi ini.
        </p>
      </Section>

      <Section title="2. Penggunaan yang Diizinkan">
        <p>Carin disediakan untuk keperluan pribadi, yaitu mencatat jurnal, mengelola tugas, dan melihat jadwal sendiri. Anda setuju untuk tidak:</p>
        <Bullets
          items={[
            'Menggunakan Carin untuk aktivitas yang melanggar hukum',
            'Mencoba mengakses data pengguna lain atau sistem aplikasi tanpa izin',
            'Mengganggu atau merusak layanan Carin',
          ]}
        />
      </Section>

      <Section title="3. Tanggung Jawab Akun">
        <p>
          Anda bertanggung jawab atas akun yang terhubung dengan login Google Anda dan atas semua
          aktivitas yang terjadi di dalamnya. Segera beri tahu kami jika Anda mendeteksi penggunaan
          akun yang tidak sah.
        </p>
      </Section>

      <Section title="4. Hak atas Konten Pengguna">
        <p>
          Seluruh jurnal, tugas, dan catatan yang Anda buat tetap milik Anda. Anda memberikan Carin
          hak teknis yang terbatas untuk menyimpan, menampilkan, dan memproses konten tersebut
          sebatas untuk menjalankan layanan.
        </p>
      </Section>

      <Section title="5. Batasan Tanggung Jawab Layanan">
        <p>
          Carin disediakan &ldquo;sebagaimana adanya&rdquo;. Sejauh diizinkan hukum, kami tidak
          bertanggung jawab atas kerugian akibat gangguan layanan, kesalahan pencatatan yang
          disebabkan kelalaian pengguna, atau ketidakmampuan mengakses aplikasi untuk jangka waktu
          tertentu. Anda disarankan tidak hanya mengandalkan satu tempat untuk data penting.
        </p>
      </Section>

      <Section title="6. Penghentian Akun">
        <p>
          Kami dapat menonaktifkan atau menghapus akun yang melanggar syarat ini atau digunakan untuk
          aktivitas ilegal. Anda juga dapat meminta penghapusan akun dan data kapan saja melalui
          email kontak di bawah.
        </p>
      </Section>

      <Section title="7. Perubahan Syarat">
        <p>
          Syarat ini dapat diperubahan sewaktu-waktu. Perubahan akan ditampilkan di halaman ini
          beserta tanggal pembaruan. Penggunaan lanjutan setelah perubahan berarti Anda menyetujui
          versi terbaru.
        </p>
      </Section>

      <Section title="8. Kontak">
        <p>
          Pertanyaan mengenai syarat ini dapat dikirimkan ke:{' '}
          <a href="mailto:muhammadfadhlanaja27@gmail.com" className="text-light-primary underline underline-offset-4 break-all">
            muhammadfadhlanaja27@gmail.com
          </a>
        </p>
      </Section>
    </LegalShell>
  );
}
