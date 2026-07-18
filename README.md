# V2RayApp — пульт для webOS TV + рабочий узел управления

Полная система из двух частей:

1. **`/` (это TV-приложение)** — Enact/Sandstone UI под webOS TV. Минималистичный
   монохромный интерфейс: чёрный фон, тонкие линии-разделители вместо карточек,
   один сигнальный цвет (красный) только для ошибок — статус подключения
   читается по заливке точки и подписи, не по цветовой палитре.
2. **`/control-node`** — Node.js-сервис, который **реально** поднимает и
   гасит туннель через `xray-core`. Без него TV-приложение — просто пульт
   без телевизора. С ним система работает от начала до конца.

## Почему именно так, а не «VPN прямо в приложении TV»

webOS-приложения — веб-приложения в песочнице WebKit, без доступа к
нативному коду и системному сетевому стеку. Аналога `android.net.VpnService`
там нет ни в публичном SDK, ни в приватных API.

**Два варианта работы:**

1. **Remote mode** (по умолчанию) — туннель поднимается на внешнем узле
   (роутер / mini-PC / VPS), TV-приложение управляет им по HTTP. Подробности
   в `control-node/README.md`.

2. **Local mode (root)** — через Homebrew Channel на TV запускается нативный
   Go-сервис (`tunnel-service/`), который управляет xray-core прямо на
   телевизоре. SOCKS5 прокси доступен на `127.0.0.1:10808`. Выбор режима
   в Настройках → Tunnel Mode.

## Быстрый старт (чтобы всё заработало)

```bash
# 1. Узел управления — там, где будет жить xray-core
cd control-node
cp .env.example .env      # заполнить XRAY_BIN_PATH и CONTROL_TOKEN
npm install
npm start
```

# 2. TV-приложение — установить на телевизор (см. раздел «Установка на TV» ниже)

В приложении на TV: Настройки → указать адрес узла (`http://<IP>:8787`) и
тот же `CONTROL_TOKEN`, что в `.env` узла. Добавить сервер по share-ссылке →
нажать «Подключить».

## Контракт HTTP API узла управления

- `GET /status` → `{ connected, serverId, since, error }`
- `POST /connect` body `{ server: ServerConfig }` → `{ connected: true, serverId }`
- `POST /disconnect` → `{ connected: false }`
- Все запросы — с заголовком `Authorization: Bearer <CONTROL_TOKEN>`

`ServerConfig`: `{ id, name, protocol, address, port, uuidOrPassword, rawLink, extra }`.

## Структура репозитория

```
V2RayApp/
├── appinfo.json, index.html, package.json     — TV-приложение (webOS/Enact)
├── src/
│   ├── App/                                   — корневой компонент, стили-токены
│   ├── views/                                 — MainPanel, AddServerPanel, SettingsPanel
│   ├── components/                            — ServerItem, StatusBadge
│   ├── data/                                  — парсер ссылок, localStorage-хранилище
│   └── services/remoteControlClient.js        — HTTP-клиент к control-node
├── tunnel-service/                            — нативный Go-сервис для локального режима
│   ├── main.go                                — HTTP API + xray-core менеджер
│   ├── go.mod
│   ├── Makefile                               — кросс-компиляция под ARM64
│   └── README.md
└── control-node/                              — отдельный Node.js-сервис (внешний узел)
    ├── src/server.js, auth.js, xrayProcess.js, xrayConfigBuilder.js
    ├── scripts/router-tproxy-example.sh       — опционально: весь LAN-трафик через тоннель
    └── README.md
```

## Сравнение с v2RayTun (Android TV)

| Возможность | v2RayTun (Android TV) | V2RayApp (webOS) |
|---|---|---|
| Добавление по share-ссылке | ✅ | ✅ |
| Импорт подписки | ✅ | ✅ (через узел управления) |
| Пинг серверов | ✅ | ✅ (TCP-пинг через узел) |
| Автоподключение при старте | ✅ | ✅ |
| Сам туннель поднимается устройством | ✅ (`VpnService`, весь трафик TV) | ✅ (с root: нативный Go-сервис + xray-core на TV, SOCKS5 на 127.0.0.1:10808) |
| Работает без дополнительного оборудования | ✅ | ✅ (с root — только TV + Homebrew Channel) |

Первые четыре пункта — это то, что действительно можно было добавить, и
они добавлены. Последние два — теперь тоже возможны благодаря нативному
туннель-сервису, работающему через Homebrew Channel.

## Что уже реально работает end-to-end
- Парсинг `vless://` / `vmess://` / `trojan://` ссылок → сохранение → выбор
  активного сервера
- Импорт списка серверов по subscription-ссылке (как в v2RayTun) — скачивание
  происходит на узле управления, в обход CORS браузерной песочницы webOS
- TCP-пинг серверов по кнопке «Проверить пинг» — сортировка по факту не
  автоматическая, но задержка видна в списке
- Автоподключение к последнему активному серверу при запуске приложения
  (переключатель в Настройках)
- TV-приложение шлёт `/connect` с конфигом → control-node строит валидный
  xray-core конфиг → запускает процесс → отдаёт статус обратно
- Опрос статуса каждые 5 секунд, обработка обрыва связи с узлом (`error`-состояние)
- Bearer-токен на все запросы к узлу управления

## Ограничения, которые стоит знать
- Доставка трафика до конкретных устройств — два варианта с разным уровнем
  сложности (ручной прокси vs TPROXY на роутере), это не одна кнопка,
  описано в `control-node/README.md`.
- QR-сканирование ссылок не реализовано — у большинства TV нет камеры.
- `xray-core` бинарник не входит в архив — качается отдельно под вашу архитектуру.

## Установка на TV

### Способ 1: Homebrew Channel (HBC) — рекомендуется

Требуется [root-доступ](https://www.webosbrew.org/rooting/) и установленный
[Homebrew Channel](https://repo.webosbrew.org/apps/org.webosbrew.hbchannel).

1. **Соберите IPK** (на ПК с Node.js):
   ```bash
   npm install
   npm run pack            # → dist/
   ares-package dist/      # → .ipk файл
   ```
2. Выложите `.ipk` на GitHub Releases или любой хостинг.
3. На TV откройте **Homebrew Channel → Install → Install from URL**,
   вставьте прямую ссылку на IPK и нажмите Install.

Либо установите через SSH напрямую:
```bash
curl -L https://github.com/Kamyal-hl2/V2RayApp/releases/download/v0.1.0/com.example.v2rayapp_0.1.0_all.ipk -o /tmp/app.ipk
luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' \
  '{"id":"com.example.v2rayapp","ipkUrl":"/tmp/app.ipk","subscribe":true}'
```

### Способ 2: Dev Mode (без root)

Нужен ПК с установленными `@enact/cli` и `ares-cli`:

```bash
npm install
npm run pack              # dist/
ares-package dist/        # → com.example.v2rayapp_0.1.0_all.ipk
ares-install ./com.example.v2rayapp_0.1.0_all.ipk --device <имя-tv>
```

### Способ 3: Dev Manager (Desktop)

Скачайте [Dev Manager](https://github.com/webosbrew/dev-manager-desktop)
— кроссплатформенное приложение для установки IPK через Wi-Fi (не требует
CLI). Подключитесь к TV, перетащите `.ipk` в окно Dev Manager.

---

## Разработка

```bash
npm run serve   # webOS TV Simulator / эмулятор
```
