import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Check, ArrowRight, Music2 } from 'lucide-react'
import { useSocket } from '../hooks/useSocket'
import Layout from '../components/Layout'
import Card from '../components/Card'
import Button from '../components/Button'
import NowPlaying from '../components/NowPlaying'
import {
  VinylClayIllustration,
  HeadphonesClayIllustration,
  NoteClayIllustration,
} from '../components/ClayMusicIllustrations'

const MARQUEE_ITEMS = [
  'Lo-fi Study',
  'Antrean Real-time',
  'Acoustic Indie',
  'Kuota Adil',
  'Pop Indonesia',
  'Campus Playlist',
  'Jazz Santai',
  'Moderasi Kampus',
]

const FEATURES = [
  {
    title: 'Cari Lagu Instan',
    desc: 'Pencarian YouTube langsung di dalam aplikasi tanpa perlu salin-tempel tautan secara manual.',
    tag: 'Pencarian',
    bg: 'var(--color-powder-blue)',
  },
  {
    title: 'Antrean Real-time',
    desc: 'Pantau lagu yang sedang diputar dan urutan antrean speaker kampus secara langsung.',
    tag: 'Sinkron',
    bg: 'var(--color-mint-wash)',
  },
  {
    title: 'Kuota & Cooldown',
    desc: 'Sistem kuota harian dan jeda antar-request memastikan semua mahasiswa kebagian giliran.',
    tag: 'Adil',
    bg: 'var(--color-lavender-wash)',
  },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Masuk dengan NIM',
    desc: 'Buat akun mahasiswa dalam hitungan detik untuk membuka kuota request harian yang lebih besar.',
    bg: 'var(--color-powder-blue)',
  },
  {
    step: '02',
    title: 'Ajukan lagu favorit',
    desc: 'Pilih lagu dari hasil pencarian YouTube atau langsung dari kategori suasana belajar kampus.',
    bg: 'var(--color-mint-wash)',
  },
  {
    step: '03',
    title: 'Nikmati bersama',
    desc: 'Pantau status persetujuan dan giliran lagumu secara real-time hingga diputar di speaker.',
    bg: 'var(--color-lavender-wash)',
  },
]

const CATEGORY_TILES = [
  {
    title: 'Lo-fi Study',
    subtitle: 'Musik tenang untuk fokus mengerjakan tugas.',
    query: 'lofi hip hop study beats',
    bg: 'var(--gradient-violet-gradient)',
  },
  {
    title: 'Acoustic Indie',
    subtitle: 'Akustik santai dan indie lokal pilihan.',
    query: 'indie indonesia akustik',
    bg: 'var(--color-mint-wash)',
  },
  {
    title: 'Pop Indonesia',
    subtitle: 'Lagu populer yang akrab di telinga mahasiswa.',
    query: 'lagu pop indonesia hits',
    bg: 'var(--gradient-aqua-gradient)',
  },
  {
    title: 'Jazz Santai',
    subtitle: 'Instrumen hangat untuk suasana sore kampus.',
    query: 'jazz instrumental coffee',
    bg: 'var(--gradient-solar-gradient)',
  },
]

const FAQ_ITEMS = [
  {
    q: 'Berapa kuota request lagu per hari?',
    a: 'Pengunjung Guest mendapat kuota harian terbatas, sedangkan akun Mahasiswa yang masuk dengan NIM mendapat kuota lebih besar dan jeda cooldown lebih singkat.',
  },
  {
    q: 'Apakah lagu yang diajukan langsung diputar?',
    a: 'Tergantung mode moderasi kampus. Lagu dapat langsung masuk antrean atau menunggu persetujuan singkat dari Admin sebelum diputar berurutan.',
  },
  {
    q: 'Apa yang diputar jika antrean sedang kosong?',
    a: 'Sistem akan memutar Campus Playlist secara otomatis agar suasana kampus tetap hidup sepanjang jam operasional.',
  },
  {
    q: 'Apakah saya harus daftar akun untuk mencoba?',
    a: 'Tidak wajib. Anda bisa mencoba langsung lewat mode Guest, namun akun Mahasiswa memberikan kuota lebih banyak, riwayat request, dan notifikasi real-time.',
  },
]

export default function Landing() {
  const { playerState, queue } = useSocket()
  const [openFaq, setOpenFaq] = useState(0)

  const isLive =
    playerState?.track && (playerState?.status === 'PLAYING' || playerState?.status === 'PAUSED')

  return (
    <Layout landingMode>
      <div className="space-y-20 sm:space-y-28">
        {/* Hero — Geniestudio Centered Editorial Stack + Floating 3D Clay Objects */}
        <section className="relative pt-4 sm:pt-12 pb-2 text-center max-w-5xl mx-auto px-1 sm:px-10">
          {/* Desktop Floating 3D Clay Objects (isolated on sky canvas, no card/shadow) */}
          <div className="hidden lg:block absolute -left-8 top-10 pointer-events-none select-none pm-animate-float-slow">
            <VinylClayIllustration className="w-32 h-32" />
          </div>
          <div className="hidden lg:block absolute -right-8 top-14 pointer-events-none select-none pm-animate-float">
            <HeadphonesClayIllustration className="w-32 h-32" />
          </div>
          <div className="hidden lg:block absolute right-12 -bottom-4 pointer-events-none select-none pm-animate-float-slow">
            <NoteClayIllustration className="w-20 h-20" />
          </div>

          <div className="relative space-y-6 sm:space-y-7 max-w-4xl mx-auto">
            <div>
              <span className="inline-block px-4 py-1.5 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[13px] font-medium">
                Platform Musik Kampus Bersama
              </span>
            </div>

            <h1 className="pm-hero-title">
              Suara kampus,{' '}
              <span className="text-[var(--color-sky-blue)]">pilihanmu.</span>
            </h1>

            <p className="text-[17px] sm:text-[18px] leading-[1.45] text-[var(--text-graphite)] max-w-xl mx-auto px-2 sm:px-0">
              PrimaMusic menghubungkan ruang belajar dan nongkrong kampus lewat playlist
              kolaboratif. Ajukan lagu dari YouTube dan pantau antrean secara real-time.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pt-2 px-4 sm:px-0">
              <Link to="/register" className="w-full sm:w-auto">
                <Button variant="primary" size="lg" className="w-full sm:w-auto">
                  Daftar Mahasiswa
                </Button>
              </Link>
              <Link to="/request" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                  Coba Mode Guest
                </Button>
              </Link>
            </div>

            {/* Mobile Floating 3D Trio — keeps mobile lively without overlapping text */}
            <div className="flex lg:hidden items-center justify-center gap-6 pt-4 pointer-events-none select-none">
              <div className="pm-animate-float-slow">
                <VinylClayIllustration className="w-16 h-16" />
              </div>
              <div className="pm-animate-float">
                <NoteClayIllustration className="w-14 h-14" />
              </div>
              <div className="pm-animate-float-slow">
                <HeadphonesClayIllustration className="w-16 h-16" />
              </div>
            </div>
          </div>
        </section>

        {/* Geniestudio Continuous Horizontal Marquee Strip (no card wrapper) */}
        <section className="overflow-hidden py-2 -mx-4 sm:mx-0" aria-label="Sorotan PrimaMusic">
          <div className="pm-marquee-track gap-8 sm:gap-12 items-center">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((label, idx) => (
              <span
                key={`${label}-${idx}`}
                className="inline-flex items-center gap-3 text-[16px] sm:text-[18px] font-medium text-[var(--text-graphite)] whitespace-nowrap select-none"
              >
                <span className="w-2 h-2 rounded-full bg-[var(--color-sky-blue)]" />
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* Live Product Preview — Iris Blue Gradient Border Frame */}
        <section id="live-preview" className="max-w-4xl mx-auto">
          {isLive ? (
            <NowPlaying playerState={playerState} />
          ) : (
            <div className="pm-iris-frame">
              <Card padding="p-6 sm:p-10" className="rounded-[24px]">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
                  <div className="md:col-span-5">
                    <div className="aspect-video md:aspect-square rounded-[24px] bg-[var(--color-powder-blue)] flex flex-col items-center justify-center gap-3 p-6 text-center">
                      <Music2 className="w-10 h-10 text-[var(--color-iris-blue)]" strokeWidth={1.5} />
                      <p className="text-[15px] font-medium text-[var(--text-ink)]">
                        Speaker Kampus Siap
                      </p>
                      <span className="text-[12px] px-3 py-1 rounded-[var(--radius-tags)] bg-[var(--bg-card)] text-[var(--text-graphite)]">
                        {queue.length} lagu dalam antrean
                      </span>
                    </div>
                  </div>
                  <div className="md:col-span-7 space-y-4 text-center md:text-left">
                    <span className="inline-block px-3.5 py-1 rounded-[var(--radius-tags)] bg-[var(--color-mint-wash)] text-[var(--text-ink)] text-[12px] font-medium">
                      Real-time Campus Player
                    </span>
                    <h2 className="pm-heading">
                      Satu speaker kampus, dikurasi bersama seluruh mahasiswa.
                    </h2>
                    <p className="text-[16px] text-[var(--text-graphite)] leading-[1.45]">
                      Begitu lagu disetujui, sistem otomatis memasukkannya ke antrean dan
                      menampilkan progres pemutaran secara langsung kepada semua pengguna.
                    </p>
                    <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-1">
                      <Link to="/register">
                        <Button variant="primary" size="sm">
                          Buat Akun Gratis
                        </Button>
                      </Link>
                      <Link to="/request">
                        <Button variant="secondary" size="sm">
                          Lihat Antrean
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </section>

        {/* Feature Cards — Pure Bone White, 32px Radius, No Border/Shadow */}
        <section id="fitur" className="space-y-10 sm:space-y-12 scroll-mt-24">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="pm-heading-lg">Dirancang untuk ruang bersama</h2>
            <p className="text-[17px] sm:text-[18px] text-[var(--text-graphite)]">
              Fitur ringkas yang menjaga musik kampus tetap hidup, tertib, dan adil bagi semua.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((item) => (
              <Card key={item.title} padding="p-7 sm:p-10" className="space-y-4">
                <span
                  className="inline-block px-3.5 py-1 rounded-[var(--radius-tags)] text-[12px] font-medium text-[var(--text-ink)]"
                  style={{ backgroundColor: item.bg }}
                >
                  {item.tag}
                </span>
                <h3 className="pm-heading text-[var(--text-ink)]">{item.title}</h3>
                <p className="text-[16px] text-[var(--text-graphite)] leading-[1.45]">
                  {item.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="cara-kerja" className="space-y-10 sm:space-y-12 scroll-mt-24">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="pm-heading-lg">Tiga langkah sederhana</h2>
            <p className="text-[17px] sm:text-[18px] text-[var(--text-graphite)]">
              Dari pencarian hingga diputar di speaker kampus dalam hitungan detik.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <Card key={item.step} padding="p-7 sm:p-10" className="space-y-4">
                <span
                  className="inline-block px-3.5 py-1 rounded-[var(--radius-tags)] text-[12px] font-medium text-[var(--text-ink)]"
                  style={{ backgroundColor: item.bg }}
                >
                  Langkah {item.step}
                </span>
                <h3 className="pm-heading text-[var(--text-ink)]">{item.title}</h3>
                <p className="text-[16px] text-[var(--text-graphite)] leading-[1.45]">
                  {item.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Guest vs Mahasiswa Comparison */}
        <section id="keunggulan" className="space-y-10 sm:space-y-12 scroll-mt-24">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="pm-heading-lg">Lebih maksimal dengan akun Mahasiswa</h2>
            <p className="text-[17px] sm:text-[18px] text-[var(--text-graphite)]">
              Coba langsung sebagai Guest, atau masuk dengan NIM untuk akses penuh.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <Card padding="p-7 sm:p-10" className="space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <span className="inline-block px-3.5 py-1 rounded-[var(--radius-tags)] bg-[var(--bg-subtle)] text-[var(--text-graphite)] text-[12px] font-medium">
                  Pengunjung (Guest)
                </span>
                <h3 className="pm-heading">Akses Cepat Tanpa Daftar</h3>
                <p className="text-[15px] text-[var(--text-graphite)]">
                  Cocok untuk mencoba sistem request lagu secara instan di tempat.
                </p>
                <ul className="space-y-2.5 text-[15px] text-[var(--text-graphite)] pt-2">
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                    Cari &amp; ajukan lagu dari YouTube
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                    Kuota harian terbatas &amp; cooldown standar
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                    Sesi tersimpan sementara di browser
                  </li>
                </ul>
              </div>
              <Link to="/request" className="block pt-2">
                <Button variant="secondary" size="md" className="w-full">
                  Coba Mode Guest
                </Button>
              </Link>
            </Card>

            <div className="pm-iris-frame">
              <Card
                padding="p-7 sm:p-10"
                className="h-full space-y-6 flex flex-col justify-between rounded-[24px]"
              >
                <div className="space-y-4">
                  <span className="inline-block px-3.5 py-1 rounded-[var(--radius-tags)] bg-[var(--color-powder-blue)] text-[var(--text-ink)] text-[12px] font-medium">
                    Direkomendasikan · Mahasiswa
                  </span>
                  <h3 className="pm-heading">Akun Mahasiswa (NIM)</h3>
                  <p className="text-[15px] text-[var(--text-graphite)]">
                    Dashboard pribadi, kuota harian lebih besar, dan riwayat tersimpan rapi.
                  </p>
                  <ul className="space-y-2.5 text-[15px] text-[var(--text-ink)] pt-2">
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                      Kuota request lebih besar &amp; cooldown singkat
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                      Dashboard pribadi &amp; statistik request
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-[var(--color-iris-blue)] flex-shrink-0" />
                      Notifikasi status persetujuan real-time
                    </li>
                  </ul>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <Link to="/register" className="flex-1">
                    <Button variant="primary" size="md" className="w-full">
                      Daftar Mahasiswa
                    </Button>
                  </Link>
                  <Link to="/login" className="flex-1">
                    <Button variant="secondary" size="md" className="w-full">
                      Masuk
                    </Button>
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Pastel Category Showcase Tiles (no border, generous 40px padding) */}
        <section className="space-y-10 sm:space-y-12">
          <div className="text-center space-y-3">
            <h2 className="pm-heading-lg">Pilih suasana musikmu</h2>
            <p className="text-[17px] sm:text-[18px] text-[var(--text-graphite)]">
              Ketuk salah satu kategori untuk langsung menjelajahi lagu sesuai mood.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {CATEGORY_TILES.map((tile) => (
              <Link
                key={tile.title}
                to={`/request?q=${encodeURIComponent(tile.query)}`}
                style={{ background: tile.bg }}
                className="group block text-left rounded-[var(--radius-cards)] p-8 sm:p-10 space-y-3 hover:scale-[1.015] transition-transform"
              >
                <div className="flex items-center justify-between">
                  <h3 className="pm-subheading text-[var(--text-ink)]">{tile.title}</h3>
                  <ArrowRight className="w-4 h-4 text-[var(--text-graphite)] group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
                </div>
                <p className="text-[14px] text-[var(--text-graphite)] leading-[1.45]">
                  {tile.subtitle}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* FAQ Accordion — 32px Radius, 40px Padding, No Border */}
        <section id="faq" className="max-w-3xl mx-auto space-y-4 scroll-mt-24">
          <h2 className="pm-heading-lg text-center mb-8">Pertanyaan Umum</h2>
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx
            return (
              <div
                key={item.q}
                className="pm-card p-6 sm:p-10 cursor-pointer"
                onClick={() => setOpenFaq(isOpen ? -1 : idx)}
              >
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-[17px] sm:text-[20px] font-medium text-[var(--text-ink)]">
                    {item.q}
                  </h3>
                  <ChevronDown
                    className={`w-5 h-5 text-[var(--text-graphite)] flex-shrink-0 transition-transform duration-500 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
                <div className="pm-accordion-body" data-open={isOpen}>
                  <div className="pm-accordion-inner">
                    <p className="pt-3 text-[16px] text-[var(--text-fog)] leading-[1.5]">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </section>

        {/* Closing CTA Card */}
        <section>
          <Card padding="p-8 sm:p-14" className="relative overflow-hidden text-center space-y-6">
            <div className="hidden md:block absolute -left-8 -bottom-8 opacity-65 pointer-events-none select-none pm-animate-float-slow">
              <VinylClayIllustration className="w-36 h-36" />
            </div>
            <div className="hidden md:block absolute -right-6 -top-6 opacity-65 pointer-events-none select-none pm-animate-float">
              <HeadphonesClayIllustration className="w-32 h-32" />
            </div>

            <div className="relative space-y-6">
              <h2 className="pm-display">Siap bikin suasana kampus lebih hidup?</h2>
              <p className="text-[17px] sm:text-[18px] text-[var(--text-graphite)] max-w-lg mx-auto">
                Masuk atau daftar dengan NIM untuk menikmati kuota harian lebih besar dan pantau
                setiap lagu pilihanmu.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link to="/register" className="w-full sm:w-auto">
                  <Button variant="primary" size="lg" className="w-full sm:w-auto">
                    Daftar Mahasiswa
                  </Button>
                </Link>
                <Link to="/login" className="w-full sm:w-auto">
                  <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                    Masuk Akun
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </section>
      </div>
    </Layout>
  )
}
