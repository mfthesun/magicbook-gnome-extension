# HONOR MagicBook — GNOME Quick Settings Extension (`magicbook-kbd@mfthesun`)

Универсальное расширение GNOME Shell **45–51** для ноутбуков **HONOR MagicBook** и **Huawei MateBook**. Все секции меню автоматически проверяют наличие соответствующих `sysfs`-интерфейсов и скрываются, если функция не поддерживается вашей моделью.

## Возможности

- **Компактные pill-строки кнопок** в стиле Quick Settings (поддержка системного акцента GNOME 47–51 с фолбэком для 45–46, навигация стрелками, меню не закрывается при переключении, динамическая подпись при наведении).
- **Плитка «Клавиатура»** (скрывает дублирующую встроенную плитку GNOME):
  - режимы подсветки `Авто` (аппаратный `auto_mode` или userspace ALS), `Слабая`, `Сильная`, `Выкл` (одной строкой);
  - 5 таймеров автовыключения `stop_timeout` (`15 с / 30 с / 1 мин / 5 мин / ∞`);
  - переключатели `Fn-Lock` (`fn_lock_state`) и `Num Lock` (`Clutter.Keymap` + `VirtualInputDevice`, опциональный OSD).
- **Плитка «Ноутбук»**:
  - живое переключение частоты обновления экрана, `VRR` и цветового режима (`Стандарт / Vivid / HDR`) через Mutter `DisplayConfig`, синхронизация по `MonitorsChanged`, восстановление при входе;
  - автоматизация по питанию (`AC ↔ батарея`): автосмена частоты экрана и профиля `power-profiles-daemon`;
  - плавная перцептивная автояркость экрана по заводской кривой HONOR (нативно через GNOME `brightnessManager.globalScale`) с учётом и кнопкой сброса ручной поправки;
  - переключение пресетов звука EasyEffects (`Стандарт / Кино / Музыка / Ночной`) и тумблер веб-камеры (`3277:009f`);
  - пресеты защиты батареи (`40–70% / 70–90% / 95–100% / 100%` + свой пресет) с отключением конфликтующего лимита UPower и режимом «Зарядить до 100% один раз»;
  - телеметрия в меню: обороты вентиляторов (`huawei_wmi` / `honor_fmi`), температуры CPU/SSD, освещённость (люксы), здоровье/циклы батареи и мощность зарядки/разряда (Вт);
  - единый нативный нижний OSD (включая подключение/отключение AC и предупреждение о слабой зарядке) с подавлением дублирующего прогресс-бара `gsd-power`.
- **Настройки (`prefs.js`)**: нативное окно GTK4/libadwaita (`RU` / `EN`) — видимость и порядок плиток, видимость секций, переназначение ЛКМ / ПКМ / СКМ, автоматизация по питанию, параметры автояркости, свой пресет батареи, сброс и вкладка **«Диагностика»** с кнопками «Запустить `honor-dra-helper`» и «Применить udev».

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
