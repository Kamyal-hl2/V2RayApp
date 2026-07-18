# tunnel-service — xray-core менеджер на webOS TV

Нативный Go-сервис, который работает прямо на webOS TV через
Homebrew Channel's native service runner (`jailer`).

## Что делает

- Запускает/останавливает `xray-core` с SOCKS5 прокси на порту `10808`
- API-совместим с `control-node` (те же HTTP маршруты)
- Реализует TCP-пинг без внешнего узла

## Сборка

```bash
cd tunnel-service

# Кросс-компиляция под webOS ARM64
make build-webos

# Локальная сборка для тестирования
make build-linux
```

## Установка xray-core

Бинарник xray-core НЕ входит в IPK. Скачайте и поместите в
`tunnel-service/xray-core/xray` перед сборкой IPK:

```bash
cd tunnel-service
wget https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-arm64-v8a.zip
unzip -d xray-core Xray-linux-arm64-v8a.zip
chmod +x xray-core/xray
```

На TV бинарник будет доступен по пути
`/media/developer/apps/usr/palm/services/com.example.v2rayapp.service/`.

## API

Те же маршруты, что у control-node, но без авторизации (localhost-only):

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/status` | Статус туннеля |
| POST | `/connect` | Подключиться к серверу |
| POST | `/disconnect` | Отключиться |
| POST | `/ping` | TCP-пинг сервера |

## Переменные окружения

| Переменная | По умолчанию | Описание |
|------------|-------------|----------|
| `TUNNEL_LISTEN` | `:18787` | Адрес HTTP API |
| `TUNNEL_CONFIG_DIR` | `/var/lib/webosbrew/v2rayapp-tunnel` | Директория для временных конфигов |
