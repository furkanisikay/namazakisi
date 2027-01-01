import type { Sozluk } from '../tr';

export const kurulum: Sozluk['kurulum'] = {
  konum: {
    soru: 'Os horários das orações e a direção da Quibla são calculados a partir da sua localização.',
    gizlilik: 'A sua localização nunca é enviada para os nossos servidores nem partilhada com terceiros.',
    izinYok: 'A autorização de localização não foi concedida.',
    izinKapali: 'A autorização de localização está desativada. Pode ativá-la nas Definições ou escolher uma cidade.',
    bulunamadi: 'Não foi possível encontrar a sua localização. Escolha a sua cidade.',
    izinOkunamadi: 'Não foi possível ler a autorização de localização. Escolha a sua cidade.',
    bulunduguYer: 'A sua localização',
    sehirBaslik: 'Escolha a sua cidade',
    sehirArayin: 'Pesquisar uma cidade',
    turkiye: 'Turquia',
    baskaUlke: 'Outro país',
    yontemNotu: 'Pode alterar o método de cálculo mais tarde em Definições › Horários das orações › Método de cálculo.',
    yontem: 'Método de cálculo: {yontem}',
  },
  seccade: {
    serin: 'Estenda o seu tapete de oração',
    kible: 'Qibla, com o telefone voltado para o sul',
  },
  haber: {
    soru: 'Avisamos quando começa a hora de uma oração e antes de terminar.',
    verin: 'Permitir notificações',
    simdiDegil: 'Ignorar por agora',
    vermeyecegiz: 'Notificações desativadas',
  },
  duzey: {
    dinleyin: 'Ouvir',
  },
  dugme: {
    konumBulunuyor: 'A obter a localização',
    konumumuBulun: 'Encontrar a minha localização',
    sehrimiKendimSecerim: 'Escolho eu a cidade',
  },
  kayitHatasi: 'Não foi possível guardar as definições. Tente novamente.',
};
