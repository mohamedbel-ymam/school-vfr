<?php

namespace Database\Seeders;

use App\Models\AllowedStudent;
use App\Models\Degree;
use App\Support\NameNormalizer;
use Illuminate\Database\Seeder;

class AllowedStudentsSeeder extends Seeder
{
    /**
     * Idempotent seeder loading the 163 authorized students (Tronc Commun, 1BAC SE, 1BAC SM)
     * from the official private contact lists (deduplicated, case/accent normalized).
     */
    public function run(): void
    {
        $degreeMap = $this->resolveDegreeIds();

        $rosterByDegree = [
            'tronc-commun' => [
                ['Abde', 'Rrahmane Essafi'],
                ['Abdellah', 'Bourchad'],
                ['Achraf', 'Ali'],
                ['Adam', 'Ait Alla'],
                ['Afriad', 'Youness'],
                ['Aicha', 'El Achgar'],
                ['Alae', 'Dalil Essakali'],
                ['Amira', 'Ajib'],
                ['Anas', 'Marzaque'],
                ['Anas', 'Sgaid'],
                ['Aya', 'Ait Belkacem'],
                ['Aya', 'Benchiekh'],
                ['Aya', 'Elhoussni'],
                ['Aya', 'Rijal'],
                ['Azghaghe', 'Yahya'],
                ['Basma', 'Latif'],
                ['Chaklati', 'Aya'],
                ['Doaa', 'El Agri'],
                ['Fadil', 'Mohamed Amine'],
                ['Hamidallah', 'Romayssaa'],
                ['Hanane', 'Bassou'],
                ['Ikram', 'El Alaouy'],
                ['Ilyass', 'Laaquil'],
                ['Imrane', 'Sahlaoui'],
                ['Israa', 'Essahili'],
                ['Khadija', 'Ait Ali'],
                ['Khadija', 'Ouâli'],
                ['Laaouane', 'Khadija'],
                ['Laghzali', 'Ali'],
                ['Loay', 'Ghannoum'],
                ['Majda', 'Arjdal'],
                ['Mariem', 'Kibach'],
                ['Marwa', 'Azenmouk'],
                ['Marwa', 'Hosni'],
                ['Meryem', 'Id Bella'],
                ['Mohamed', 'Amine Ait Iazza'],
                ['Mohamed', 'El Alaoui'],
                ['Mohamed', 'Reda El Beniwi'],
                ['Mohamed', 'Reda Elhafiani'],
                ['Mounir', 'Soulayman'],
                ['Nadir', 'Ouhmou'],
                ['Naima', 'Belbatach'],
                ['Niama', 'Benanaya'],
                ['Nouranne', 'Amaarouke'],
                ['Ouways', 'Gourani'],
                ['Rania', 'Ait Alla'],
                ['Ranya', 'Assim'],
                ['Rayan', 'Abahaj'],
                ['Rayhana', 'Mostafi'],
                ['Rhounaim', 'Mohamed Ziad'],
                ['Safaâ', 'El Bahraoui'],
                ['Salma', 'Chahad'],
                ['Salma', 'Guidouni'],
                ['Sanhaji', 'Anass'],
                ['Souhaib', 'Bourdaoui'],
                ['Walid', 'Abbas'],
                ['Yassemine', 'Elhidani'],
                ['Yassine', 'Elbahmani'],
                ['Yassmine', 'Fettouh'],
                ['Youssoufi', 'Yahya'],
                ['Zineb', 'Amchouad'],
                ['Ziyad', 'Abdellah El Moudni'],
                ['Ziyad', 'El Mazni'],
            ],
            'bac1-se' => [
                ['Abde', 'Lkabire Elassali'],
                ['Adam', 'Oukioud'],
                ['Amiri', 'Anas'],
                ['Aya', 'Karwawi'],
                ['Bouga', 'Khadija'],
                ['Boutaina', 'El Jaouhari'],
                ['Cherdadi', 'Anwar'],
                ['El', 'Quossari Monib'],
                ['Essamlali', 'Adam'],
                ['Fatima', 'Ezzahra Mekouar'],
                ['Firdawsse', 'Ouljabousse'],
                ['Hajar', 'El Kalchani'],
                ['Hibatallah', 'Idmbarek'],
                ['Houda', 'Ait Ben Ali'],
                ['Houda', 'Asbah'],
                ['Ilyasse', 'Oufkir'],
                ['Imane', 'Baomar'],
                ['Inesse', 'Hmamy'],
                ['Kenza', 'Nmissa'],
                ['Khassal', 'Mohamed Amine'],
                ['Khattabi', 'Salah Eddine'],
                ['Khawla', 'Essebbar'],
                ['Mabchour', 'Yasmine'],
                ['Marwa', 'Draa'],
                ['Maryam', 'Didou'],
                ['Meryam', 'Ouhadous'],
                ['Mohammed', 'Amine Saber'],
                ['Mouad', 'Sahir'],
                ['Mouna', 'Hassani'],
                ['Mouna', 'Laaouen'],
                ['Nada', 'Sirti'],
                ['Nawfal', 'El Khadri'],
                ['Nizar', 'Boutaj'],
                ['Rayhana', 'Hadbi'],
                ['Rihab', 'Kanni'],
                ['Rihab', 'Touati'],
                ['Rim', 'Bouanane'],
                ['Saad', 'Mekouar'],
                ['Salma', 'Mansour'],
                ['Taghzoute', 'Hiba'],
                ['Wafaa', 'Ait Said'],
                ['Wassim', 'Hansabi'],
                ['Yassine', 'Ait Lahcen'],
                ['حمزة', 'العثماني'],
            ],
            'bac1-sm' => [
                ['Aammar', 'Kafa'],
                ['Aàriche', 'Amina'],
                ['Abali', 'Houda'],
                ['Adam', 'Hamdane'],
                ['Aghoui', 'Yahya'],
                ['Akram', 'Malihi'],
                ['Amine', 'Oussouss'],
                ['Badr', 'Eddinne Fathallah'],
                ['Benzaoui', 'Rania'],
                ['Dib', 'Hajar'],
                ['Douaâ', 'Eladioui'],
                ['Ed-Dafali', 'Aya'],
                ['El', 'Ghazri Salaheddine'],
                ['Faghir', 'Mohamed'],
                ['Fatima', 'Zahra Hosni'],
                ['Ghita', 'Ziraoui'],
                ['Hafsa', 'Ait Taleb'],
                ['Hibatallah', 'Alaa Hamdoun'],
                ['Idarrais', 'Adam'],
                ['Idbenamar', 'Maryame'],
                ['Ihssane', 'Bazgour'],
                ['Ilyas', 'Mahraz'],
                ['Intissar', 'El Jaouhari'],
                ['Israa', 'El Hattab'],
                ['Khadija', 'Oumaya'],
                ['Lamiaa', 'Erafii'],
                ['Malak', 'Hafyd'],
                ['Malak', 'Laouziri'],
                ['Manal', 'Kermssy'],
                ['Maria', 'Aouinait'],
                ['Mariame', 'Ouzzine'],
                ['Marwa', 'Bouchahra'],
                ['Marwa', 'Zahhaf'],
                ['Meriem', 'Loufrani'],
                ['Meryem', 'Lachgar'],
                ['Mohamed', 'Rayan Elakri'],
                ['Mohamed', 'Yarziz'],
                ['Mouad', 'Mouayad'],
                ['Mounjim', 'Mouad'],
                ['Nabil', 'Mahdaoui'],
                ['Nammas', 'Lina'],
                ['Raho', 'Mohamed Amine'],
                ['Rania', 'Elkadim'],
                ['Reda', 'Elkhatiri'],
                ['Said', 'Sebbarh'],
                ['Salah', 'Eddine Cherqui'],
                ['Samir', 'Rayhana'],
                ['Talib', 'Hafsa'],
                ['Tasnim', 'Wassou'],
                ['Wiam', 'Amajout'],
                ['Wiam', 'Dasser'],
                ['Wiam', 'Elômari'],
                ['Yahya', 'Karimeddine'],
                ['Yassmin', 'Farrak'],
                ['Zainab', 'Elalaoui'],
                ['Ziad', 'El Khamlichi'],
            ],
        ];

        $inserted = 0;
        $skipped  = 0;

        foreach ($rosterByDegree as $slug => $students) {
            $degreeId = $degreeMap[$slug] ?? null;

            foreach ($students as [$firstName, $lastName]) {
                $fullName   = NameNormalizer::combine($firstName, $lastName);
                $normalized = NameNormalizer::normalize($fullName);
                $candidates = NameNormalizer::candidates($firstName, $lastName);

                $existing = AllowedStudent::query()
                    ->whereIn('normalized_name', $candidates)
                    ->first();

                if ($existing) {
                    if ($existing->degree_id === null && $degreeId !== null) {
                        $existing->update(['degree_id' => $degreeId]);
                    }
                    $skipped++;
                    continue;
                }

                AllowedStudent::create([
                    'first_name'      => $firstName,
                    'last_name'       => $lastName,
                    'full_name'       => $fullName,
                    'normalized_name' => $normalized,
                    'degree_id'       => $degreeId,
                    'status'          => AllowedStudent::STATUS_AVAILABLE,
                ]);
                $inserted++;
            }
        }

        if ($this->command) {
            $this->command->info("AllowedStudentsSeeder: {$inserted} ajouté(s), {$skipped} déjà présent(s).");
        }
    }

    /**
     * Resolve degree IDs safely by slug first, then by accent/case-insensitive name fallback.
     *
     * @return array<string, int|null>
     */
    private function resolveDegreeIds(): array
    {
        $degrees = Degree::all(['id', 'name', 'slug']);
        $map = [
            'tronc-commun' => null,
            'bac1-se'      => null,
            'bac1-sm'      => null,
        ];

        foreach ($degrees as $deg) {
            $slug = strtolower(trim((string) ($deg->slug ?? '')));
            $name = NameNormalizer::normalize((string) $deg->name);

            if ($slug === 'tronc-commun' || str_contains($name, 'tronc commun')) {
                $map['tronc-commun'] ??= $deg->id;
            } elseif ($slug === 'bac1-se' || (str_contains($name, 'bac') && str_contains($name, 'exp'))) {
                $map['bac1-se'] ??= $deg->id;
            } elseif ($slug === 'bac1-sm' || (str_contains($name, 'bac') && str_contains($name, 'math'))) {
                $map['bac1-sm'] ??= $deg->id;
            }
        }

        return $map;
    }
}
