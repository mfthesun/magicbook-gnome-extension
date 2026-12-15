# HONOR MagicBook — GNOME Quick Settings Extension (`magicbook-kbd@mfthesun`)

Универсальное расширение GNOME Shell **45–51** для ноутбуков **HONOR MagicBook** и **Huawei MateBook**. Все секции меню автоматически проверяют наличие соответствующих `sysfs`-интерфейсов и скрываются, если функция не поддерживается вашей моделью.

## Возможности

- **Плитка «Клавиатура»** (скрывает дублирующую встроенную плитку GNOME):
  - режимы подсветки `Авто` (аппаратный `auto_mode` или userspace ALS), `Слабая`, `Сильная`, `Выключена`;
  - 5 таймеров автовыключения `stop_timeout` (`15 с / 30 с / 1 мин / 5 мин / Никогда`);
  - переключатель `Fn-Lock` (`fn_lock_state`).
- **Плитка «Ноутбук»**:
  - живое переключение частоты обновления экрана (через Mutter `DisplayConfig`, синхронизация по `MonitorsChanged`, восстановление при входе);
  - плавная автояркость экрана по заводской кривой HONOR (нативно через GNOME `brightnessManager.autoBrightnessTarget`);
  - пресеты защиты батареи (`Дом 40–70%`, `Офис 70–90%`, `Поездка 95–100%`, `100%` + пользовательский пресет) с отключением конфликтующего лимита UPower и сохранением в GSettings;
  - режим «Зарядить до 100% один раз» с автовозвратом прежних порогов;
  - обороты вентиляторов (`huawei_wmi` и `honor_fmi`, 1 или 2 кулера) и здоровье/циклы батареи;
  - единый нативный нижний OSD с подавлением дублирующего прогресс-бара `gsd-power`.
- **Настройки (`prefs.js`)**: нативное окно GTK4/libadwaita (`RU` / `EN`) — видимость и порядок плиток, видимость секций, переназначение ЛКМ / ПКМ / СКМ, параметры автояркости, свой пресет батареи и сброс настроек.

### Нажатия по умолчанию

| Плитка | ЛКМ (1 палец) | ПКМ (2 пальца) | СКМ (3 пальца) |
|---|---|---|---|
| **Клавиатура** | Цикл подсветки | Цикл таймера | `Fn-Lock` |
| **Ноутбук** | Цикл защиты батареи | Цикл частоты экрана | Зарядить до 100% один раз |

## Установка

```bash
git clone https://github.com/mfthesun/magicbook-gnome-extension.git
cd magicbook-gnome-extension
bash install.sh
```

На Wayland для первого запуска выйдите из сеанса и войдите снова. Для записи порогов батареи и `Fn-Lock` без `root` установите udev-правило (на `DRA-XX` ставится автоматически вместе с [`magicbook-wmi-dkms`](https://github.com/mfthesun/magicbook-wmi-dkms)).

## Связанные репозитории

- **Главный хаб (ссылки, хронология, upstream-патчи):** [`mfthesun/honor-magicbook-pro-16-linux`](https://github.com/mfthesun/honor-magicbook-pro-16-linux)
- **WMI DKMS-драйвер и ALS/hotkey helper:** [`mfthesun/magicbook-wmi-dkms`](https://github.com/mfthesun/magicbook-wmi-dkms)
- **Звук (6 динамиков + EasyEffects):** [`mfthesun/magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio)
- **Раскладки клавиатуры:** [`mfthesun/magicbook-keyboard-layouts`](https://github.com/mfthesun/magicbook-keyboard-layouts)
- **Сканер отпечатков `10a5:a921`:** [`mfthesun/fpc-a921`](https://github.com/mfthesun/fpc-a921)

## Лицензия

`GPL-2.0-or-later` — см. [LICENSE](LICENSE).
