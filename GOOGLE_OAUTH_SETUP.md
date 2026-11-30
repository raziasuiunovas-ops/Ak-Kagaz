# 🔐 Настройка Google OAuth для Ак Кагаз

## 📋 Шаг 1: Откройте Google Cloud Console

Перейдите по ссылке:
👉 https://console.cloud.google.com/apis/credentials

## 📋 Шаг 2: Выберите ваш OAuth Client ID

Найдите OAuth 2.0 Client ID с именем вашего проекта и нажмите на него.

## 📋 Шаг 3: Добавьте эти 4 URL в "Authorized redirect URIs"

Нажмите **"ADD URI"** и добавьте каждый из этих URL:

### ✅ URL #1 - Local Backend
```
http://localhost:4000/api/auth/google/callback
```

### ✅ URL #2 - Local Frontend  
```
http://localhost:3000/api/auth/google/callback
```

### ✅ URL #3 - Production Backend
```
https://ak-kagaz-backend.vercel.app/api/auth/google/callback
```

### ✅ URL #4 - Production Frontend
```
https://ak-kagaz.vercel.app/api/auth/google/callback
```

## 📋 Шаг 4: Также проверьте "Authorized JavaScript origins"

Добавьте эти домены (если их нет):

```
http://localhost:3000
http://localhost:4000
https://ak-kagaz.vercel.app
https://ak-kagaz-backend.vercel.app
```

## 📋 Шаг 5: Сохраните изменения

Нажмите **"SAVE"** внизу страницы.

## 📋 Шаг 6: Обновите переменные в Vercel

### Для Frontend (ak-kagaz):
1. Откройте: https://vercel.com/your-username/ak-kagaz/settings/environment-variables
2. Добавьте/обновите:
   - `GOOGLE_CLIENT_ID` = `[ваш Google Client ID]`
   - `GOOGLE_CLIENT_SECRET` = `[ваш Google Client Secret]`
   - `NEXTAUTH_URL` = `https://ak-kagaz.vercel.app`

### Для Backend (ak-kagaz-backend):
1. Откройте: https://vercel.com/your-username/ak-kagaz-backend/settings/environment-variables
2. Добавьте/обновите те же переменные выше

## 📋 Шаг 7: Redeploy на Vercel

После добавления переменных:
1. Перейдите в Deployments
2. Нажмите на последний деплой
3. Нажмите "Redeploy" → "Redeploy"

## ✅ Готово!

После этого Google OAuth должен работать. Если проблема сохраняется:

1. Проверьте консоль браузера (F12) на наличие ошибок
2. Убедитесь, что Google OAuth Consent Screen настроен правильно
3. Проверьте, что ваш Google Client ID не имеет ограничений по IP/домену

---

## 🔍 Как протестировать

1. Откройте: https://ak-kagaz.vercel.app
2. Нажмите "Войти через Google"
3. Должен открыться Google OAuth popup
4. После авторизации вас должно перенаправить обратно на сайт

---

⚠️ **ВАЖНО:** Google OAuth credentials должны быть настроены в Google Cloud Console и добавлены в переменные окружения Vercel.
