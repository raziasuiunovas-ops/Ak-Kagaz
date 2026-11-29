import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { legalTranslations } from './legalTranslations';

export type Locale = 'ru' | 'ky';

interface LocaleContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

interface LocaleProviderProps {
  children: ReactNode;
}

const LOCALE_STORAGE_KEY = 'ak-kagaz-locale';

export function LocaleProvider({ children }: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    return (saved === 'ru' || saved === 'ky') ? saved : 'ru';
  });

  useEffect(() => {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (newLocale: Locale) => {
    setLocaleState(newLocale);
  };

  const t = (key: string): string => {
    const translations = locale === 'ru' ? translationsRu : translationsKy;
    return translations[key] || legalTranslations[locale][key] || key;
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within LocaleProvider');
  }
  return context;
}

// Translations
const translationsRu: Record<string, string> = {
  // Meta tags
  'meta.home.title': 'AK KAGAZ - Канцтовары в Оше',
  'meta.home.description': 'AK KAGAZ - Интернет-магазин канцтоваров в Оше, Кыргызстан. Качественная канцелярия для работы, учебы и творчества.',
  'meta.catalog.title': 'Каталог канцтоваров',
  'meta.catalog.description': 'Широкий выбор канцелярских товаров: ручки, тетради, блокноты, папки и многое другое. Доставка по Ошу.',
  'meta.cart.title': 'Корзина покупок',
  'meta.cart.description': 'Оформите заказ в AK KAGAZ. Удобная корзина, быстрая доставка.',
  'meta.bundles.title': 'Готовые наборы канцтоваров',
  'meta.bundles.description': 'Готовые комплекты канцелярии для школы, офиса и творчества. Выгодные цены на наборы.',
  'meta.about.title': 'О магазине AK KAGAZ',
  'meta.about.description': 'AK KAGAZ - ваш надежный магазин канцтоваров в Оше. Узнайте больше о нас, нашей миссии и ценностях.',
  'meta.contacts.title': 'Контакты AK KAGAZ',
  'meta.contacts.description': 'Свяжитесь с нами: адрес магазина, телефон, время работы. Мы всегда рады помочь!',
  'meta.delivery.title': 'Доставка и оплата',
  'meta.delivery.description': 'Удобная доставка канцтоваров по Ошу. Условия доставки, способы оплаты.',
  'meta.installment.title': 'Рассрочка на канцтовары',
  'meta.installment.description': 'Покупайте канцтовары в рассрочку без переплат. Удобные условия оплаты.',
  
  // Common
  'common.save': 'Сохранить',
  'common.cancel': 'Отмена',
  'common.delete': 'Удалить',
  'common.edit': 'Редактировать',
  'common.back': 'Назад',
  'payment.successTitle': 'Оплата подтверждена',
  'payment.pendingTitle': 'Проверяем оплату',
  'payment.failedTitle': 'Оплата не подтверждена',
  'payment.successMessage': 'Платёж подтверждён Finik. Заказ передан магазину.',
  'payment.pendingMessage': 'Мы ожидаем подтверждение от Finik. Эта страница обновится автоматически.',
  'payment.failedMessage': 'Finik не подтвердил эту оплату. Если деньги списаны, свяжитесь с магазином перед повторной оплатой.',
  'payment.checking': 'Проверяем статус платежа…',
  'payment.statusUnavailable': 'Не удалось получить статус оплаты. Обновите страницу позже.',
  'payment.order': 'Номер заказа',
  'payment.amount': 'Сумма',
  'payment.confirmed': 'Подтверждено',
  'payment.retryError': 'Не удалось начать новую попытку оплаты.',
  'payment.retrying': 'Подготавливаем оплату…',
  'payment.retry': 'Повторить оплату',
  'payment.backToStore': 'Вернуться в каталог',
  'common.optional': 'необязательно',
  'common.close': 'Закрыть',
  'common.search': 'Поиск',
  'common.loading': 'Загрузка...',
  'common.error': 'Ошибка',
  'common.tryAgain': 'Попробовать снова',
  'common.noResults': 'Ничего не найдено',
  'common.showMore': 'Показать ещё',
  'common.showLess': 'Скрыть',
  'common.total': 'Итого',
  'common.price': 'Цена',
  'common.quantity': 'Количество',
  
  // Navigation
  'nav.home': 'Главная',
  'nav.catalog': 'Каталог',
  'nav.favorites': 'Избранное',
  'nav.cart': 'Корзина',
  'nav.profile': 'Профиль',
  'nav.about': 'О магазине',
  'nav.contacts': 'Контакты',
  'nav.delivery': 'Доставка',
  'nav.installment': 'Рассрочка',
  
  // Header
  'header.search': 'Поиск товаров...',
  'header.searchPlaceholder': 'Начните вводить название товара',
  'header.menu': 'Меню',
  
  // Footer
  'footer.shopName': 'АК КАГАЗ',
  'footer.description': 'Интернет-магазин канцелярских товаров в Оше',
  'footer.developer.tagline': 'Цифровые решения для бизнеса',
  'footer.developer.by': 'Разработано',
  'footer.categories': 'Категории',
  'footer.information': 'Информация',
  'footer.contacts': 'Контакты',
  'footer.followUs': 'Мы в соцсетях',
  'footer.copyright': '© 2026 АК КАГАЗ. Все права защищены.',
  'footer.websiteDevelopment': 'Разработка сайта',
  'footer.developedBy': 'Developed by',
  
  // Home page
  'home.hero.title': 'Добро пожаловать в АК КАГАЗ',
  'home.hero.subtitle': 'Канцелярские товары для работы и творчества',
  'home.hero.cta': 'Перейти в каталог',
  'home.hero.badge': 'Канцелярия с заботой о вас',
  'home.hero.subtitle.full': 'Качественная канцелярия, стильные товары и вдохновение в каждой детали — всё необходимое для учёбы, работы и творчества в одном месте.',
  'home.hero.learnMore': 'Узнать больше',
  'home.hero.phrase1': 'учёбы',
  'home.hero.phrase2': 'творчества',
  'home.hero.phrase3': 'работы',
  'home.hero.phrase4': 'вдохновения',
  'home.hero.benefit.quality': 'Высокое качество',
  'home.hero.benefit.delivery': 'Удобная доставка',
  'home.hero.benefit.care': 'Забота о клиентах',
  'home.categories.title': 'Категории товаров',
  'home.categories.description': 'Товары для учёбы, работы, творчества и повседневных задач — выбирайте подходящий раздел каталога.',
  'home.categories.viewCatalog': 'Перейти в каталог',
  'home.categories.footer': 'Все категории и товары собраны в полном каталоге.',
  'home.categories.empty': 'Категории пока не добавлены.',
  'home.categories.error': 'Не удалось загрузить категории. Попробуйте ещё раз.',
  'home.popular.title': 'Популярные товары',
  'home.new.title': 'Новинки',
  'home.about.title': 'О магазине АК КАГАЗ',
  'home.reviews.title': 'Отзывы покупателей',
  
  // Catalog
  'catalog.title': 'Каталог товаров',
  'catalog.description': 'Выберите раздел, чтобы найти нужные товары для школы, работы и творчества.',
  'catalog.filters': 'Фильтры',
  'catalog.sort': 'Сортировка',
  'catalog.sort.popular': 'По популярности',
  'catalog.sort.priceAsc': 'Цена: по возрастанию',
  'catalog.sort.priceDesc': 'Цена: по убыванию',
  'catalog.sort.newest': 'Новинки',
  'catalog.empty': 'Товары не найдены',
  
  // Product
  'product.addToCart': 'Добавить в корзину',
  'product.addingToCart': 'Добавление...',
  'product.addedToCart': 'Добавлено в корзину',
  'product.addToCartError': 'Не удалось добавить товар в корзину',
  'product.priceToConfirm': 'Уточнить цену',
  'product.estimatedPrice': 'Ориентировочная цена',
  'product.priceUnavailable': 'Цена уточняется',
  'product.addToFavorites': 'В избранное',
  'product.removeFromFavorites': 'Удалить из избранного',
  'product.previousPhoto': 'Предыдущее фото',
  'product.nextPhoto': 'Следующее фото',
  'product.inStock': 'В наличии',
  'product.outOfStock': 'Нет в наличии',
  'product.description': 'Описание',
  'product.specifications': 'Характеристики',
  'product.reviews': 'Отзывы',
  'product.related': 'Похожие товары',
  
  // Cart
  'cart.title': 'Корзина',
  'cart.empty': 'Корзина пуста',
  'cart.continueShopping': 'Продолжить покупки',
  'cart.checkout': 'Оформить заказ',
  'cart.subtotal': 'Сумма',
  'cart.delivery': 'Доставка',
  'cart.total': 'Итого',
  'cart.minOrder': 'Минимальная сумма заказа — 400 сом',
  'cart.estimatedPrice': 'Ориентировочная цена',
  'cart.estimatedSubtotal': 'Предварительная сумма',
  'cart.itemCount': 'Товаров в корзине',
  'cart.estimateNotice': 'Подтвердите цены в административной панели, чтобы оформить заказ.',
  'cart.updateError': 'Не удалось обновить корзину. Попробуйте ещё раз.',
  'cart.decreaseQuantity': 'Уменьшить количество',
  'cart.increaseQuantity': 'Увеличить количество',
  'cart.remove': 'Удалить',
  
  // Checkout
  'checkout.title': 'Оформление заказа',
  'checkout.contacts': 'Контактные данные',
  'checkout.delivery': 'Доставка',
  'checkout.deliveryType': 'Способ получения',
  'checkout.deliveryType.delivery': 'Доставка',
  'checkout.deliveryType.pickup': 'Самовывоз',
  'checkout.address': 'Адрес доставки',
  'checkout.payment': 'Оплата',
  'checkout.orderSummary': 'Ваш заказ',
  'checkout.placeOrder': 'Оформить заказ',
  'checkout.savedAddress': 'Адрес доставки',
  'checkout.addAddress': 'Добавить новый адрес',
  'checkout.addressLabel': 'Название адреса',
  'checkout.city': 'Город',
  'checkout.streetAddress': 'Улица и дом',
  'checkout.region': 'Область или район',
  'checkout.useSavedAddress': 'Выбрать сохранённый адрес',
  'checkout.pickupLocation': 'Пункт самовывоза',
  'checkout.noPickupLocations': 'Пункты самовывоза пока недоступны.',
  'checkout.serverTotalNotice': 'Итоговая сумма и стоимость доставки будут рассчитаны сервером.',
  'checkout.redirecting': 'Переход к безопасной оплате…',
  'checkout.paymentError': 'Не удалось открыть страницу оплаты. Заказ сохранён; попробуйте продолжить оплату ещё раз.',
  'checkout.pendingOrderNotice': 'Заказ уже создан. Продолжите оплату этого заказа, чтобы не оформить его повторно.',
  'checkout.loadError': 'Не удалось загрузить корзину для оформления заказа.',
  'checkout.emptyCart': 'В корзине пока нет товаров.',
  'checkout.contactInfo': 'Контактная информация',
  'checkout.firstName': 'Имя',
  'checkout.lastName': 'Фамилия',
  'checkout.phone': 'Телефон',
  'checkout.comment': 'Комментарий к заказу',
  'checkout.commentPlaceholder': 'Дополнительные пожелания или комментарии к заказу',
  
  // Auth
  'auth.welcome': 'Добро пожаловать',
  'auth.createAccount': 'Создать аккаунт',
  'auth.login': 'Вход',
  'auth.register': 'Регистрация',
  'auth.logout': 'Выйти',
  'auth.or': 'или',
  'auth.email': 'Email',
  'auth.password': 'Пароль',
  'auth.confirmPassword': 'Подтвердите пароль',
  'auth.firstName': 'Имя',
  'auth.lastName': 'Фамилия',
  'auth.phone': 'Телефон',
  'auth.phoneHint': 'Формат: +996 XXX XXX XXX',
  'auth.signIn': 'Войти',
  'auth.signUp': 'Зарегистрироваться',
  'auth.forgotPassword': 'Забыли пароль?',
  'auth.noAccount': 'Нет аккаунта?',
  'auth.haveAccount': 'Уже есть аккаунт?',
  'auth.passwordMismatch': 'Пароли не совпадают',
  'auth.passwordTooShort': 'Пароль должен содержать минимум 8 символов',
  'auth.passwordHint': 'Минимум 8 символов',
  'auth.continueWithGoogle': 'Продолжить через Google',
  'auth.googleError': 'Не удалось войти через Google. Попробуйте ещё раз.',
  'auth.forgotPasswordTitle': 'Восстановление пароля',
  'auth.resetRequestHint': 'Введите email. В тестовом режиме ссылка доступна только администратору.',
  'auth.chooseNewPassword': 'Создайте новый пароль',
  'auth.resetPasswordHint': 'Придумайте новый пароль длиной не менее 8 символов.',
  'auth.newPassword': 'Новый пароль',
  'auth.resetPassword': 'Изменить пароль',
  'auth.sendResetLink': 'Получить ссылку для сброса',
  'auth.resetRequested': 'Если аккаунт доступен для сброса, ссылка будет подготовлена.',
  'auth.resetSuccess': 'Пароль изменён. Теперь можно войти.',
  'auth.resetError': 'Не удалось выполнить сброс пароля. Проверьте ссылку и попробуйте ещё раз.',
  'auth.openTestResetLink': 'Открыть тестовую ссылку сброса',
  'auth.backToLogin': 'Вернуться ко входу',
  'auth.showPassword': 'Показать пароль',
  'auth.hidePassword': 'Скрыть пароль',
  'auth.enterTelegramCode': 'Введите код из Telegram',
  'auth.telegramCodeSent': '6-значный код отправлен в Telegram-бот',
  'auth.confirmationCode': 'Код подтверждения',
  'auth.confirm': 'Подтвердить',
  'auth.logoutConfirmTitle': 'Выйти из аккаунта?',
  'auth.logoutConfirmMessage': 'Вы уверены, что хотите выйти? Вам потребуется снова войти для доступа к заказам и избранному.',
  
  // Profile
  'profile.title': 'Профиль',
  'profile.guest.title': 'Личный кабинет',
  'profile.guest.subtitle': 'Войдите или зарегистрируйтесь, чтобы получить доступ к личному кабинету',
  'profile.guest.benefits': 'Преимущества регистрации',
  'profile.guest.feature1Title': 'История заказов',
  'profile.guest.feature1Desc': 'Отслеживайте статус ваших заказов и просматривайте историю покупок',
  'profile.guest.feature2Title': 'Избранное',
  'profile.guest.feature2Desc': 'Сохраняйте понравившиеся товары в избранное',
  'profile.guest.feature3Title': 'Персональные данные',
  'profile.guest.feature3Desc': 'Управляйте своими данными и настройками аккаунта',
  'profile.orders': 'Мои заказы',
  'profile.ordersSubtitle': 'История ваших заказов',
  'profile.personalInfo': 'Личные данные',
  'profile.addresses': 'Адреса',
  'profile.favorites': 'Избранное',
  'profile.favoritesSubtitle': 'Избранные товары',
  'profile.settings': 'Настройки',
  'profile.settingsSubtitle': 'Личные данные и адреса',
  'profile.logoutSubtitle': 'Выйти из аккаунта',
  
  // Orders
  'orders.title': 'История заказов',
  'orders.empty': 'У вас пока нет заказов',
  'orders.orderNumber': 'Заказ №',
  'orders.status': 'Статус',
  'orders.date': 'Дата',
  'orders.total': 'Сумма',
  'orders.details': 'Детали заказа',
  
  // Favorites
  'favorites.title': 'Избранное',
  'favorites.empty': 'Список избранного пуст',
  
  // Info pages
  'about.title': 'О магазине',
  'contacts.title': 'Контакты',
  'delivery.title': 'Доставка и оплата',
  'installment.title': 'Рассрочка',
  
  // Errors
  'error.404': 'Страница не найдена',
  'error.404.description': 'Запрашиваемая страница не существует',
  'error.goHome': 'Вернуться на главную',
  'error.network': 'Ошибка сети',
  'error.server': 'Ошибка сервера',
  'error.unknown': 'Неизвестная ошибка',
  
  // Recommendations
  'recommendations.loading': 'Загрузка рекомендаций...',
  'recommendations.forYou': 'Рекомендуем для вас',
  'recommendations.popular': 'Популярные товары',
  'recommendations.trending': 'В тренде',
  'recommendations.recent': 'Недавно просмотренные',
  'recommendations.repeat': 'Купить снова',
  'recommendations.similar': 'Похожие товары',
  'recommendations.frequentlyBought': 'Часто покупают вместе',
  'recommendations.empty': 'Нет рекомендаций',
  
  // Bundles
  'bundles.title': 'Готовые наборы',
  'bundles.viewAll': 'Все наборы',
  'bundles.customize': 'Настроить набор',
  'bundles.items': 'товаров',
  'bundles.savings': 'Экономия',
  'bundles.composition': 'Состав набора',
  'bundles.modified': 'Набор изменён',
  
  // Campaigns
  'campaigns.title': 'Акции и специальные предложения',
  'campaigns.active': 'Активные акции',
  'campaigns.endingSoon': 'Заканчивается скоро',
  'campaigns.viewProducts': 'Смотреть товары',
};

const translationsKy: Record<string, string> = {
  // Meta tags
  'meta.home.title': 'AK KAGAZ - Ош шаарындагы кеңсе буюмдары',
  'meta.home.description': 'AK KAGAZ - Ош шаарындагы кеңсе буюмдарынын онлайн дүкөнү, Кыргызстан. Иш, окуу жана чыгармачылык үчүн сапаттуу кеңсе буюмдары.',
  'meta.catalog.title': 'Кеңсе буюмдарынын каталогу',
  'meta.catalog.description': 'Кеңсе товарларынын кеңири тандоосу: калемдер, дептерлер, блокноттор, папкалар жана башкалар. Ош боюнча жеткирүү.',
  'meta.cart.title': 'Сатып алуулар себети',
  'meta.cart.description': 'AK KAGAZ дүкөнүнөн буюртма бериңиз. Ыңгайлуу себет, тез жеткирүү.',
  'meta.bundles.title': 'Кеңсе буюмдарынын даяр топтомдору',
  'meta.bundles.description': 'Мектеп, офис жана чыгармачылык үчүн даяр кеңсе топтомдору. Топтомдорго пайдалуу баалар.',
  'meta.about.title': 'AK KAGAZ дүкөнү жөнүндө',
  'meta.about.description': 'AK KAGAZ - Ош шаарындагы сиздин ишенимдүү кеңсе буюмдары дүкөнүңүз. Биз жөнүндө, биздин миссия жана баалуулуктар жөнүндө көбүрөөк билиңиз.',
  'meta.contacts.title': 'AK KAGAZ байланыштары',
  'meta.contacts.description': 'Биз менен байланышыңыз: дүкөндүн дареги, телефон, иш убактысы. Биз дайыма жардам берүүгө даярбыз!',
  'meta.delivery.title': 'Жеткирүү жана төлөм',
  'meta.delivery.description': 'Ош боюнча кеңсе буюмдарын ыңгайлуу жеткирүү. Жеткирүү шарттары, төлөө жолдору.',
  'meta.installment.title': 'Кеңсе буюмдарын бөлүп төлөө',
  'meta.installment.description': 'Кеңсе буюмдарын бөлүп төлөңүз, кошумча төлөмсүз. Ыңгайлуу төлөө шарттары.',
  
  // Common
  'common.save': 'Сактоо',
  'common.cancel': 'Жокко чыгаруу',
  'common.delete': 'Өчүрүү',
  'common.edit': 'Түзөтүү',
  'common.back': 'Артка',
  'payment.successTitle': 'Төлөм ырасталды',
  'payment.pendingTitle': 'Төлөм текшерилүүдө',
  'payment.failedTitle': 'Төлөм ырасталган жок',
  'payment.successMessage': 'Finik төлөмдү ырастап, буюртманы дүкөнгө жөнөттү.',
  'payment.pendingMessage': 'Finikтен ырастоо күтүп жатабыз. Бул барак автоматтык түрдө жаңыланат.',
  'payment.failedMessage': 'Finik бул төлөмдү ырастаган жок. Эгер акча алынган болсо, кайра төлөөдөн мурда дүкөнгө кайрылыңыз.',
  'payment.checking': 'Төлөмдүн абалы текшерилүүдө…',
  'payment.statusUnavailable': 'Төлөмдүн абалын алуу мүмкүн болгон жок. Кийинчерээк баракты жаңыртыңыз.',
  'payment.order': 'Буюртманын номери',
  'payment.amount': 'Сумма',
  'payment.confirmed': 'Ырасталган убакыт',
  'payment.retryError': 'Төлөмдү кайра баштоо мүмкүн болгон жок.',
  'payment.retrying': 'Төлөм даярдалууда…',
  'payment.retry': 'Кайра төлөө',
  'payment.backToStore': 'Каталогго кайтуу',
  'common.optional': 'милдеттүү эмес',
  'common.close': 'Жабуу',
  'common.search': 'Издөө',
  'common.loading': 'Жүктөлүүдө...',
  'common.error': 'Ката',
  'common.tryAgain': 'Кайра аракет кылуу',
  'common.noResults': 'Эч нерсе табылган жок',
  'common.showMore': 'Дагы көрсөтүү',
  'common.showLess': 'Жашыруу',
  'common.total': 'Жалпы',
  'common.price': 'Баасы',
  'common.quantity': 'Саны',
  
  // Navigation
  'nav.home': 'Башкы бет',
  'nav.catalog': 'Каталог',
  'nav.favorites': 'Тандалмалар',
  'nav.cart': 'Себет',
  'nav.profile': 'Профиль',
  'nav.about': 'Дүкөн жөнүндө',
  'nav.contacts': 'Байланыштар',
  'nav.delivery': 'Жеткирүү',
  'nav.installment': 'Бөлүп төлөө',
  
  // Header
  'header.search': 'Товарларды издөө...',
  'header.searchPlaceholder': 'Товардын аталышын киргизип баштаңыз',
  'header.menu': 'Меню',
  
  // Footer
  'footer.shopName': 'АК КАГАЗ',
  'footer.description': 'Ош шаарындагы кеңсе буюмдарынын онлайн дүкөнү',
  'footer.developer.tagline': 'Бизнес үчүн санариптик чечимдер',
  'footer.developer.by': 'Иштеп чыккан',
  'footer.categories': 'Категориялар',
  'footer.information': 'Маалымат',
  'footer.contacts': 'Байланыштар',
  'footer.followUs': 'Биз социалдык тармактарда',
  'footer.copyright': '© 2026 АК КАГАЗ. Бардык укуктар корголгон.',
  'footer.websiteDevelopment': 'Сайтты иштеп чыгуу',
  'footer.developedBy': 'Developed by',
  
  // Home page
  'home.hero.title': 'АК КАГАЗ дүкөнүнө кош келиңиз',
  'home.hero.subtitle': 'Иш жана чыгармачылык үчүн кеңсе буюмдары',
  'home.hero.cta': 'Каталогго өтүү',
  'home.hero.badge': 'Сиз үчүн кеңсе буюмдары',
  'home.hero.subtitle.full': 'Сапаттуу кеңсе буюмдары, стилдүү товарлар жана ар бир деталда шыктануу — окуу, иш жана чыгармачылык үчүн керектүү баары бир жерде.',
  'home.hero.learnMore': 'Көбүрөөк билүү',
  'home.hero.phrase1': 'окуу үчүн',
  'home.hero.phrase2': 'чыгармачылык үчүн',
  'home.hero.phrase3': 'иш үчүн',
  'home.hero.phrase4': 'шыктануу үчүн',
  'home.hero.benefit.quality': 'Жогорку сапат',
  'home.hero.benefit.delivery': 'Ыңгайлуу жеткирүү',
  'home.hero.benefit.care': 'Кардарларга камкордук',
  'home.categories.title': 'Товар категориялары',
  'home.categories.description': 'Окуу, иш, чыгармачылык жана күнүмдүк керектөөлөр үчүн ылайыктуу бөлүмдү тандаңыз.',
  'home.categories.viewCatalog': 'Каталогго өтүү',
  'home.categories.footer': 'Бардык бөлүмдөр жана товарлар толук каталогдо топтолгон.',
  'home.categories.empty': 'Азырынча категориялар жок.',
  'home.categories.error': 'Категорияларды жүктөө мүмкүн болгон жок. Кайра аракет кылыңыз.',
  'home.popular.title': 'Популярдуу товарлар',
  'home.new.title': 'Жаңылыктар',
  'home.about.title': 'АК КАГАЗ дүкөнү жөнүндө',
  'home.reviews.title': 'Сатып алуучулардын пикирлери',
  
  // Catalog
  'catalog.title': 'Товарлар каталогу',
  'catalog.description': 'Окууга, ишке жана чыгармачылыкка керектүү товарларды табуу үчүн бөлүмдү тандаңыз.',
  'catalog.filters': 'Фильтрлер',
  'catalog.sort': 'Сорттоо',
  'catalog.sort.popular': 'Популярдуулугу боюнча',
  'catalog.sort.priceAsc': 'Баасы: өсүү боюнча',
  'catalog.sort.priceDesc': 'Баасы: кемүү боюнча',
  'catalog.sort.newest': 'Жаңылыктар',
  'catalog.empty': 'Товарлар табылган жок',
  
  // Product
  'product.addToCart': 'Себетке кошуу',
  'product.addingToCart': 'Кошулууда...',
  'product.addedToCart': 'Себетке кошулду',
  'product.addToCartError': 'Товарды себетке кошуу мүмкүн болгон жок',
  'product.priceToConfirm': 'Баасын тактоо',
  'product.estimatedPrice': 'Болжолдуу баа',
  'product.priceUnavailable': 'Баасы такталууда',
  'product.addToFavorites': 'Тандалмаларга',
  'product.removeFromFavorites': 'Тандалмалардан өчүрүү',
  'product.previousPhoto': 'Мурунку сүрөт',
  'product.nextPhoto': 'Кийинки сүрөт',
  'product.inStock': 'Бар',
  'product.outOfStock': 'Жок',
  'product.description': 'Сүрөттөмө',
  'product.specifications': 'Мүнөздөмөлөр',
  'product.reviews': 'Пикирлер',
  'product.related': 'Окшош товарлар',
  
  // Cart
  'cart.title': 'Себет',
  'cart.empty': 'Себет бош',
  'cart.continueShopping': 'Сатып алууну улантуу',
  'cart.checkout': 'Буюртма берүү',
  'cart.subtotal': 'Сумма',
  'cart.delivery': 'Жеткирүү',
  'cart.total': 'Жалпы',
  'cart.minOrder': 'Минималдуу буюртма суммасы — 400 сом',
  'cart.estimatedPrice': 'Болжолдуу баа',
  'cart.estimatedSubtotal': 'Болжолдуу сумма',
  'cart.itemCount': 'Себеттеги товарлар',
  'cart.estimateNotice': 'Буйрутма берүү үчүн бааларды административдик панелде ырастаңыз.',
  'cart.updateError': 'Себетти жаңыртуу мүмкүн болгон жок. Кайра аракет кылыңыз.',
  'cart.decreaseQuantity': 'Санын азайтуу',
  'cart.increaseQuantity': 'Санын көбөйтүү',
  'cart.remove': 'Өчүрүү',
  
  // Checkout
  'checkout.title': 'Буюртма берүү',
  'checkout.contacts': 'Байланыш маалыматтары',
  'checkout.delivery': 'Жеткирүү',
  'checkout.deliveryType': 'Алуу ыкмасы',
  'checkout.deliveryType.delivery': 'Жеткирүү',
  'checkout.deliveryType.pickup': 'Өзү алуу',
  'checkout.address': 'Жеткирүү дареги',
  'checkout.payment': 'Төлөм',
  'checkout.orderSummary': 'Сиздин буюртма',
  'checkout.placeOrder': 'Буюртма берүү',
  'checkout.savedAddress': 'Жеткирүү дареги',
  'checkout.addAddress': 'Жаңы даректи кошуу',
  'checkout.addressLabel': 'Даректин аталышы',
  'checkout.city': 'Шаар',
  'checkout.streetAddress': 'Көчө жана үй',
  'checkout.region': 'Облус же район',
  'checkout.useSavedAddress': 'Сакталган даректи тандоо',
  'checkout.pickupLocation': 'Өзү алып кетүү жайы',
  'checkout.noPickupLocations': 'Өзү алып кетүү жайлары азырынча жеткиликсиз.',
  'checkout.serverTotalNotice': 'Акыркы сумма жана жеткирүү акысы сервер тарабынан эсептелет.',
  'checkout.redirecting': 'Коопсуз төлөмгө өтүү…',
  'checkout.paymentError': 'Төлөм барагын ачуу мүмкүн болгон жок. Буюртма сакталды; төлөмдү кайра улантып көрүңүз.',
  'checkout.pendingOrderNotice': 'Буюртма түзүлдү. Кайра буйрутма бербөө үчүн ушул буюртманын төлөмүн улантыңыз.',
  'checkout.loadError': 'Буюртманы тариздөө үчүн себетти жүктөө мүмкүн болгон жок.',
  'checkout.emptyCart': 'Себетте азырынча товар жок.',
  'checkout.contactInfo': 'Байланыш маалыматтары',
  'checkout.firstName': 'Аты',
  'checkout.lastName': 'Фамилиясы',
  'checkout.phone': 'Телефон',
  'checkout.comment': 'Буюртмага комментарий',
  'checkout.commentPlaceholder': 'Кошумча каалоолор же буюртмага комментарийлер',
  
  // Auth
  'auth.welcome': 'Кош келиңиз',
  'auth.createAccount': 'Аккаунт түзүү',
  'auth.login': 'Кирүү',
  'auth.register': 'Катталуу',
  'auth.logout': 'Чыгуу',
  'auth.or': 'же',
  'auth.email': 'Email',
  'auth.password': 'Сырсөз',
  'auth.confirmPassword': 'Сырсөздү ырастоо',
  'auth.firstName': 'Аты',
  'auth.lastName': 'Фамилиясы',
  'auth.phone': 'Телефон',
  'auth.phoneHint': 'Формат: +996 XXX XXX XXX',
  'auth.signIn': 'Кирүү',
  'auth.signUp': 'Каттоо',
  'auth.forgotPassword': 'Сырсөздү унутуп калдыңызбы?',
  'auth.noAccount': 'Аккаунт жокпу?',
  'auth.haveAccount': 'Аккаунт барбы?',
  'auth.passwordMismatch': 'Сырсөздөр дал келбейт',
  'auth.passwordTooShort': 'Сырсөз кеминде 8 символдон турушу керек',
  'auth.passwordHint': 'Кеминде 8 символ',
  'auth.continueWithGoogle': 'Google аркылуу улантуу',
  'auth.googleError': 'Google аркылуу кирүү мүмкүн болгон жок. Кайра аракет кылыңыз.',
  'auth.forgotPasswordTitle': 'Сырсөздү калыбына келтирүү',
  'auth.resetRequestHint': 'Email дарегиңизди киргизиңиз. Сыноо режиминде шилтеме администраторго гана берилет.',
  'auth.chooseNewPassword': 'Жаңы сырсөз түзүңүз',
  'auth.resetPasswordHint': 'Кеминде 8 белгиден турган жаңы сырсөздү киргизиңиз.',
  'auth.newPassword': 'Жаңы сырсөз',
  'auth.resetPassword': 'Сырсөздү өзгөртүү',
  'auth.sendResetLink': 'Калыбына келтирүү шилтемесин алуу',
  'auth.resetRequested': 'Аккаунтту калыбына келтирүүгө мүмкүн болсо, шилтеме даярдалат.',
  'auth.resetSuccess': 'Сырсөз өзгөртүлдү. Эми кирсеңиз болот.',
  'auth.resetError': 'Сырсөздү калыбына келтирүү мүмкүн болгон жок. Шилтемени текшерип, кайра аракет кылыңыз.',
  'auth.openTestResetLink': 'Сыноо шилтемесин ачуу',
  'auth.backToLogin': 'Кирүүгө кайтуу',
  'auth.showPassword': 'Сырсөздү көрсөтүү',
  'auth.hidePassword': 'Сырсөздү жашыруу',
  'auth.enterTelegramCode': 'Telegram кодун киргизиңиз',
  'auth.telegramCodeSent': '6 орундуу код Telegram-ботко жөнөтүлдү',
  'auth.confirmationCode': 'Ырастоо коду',
  'auth.confirm': 'Ырастоо',
  'auth.logoutConfirmTitle': 'Аккаунттан чыгасызбы?',
  'auth.logoutConfirmMessage': 'Чыныгы чыккыңыз келеби? Буюртмалар жана тандалмаларга кирүү үчүн кайра кирүү керек болот.',
  
  // Profile
  'profile.title': 'Профиль',
  'profile.guest.title': 'Жеке кабинет',
  'profile.guest.subtitle': 'Жеке кабинетке кирүү үчүн кириңиз же катталыңыз',
  'profile.guest.benefits': 'Каттоонун артыкчылыктары',
  'profile.guest.feature1Title': 'Буюртмалар тарыхы',
  'profile.guest.feature1Desc': 'Буюртмаларыңыздын статусун көзөмөлдөп, сатып алуулар тарыхын кара',
  'profile.guest.feature2Title': 'Тандалмалар',
  'profile.guest.feature2Desc': 'Жаккан товарларыңызды тандалмаларга сактаңыз',
  'profile.guest.feature3Title': 'Жеке маалыматтар',
  'profile.guest.feature3Desc': 'Жеке маалыматтарыңызды жана аккаунт параметрлерин башкарыңыз',
  'profile.orders': 'Менин буюртмаларым',
  'profile.ordersSubtitle': 'Буюртмалар тарыхы',
  'profile.personalInfo': 'Жеке маалыматтар',
  'profile.addresses': 'Дареги',
  'profile.favorites': 'Тандалмалар',
  'profile.favoritesSubtitle': 'Тандалган товарлар',
  'profile.settings': 'Тууралоолор',
  'profile.settingsSubtitle': 'Жеке маалыматтар жана дареги',
  'profile.logoutSubtitle': 'Аккаунттан чыгуу',
  
  // Orders
  'orders.title': 'Буюртмалар тарыхы',
  'orders.empty': 'Учурда буюртмаларыңыз жок',
  'orders.orderNumber': 'Буюртма №',
  'orders.status': 'Статус',
  'orders.date': 'Дата',
  'orders.total': 'Сумма',
  'orders.details': 'Буюртма толук',
  
  // Favorites
  'favorites.title': 'Тандалмалар',
  'favorites.empty': 'Тандалмалар тизмеси бош',
  
  // Info pages
  'about.title': 'Дүкөн жөнүндө',
  'contacts.title': 'Байланыштар',
  'delivery.title': 'Жеткирүү жана төлөм',
  'installment.title': 'Бөлүп төлөө',
  
  // Errors
  'error.404': 'Бет табылган жок',
  'error.404.description': 'Сиз издеген бет жок',
  'error.goHome': 'Башкы бетке кайтуу',
  'error.network': 'Тармак катасы',
  'error.server': 'Сервер катасы',
  'error.unknown': 'Белгисиз ката',
  
  // Recommendations
  'recommendations.loading': 'Сунуштамалар жүктөлүүдө...',
  'recommendations.forYou': 'Сизге сунуштайбыз',
  'recommendations.popular': 'Популярдуу товарлар',
  'recommendations.trending': 'Трендде',
  'recommendations.recent': 'Акыркы көрүлгөндөр',
  'recommendations.repeat': 'Кайра сатып алуу',
  'recommendations.similar': 'Окшош товарлар',
  'recommendations.frequentlyBought': 'Көп учурда чогуу сатып алышат',
  'recommendations.empty': 'Сунуштамалар жок',
  
  // Bundles
  'bundles.title': 'Даяр топтомдор',
  'bundles.viewAll': 'Бардык топтомдор',
  'bundles.customize': 'Топтомду тууралоо',
  'bundles.items': 'товар',
  'bundles.savings': 'Үнөмдөө',
  'bundles.composition': 'Топтомдун курамы',
  'bundles.modified': 'Топтом өзгөртүлдү',
  
  // Campaigns
  'campaigns.title': 'Акциялар жана атайын сунуштар',
  'campaigns.active': 'Активдүү акциялар',
  'campaigns.endingSoon': 'Жакында бүтөт',
  'campaigns.viewProducts': 'Товарларды көрүү',
};
