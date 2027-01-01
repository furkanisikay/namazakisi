import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Czasy modlitw i kierunek kibli są obliczane na podstawie lokalizacji.',
    gizlilik: 'Lokalizacja nigdy nie jest wysyłana na nasze serwery ani udostępniana innym.',
    izinYok: 'Nie przyznano dostępu do lokalizacji.',
    izinKapali: 'Dostęp do lokalizacji jest wyłączony. Możesz go włączyć w Ustawieniach lub wybrać miasto.',
    bulunamadi: 'Nie udało się ustalić lokalizacji. Wybierz miasto.',
    izinOkunamadi: 'Nie udało się odczytać dostępu do lokalizacji. Wybierz miasto.',
    bulunduguYer: 'Twoja lokalizacja',
    sehirBaslik: 'Wybierz miasto',
    sehirArayin: 'Szukaj miasta',
    turkiye: 'Turcja',
    baskaUlke: 'Inny kraj',
    yontemNotu: 'Metodę obliczeń możesz później zmienić w Ustawienia › Czasy modlitw › Metoda obliczeń.',
    yontem: 'Metoda obliczeń: {yontem}',
  },
  seccade: {
    serin: 'Rozłóż dywanik modlitewny',
    kible: 'Kibla, gdy telefon jest skierowany na południe',
  },
  haber: {
    soru: 'Powiadomimy, gdy zaczyna się czas modlitwy i zanim się skończy.',
    verin: 'Zezwól na powiadomienia',
    simdiDegil: 'Pomiń na razie',
    vermeyecegiz: 'Powiadomienia wyłączone',
  },
  duzey: {
    dinleyin: 'Posłuchaj',
  },
  dugme: {
    konumBulunuyor: 'Ustalanie lokalizacji',
    konumumuBulun: 'Znajdź moją lokalizację',
    sehrimiKendimSecerim: 'Wybiorę miasto ręcznie',
  },
  kayitHatasi: 'Nie udało się zapisać ustawień. Spróbuj ponownie.',
};
