<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Sample data used by "Isi Data Dummy", the rehearsal (simulation) pool and new events.
 * Ported 1:1 from the original generator so the generated names, badges and units stay identical.
 */
final class DemoData
{
    private const UNITS = [
        'Produksi', 'Teknik & Pemeliharaan', 'Keuangan & Akuntansi', 'SDM & Umum', 'K3 & Lingkungan',
        'Pengadaan', 'Pemasaran', 'Logistik & Distribusi', 'Perencanaan & Pengembangan',
        'Teknologi Informasi', 'Sekretariat Perusahaan', 'Jaminan Kualitas',
    ];

    private const FIRST_MALE = [
        'Teuku', 'Muhammad', 'Cut', 'Ahmad', 'Rizki', 'Fauzan', 'Syahrul', 'Budi', 'Hendra', 'Zulkifli',
        'Ilham', 'Arif', 'Dedi', 'Ridwan', 'Fadli', 'Rahmat', 'Yusri', 'Salman', 'Ismail', 'Taufik',
        'Muzakkir', 'Haris', 'Nanda', 'Reza', 'Farhan', 'Surya', 'Agus', 'Eko', 'Iqbal', 'Rizal',
        'Saiful', 'Bambang', 'Hidayat', 'Khairul', 'Maulana', 'Arman', 'Fajar', 'Bayu', 'Galih', 'Dimas',
    ];

    private const FIRST_FEMALE = [
        'Cut', 'Siti', 'Nurul', 'Dewi', 'Putri', 'Intan', 'Rina', 'Ayu', 'Nadia', 'Fitri',
        'Laila', 'Rahma', 'Sarah', 'Dina', 'Maya', 'Wulan', 'Tiara', 'Anisa', 'Farah', 'Syifa',
        'Yulia', 'Mila', 'Nisa', 'Aisyah', 'Kartika', 'Ratna', 'Siska', 'Vina', 'Mega', 'Indah',
    ];

    private const LAST = [
        'Iskandar', 'Fauzi', 'Ramadhan', 'Hidayat', 'Pratama', 'Saputra', 'Setiawan', 'Santoso', 'Wijaya', 'Nugroho',
        'Syahputra', 'Maulana', 'Nasution', 'Lubis', 'Harahap', 'Siregar', 'Kusuma', 'Permana', 'Gunawan', 'Hakim',
        'Zainal', 'Mansur', 'Yusuf', 'Ibrahim', 'Rahman', 'Malik', 'Aziz', 'Hasan', 'Usman', 'Basri',
        'Maharani', 'Puspita', 'Lestari', 'Handayani', 'Rahayu', 'Wulandari', 'Safitri', 'Amalia', 'Sari', 'Pertiwi',
        'Meutia', 'Nyak', 'Aulia', 'Khairina', 'Fadhilah', 'Azzahra', 'Hasanah', 'Nurmala', 'Mulyani', 'Kurniawan',
    ];

    /**
     * @return list<array{no: int, name: string, badge: string, unit_kerja: string, card_number: string, category: string, attended: bool, hat_distributed: bool, offset_seconds: int}>
     */
    public static function participants(
        int $total,
        string $badgePrefix = '001',
        string $cardPrefix = '00091',
        float $tkoRatio = 0.7,
    ): array {
        $tkoCount = (int) round($total * $tkoRatio);
        $rows = [];

        for ($i = 0; $i < $total; $i++) {
            $names = $i % 3 === 1 ? self::FIRST_FEMALE : self::FIRST_MALE;
            $first = $names[($i * 7 + intdiv($i, 5)) % count($names)];
            $last = self::LAST[($i * 11 + intdiv($i, 3)) % count(self::LAST)];
            $middle = $i % 13 === 0 ? ' '.self::LAST[($i * 3 + 7) % count(self::LAST)] : '';
            $category = $i < $tkoCount ? 'TKO' : 'TKNO';
            $attended = $i % 10 < 7; // 70% already checked in, for a lively dashboard preview

            $rows[] = [
                'no' => $i + 1,
                'name' => trim((string) preg_replace('/\s+/', ' ', $first.$middle.' '.$last)),
                'badge' => $badgePrefix.substr(str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT), 1),
                'unit_kerja' => self::UNITS[($i * 5 + intdiv($i, 11)) % count(self::UNITS)],
                'card_number' => $cardPrefix.(10000 + $i + 1),
                'category' => $category,
                'attended' => $attended,
                'hat_distributed' => $category === 'TKO' && $attended && $i % 5 < 3,
                'offset_seconds' => ($total - $i) * 18,
            ];
        }

        return $rows;
    }

    /** Prize categories created for a brand-new event. @return list<array<string, mixed>> */
    public static function defaultPrizes(): array
    {
        return [
            self::prize('Hadiah 6', 'Jam Tangan', 'Jam tangan eksklusif edisi apresiasi karyawan PT Pupuk Iskandar Muda.', 5, 'watch', 'ROYAL_BLUE', 'CLASSIC'),
            self::prize('Hadiah 5', 'Tablet', 'Tablet layar lebar performa tinggi untuk produktivitas dan hiburan keluarga.', 4, 'tablet', 'ROYAL_BLUE', 'CLASSIC'),
            self::prize('Hadiah 4', 'Smartphone', 'Smartphone flagship kamera profesional edisi titanium.', 3, 'smartphone', 'SAPPHIRE', 'CINEMATIC', false, 'prize_smartphone_1797821031499.jpg'),
            self::prize('Hadiah 3', 'Smart TV 55 Inch', 'Televisi pintar Ultra HD 4K 55 inci dengan layar tanpa bingkai.', 2, 'tv', 'SAPPHIRE', 'CINEMATIC', false, 'prize_smart_tv_1797821031392.jpg'),
            self::prize('Hadiah 2', 'Laptop', 'Laptop ultrathin berbahan aluminium premium untuk kinerja maksimal.', 1, 'laptop', 'SAPPHIRE', 'CINEMATIC', false, 'prize_laptop_1797821033574.jpg'),
            self::prize('Hadiah 1', 'Sepeda Motor', 'Sepeda motor matic modern warna biru metalik edisi spesial.', 1, 'motor', 'GOLD_PRESTIGE', 'CINEMATIC', false, 'prize_motor_1797821031716.jpg'),
            self::prize('Grand Door Prize', 'Mobil', 'Hadiah utama SUV modern warna putih mutiara untuk satu karyawan beruntung.', 1, 'car', 'GOLD_PRESTIGE', 'GOLDEN_MOMENT', true, 'prize_mobil_grand_1797821031988.jpg'),
        ];
    }

    /** Five door prizes added by "Isi Data Dummy" to an event without prizes. @return list<array<string, mixed>> */
    public static function doorPrizes(): array
    {
        return [
            self::prize('Door Prize 1', 'Rice Cooker', 'Rice cooker digital multifungsi untuk kebutuhan rumah tangga sehari-hari.', 5, 'gift', 'ROYAL_BLUE', 'CLASSIC'),
            self::prize('Door Prize 2', 'Blender', 'Blender kaca berdaya tinggi dengan pisau stainless steel.', 4, 'gift', 'ROYAL_BLUE', 'CLASSIC'),
            self::prize('Door Prize 3', 'Setrika Uap', 'Setrika uap modern dengan pengatur suhu presisi.', 3, 'gift', 'SAPPHIRE', 'CINEMATIC'),
            self::prize('Door Prize 4', 'Kipas Angin Berdiri', 'Kipas angin berdiri hemat listrik dengan ayunan otomatis.', 2, 'gift', 'SAPPHIRE', 'CINEMATIC'),
            self::prize('Door Prize 5', 'Mesin Cuci', 'Mesin cuci front loading kapasitas 8 kg hemat air dan energi.', 1, 'gift', 'GOLD_PRESTIGE', 'GOLDEN_MOMENT'),
        ];
    }

    /** @return array<string, mixed> */
    private static function prize(
        string $tier,
        string $product,
        string $description,
        int $quota,
        string $icon,
        string $theme,
        string $animation,
        bool $grand = false,
        ?string $image = null,
    ): array {
        return [
            'tier_name' => $tier,
            'product_name' => $product,
            'description' => $description,
            'quota' => $quota,
            'svg_key' => $icon,
            'card_theme' => $theme,
            'animation_preset' => $animation,
            'is_grand_prize' => $grand,
            'image_url' => $image ? "/images/{$image}" : null,
        ];
    }
}
