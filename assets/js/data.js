/* Bronson: контакты, услуги, мастера, отзывы. */
window.BR = window.BR || {};

BR.SHOP = {
  name: 'Bronson',
  kind: 'Барбершоп',
  city: 'Каспийск',
  street: 'проспект Акулиничева, 8',
  floor: 'первый этаж',
  district: 'Центральный микрорайон',
  postal: '368300',
  phone: '+79674029444',
  phoneHuman: '+7 967 402-94-44',
  whatsapp: 'https://wa.me/79674029444',
  telegram: 'https://t.me/+79674029444',
  open: 10 * 60,
  close: 20 * 60,
  step: 30,
  daysAhead: 14,
  geo: { lat: 42.902127, lon: 47.62654 },
  /* ключ JavaScript API Яндекс Карт (developer.tech.yandex.ru) */
  yandexKey: '',
  /* true: пометки «Пример сайта», запись никуда не уходит */
  demo: true,
  links: {
    gis: 'https://2gis.ru/kaspiysk/firm/70000001031463624',
    gisReviews: 'https://2gis.ru/kaspiysk/firm/70000001031463624/tab/reviews',
    gisRoute: 'https://2gis.ru/kaspiysk/directions/points/%7C47.62654%2C42.902127%3B70000001031463624',
    yandex: 'https://yandex.ru/maps/org/bronson/53131071226/',
    yandexRoute: 'https://yandex.ru/maps/?rtext=~42.902127%2C47.62654&rtt=auto',
    yclients: 'https://n278955.yclients.ru/'
  },
  ratings: {
    gis: { value: '5,0', votes: 503 },
    yandex: { value: '5,0', votes: 231, award: 'Хорошее место 2026' }
  }
};

BR.CATEGORIES = [
  { id: 'hair', title: 'Стрижки', kind: 'barber' },
  { id: 'beard', title: 'Борода и бритьё', kind: 'barber' },
  { id: 'care', title: 'Уход', kind: 'barber' },
  { id: 'nails', title: 'Ногти', kind: 'nails' }
];

/* Прейскурант TOP BARBER. dur: длительность в минутах, по ней считаются окна записи. */
BR.SERVICES = [
  { id: 'cut', cat: 'hair', title: 'Стрижка взрослая', price: 1600, dur: 60 },
  { id: 'cut-scissors', cat: 'hair', title: 'Стрижка ножницами', price: 1800, dur: 60 },
  { id: 'cut-beard', cat: 'hair', title: 'Стрижка взрослая + стрижка усов и бороды', price: 3000, dur: 90 },
  { id: 'clipper-two', cat: 'hair', title: 'Стрижка под машинку (две насадки)', price: 900, dur: 30 },
  { id: 'clipper-one', cat: 'hair', title: 'Бритьё под машинку (одна насадка)', price: 700, dur: 30 },
  { id: 'edge-full', cat: 'hair', title: 'Окантовка с подборкой', price: 800, dur: 30 },
  { id: 'edge', cat: 'hair', title: 'Окантовка по краевой', price: 400, dur: 15 },
  { id: 'wash', cat: 'hair', title: 'Мытьё и укладка волос', price: 600, dur: 30 },

  { id: 'beard', cat: 'beard', title: 'Стрижка усов и бороды', price: 1400, dur: 45 },
  { id: 'razor', cat: 'beard', title: 'Бритьё опасным лезвием', price: 1600, dur: 45 },
  { id: 'shaver-head', cat: 'beard', title: 'Бритьё шейвером (голова)', price: 1000, dur: 30 },
  { id: 'shaver-beard', cat: 'beard', title: 'Бритьё шейвером (борода)', price: 800, dur: 30 },
  { id: 'grey-beard', cat: 'beard', title: 'Камуфляж седины KEUNE (борода)', price: 1100, dur: 30 },
  { id: 'grey-head', cat: 'beard', title: 'Камуфляж седины KEUNE (голова)', price: 1200, dur: 30 },

  { id: 'detox', cat: 'care', title: 'Детокс-уход за бородой и кожей лица', price: 1200, dur: 30 },
  { id: 'spa-london', cat: 'care', title: 'Премиальная SPA-процедура (London)', price: 1500, dur: 45 },
  { id: 'black-mask', cat: 'care', title: 'Black Mask', price: 1500, dur: 30 },
  { id: 'spa-head', cat: 'care', title: 'SPA — премиальный уход для головы', price: 800, dur: 30 },
  { id: 'spa-face', cat: 'care', title: 'SPA — премиальный уход для лица', price: 800, dur: 30 },
  { id: 'wax', cat: 'care', title: 'Удаление волос воском', price: 500, dur: 15 },
  { id: 'wax-nose', cat: 'care', title: 'Удаление волос воском (нос, уши)', price: 300, dur: 15 },

  { id: 'manicure', cat: 'nails', title: 'Маникюр комбинированный', price: 1500, dur: 60 },
  { id: 'pedicure', cat: 'nails', title: 'Педикюр', price: 2000, dur: 90 }
];

/* score: оценка и число оценок/отзывов (null, если не показываем).
   days: рабочие дни недели, 0 = воскресенье. pct: процент мастера. */
BR.MASTERS = [
  {
    id: 'gulya', name: 'Гуля', dat: 'Гуле', fem: true, kind: 'barber', role: 'TOP BARBER',
    score: { value: '5,0', count: 324, unit: 'rating' },
    photo: 'img/masters/gulya.jpg', face: 'img/masters/gulya-face.jpg', days: [1, 5, 6, 0], pct: 40,
    quote: { text: 'Быстро, а самое главное идеальная симметрия на линиях щёк, висков и чёткая дуга на шее.', author: 'Зейдулах Р.', date: '11 ноября 2026' }
  },
  {
    id: 'marat', name: 'Марат', dat: 'Марату', kind: 'barber', role: 'TOP BARBER',
    score: { value: '5,0', count: 112, unit: 'rating' },
    photo: 'img/masters/marat.jpg', face: 'img/masters/marat-face.jpg', days: [1, 2, 3, 6], pct: 40,
    quote: { text: 'Очень понравилось, как подстриг сына Марат.', author: 'Madina A.', date: '18 июля 2026' }
  },
  {
    id: 'timur', name: 'Тимур', dat: 'Тимуру', kind: 'barber', role: 'TOP BARBER',
    score: { value: null, count: 103, unit: 'review' },
    photo: 'img/masters/timur.jpg', face: 'img/masters/timur-face.jpg', days: [2, 3, 4, 5, 0], pct: 40, quote: null
  },
  {
    id: 'dzhamal', name: 'Джамал', dat: 'Джамалу', kind: 'barber', role: 'TOP BARBER', score: null,
    photo: 'img/masters/dzhamal.jpg', face: 'img/masters/dzhamal-face.jpg', days: [0, 2, 3, 4, 5], pct: 40,
    quote: { text: 'Всё на высшем уровне, Джамал 10/10', author: 'Геннадий М.', date: '15 ноября 2026' }
  },
  {
    id: 'asya', name: 'Ася', dat: 'Асе', fem: true, kind: 'barber', role: 'TOP BARBER', score: null,
    photo: 'img/masters/asya.jpg', face: 'img/masters/asya-face.jpg', days: [4, 5, 6, 0], pct: 40, quote: null
  },
  {
    id: 'islam', name: 'Ислам', dat: 'Исламу', kind: 'barber', role: 'TOP BARBER', score: null,
    photo: 'img/masters/islam.jpg', face: 'img/masters/islam-face.jpg', days: [1, 2, 4, 6], pct: 40, quote: null
  },
  {
    id: 'sayad', name: 'Саяд', dat: 'Саяду', kind: 'nails', role: 'Маникюр и педикюр',
    score: { value: '5,0', count: 34, unit: 'rating' },
    photo: 'img/masters/sayad.jpg', face: 'img/masters/sayad-face.jpg', photoAlt: 'Маникюр в Bronson', days: [4, 5, 6, 0, 1], pct: 45, quote: null
  }
];

/* Отзывы гостей в 2ГИС. */
BR.REVIEWS = [
  { text: 'Живу в другом городе, каждый раз приезжаю, чтоб стричься именно в Бронсоне, мастера своё дело знают.', author: 'Мурад А.', date: '20 ноября 2026' },
  { text: 'Уютная атмосфера, мастер Гуля профессионал своего дела. Быстро, а самое главное идеальная симметрия на линиях щёк, висков и чёткая дуга на шее. Очень понравилось.', author: 'Зейдулах Р.', date: '11 ноября 2026' },
  { text: 'Отличный салон. Стригусь уже третий раз и каждый раз радует. Прекрасные мастера и атмосфера. Будет возможность, обязательно вернусь.', author: 'Андрей Б.', date: '21 ноября 2026' },
  { text: 'Искренне благодарен мастерам за редкое в наши дни умение не просто слушать, но и по-настоящему слышать пожелания клиента.', author: 'Александр З.', date: '19 сентября 2026' },
  { text: 'Очень хорошо стригут, мальчики-подростки уже год как посещают именно эту парикмахерскую, всегда стригут так, как им нравится.', author: 'Асият М.', date: '31 августа 2026' },
  { text: 'Всё на высшем уровне, Джамал 10/10', author: 'Геннадий М.', date: '15 ноября 2026' },
  { text: 'Очень понравилось, как подстриг сына Марат.', author: 'Madina A.', date: '18 июля 2026' },
  { text: 'По кайфу место! Приятная атмосфера, доброжелательный коллектив, грамотные барберы. Рекомендую!', author: 'Павел К.', date: '28 октября 2022' }
];
