# DRAKON Railway

[![CI](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/actions/workflows/ci.yml)
![MIT](https://img.shields.io/badge/license-MIT-green)
![Version](https://img.shields.io/badge/version-0.1.2-blue)

**Русский** · [English](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/blob/main/README.en.md)

**[Скачать DRAKON Railway 0.1.2 (.vsix)](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases/download/v0.1.2/drakon-2-railway-0.1.2.vsix)** · [Все релизы](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases)

<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/red-dragon-railway-buran-right.png" alt="Красный дракон с геймпадом и Буран над железной дорогой" width="650">

Иллюстрация создана по запросу владельца проекта.

Локальный просмотр ДРАКОН в виде схемы железной дороги: управляющие состояния и ветви — станции, связи — рельсы, условия — стрелки. Без исполнения DSL или JavaScript из файла и без отправки документов на сервер.

## Попробовать

1. Скачайте проверенный VSIX со страницы успешного [CI](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/actions/workflows/ci.yml) (artifact, распакуйте ZIP) или скачайте [выпущенный VSIX версии 0.1.2](https://github.com/InExSu/VS-Code_DRAKON-2-RailWay/releases/download/v0.1.2/drakon-2-railway-0.1.2.vsix).
2. В VS Code Extensions → … → Install from VSIX. Подходит Windows, Linux, macOS для обычного просмотра.
3. Откройте файл `.dsl`, `.drakon` или `.drakon.json`, правой кнопкой по вкладке → Reopen Editor With… → DRAKON Railway. Обычный редактор и DRAKON Preview не заменяются по умолчанию.
4. Для примера скачайте [полный комплект DrakonHub](https://github.com/InExSu/claude-skills/tree/61e56b0f55f7ceaef191e9541b92fab30a09551d/drakonhub/examples/hierarchy) (соседние DSL, native и JSON-контракты). Откройте `order.dsl`: NEW → CHECKING → SHIP/REJECT. На CHECKING выберите «Открыть fulfillment», затем stock или payment. Кнопка «Родитель» возвращает назад.
5. Колесо и кнопки ± меняют масштаб, перетаскивание фона перемещает карту. «Вписать» показывает весь граф. Нажатие на станцию или рельсы показывает точные подписи/условия и локальные действия; доступно клавиатурой.

## Змейка / Выпрямить (0.1.1)
 
**Змейка** укладывает длинную дорогу в ряды по фактической ширине панели: первый ряд слева направо, следующий справа налево. На концах укороченные вертикальные рельсы соединяют ряды только там, где такой переход действительно есть в исходной схеме. Графические наконечники стрелок убраны в обоих режимах; направление остаётся в деталях перехода. При изменении ширины число колонок пересчитывается. **Выпрямить** возвращает прежнюю прямую раскладку. Масштаб ±/колесом и перетаскивание фона позволяют пройти вниз; «Вписать» показывает карту целиком. Условия, направления переходов (в деталях), переход к дочерним автоматам и выбор станции/рельсов сохраняются. Для ветвящихся и циклических схем дополнительные рельсы обходят ряды; сложные маршруты могут пересекаться, это не новая связь. Выберите рельсы для точного условия и направления. Узкие панели используют один столбец. Исходный файл не меняется.

<img src="https://raw.githubusercontent.com/InExSu/VS-Code_DRAKON-2-RailWay/main/assets/railway-single-0.1.2.png" alt="Карта ДРАКОН Railway в режиме Змейка, одинарные линии" width="900">

## Одинарные линии пути (0.1.2)

В обоих режимах каждый переход отображается одной видимой линией, вместо прежней пары декоративных рельсов. Прозрачная широкая область нажатия и подсветка выбранного перехода сохраняются. Отдельные переходы с одинаковыми концами не объединяются: условия, направление, подсказки и выбор клавиатурой доступны независимо. Наконечников стрелок нет.

При уведомлении о внешней правке локального UTF-8 файла просмотр читает актуальные байты уже открытого чистого исходника, если ОС поддерживает безопасное чтение без перехода по символическим ссылкам. Несохранённый текстовый буфер всегда имеет приоритет; на остальных платформах обновление следует событию документа VS Code. Ошибки чтения, кодировки и размера отображаются без записи в исходник.

## Что означают рельсы

- Для диспетчера `$ Управляющее состояние` варианты `= MODE` — станции. Переходы извлекаются из реальных путей к `Переход: MODE`, итог — конечная станция. Для каждого перехода сохранены условия со значением да/нет и порядок действий, без вычисления выражений. Вне комплекта начальное состояние не угадывается.
- Для обычного алгоритма — структурная карта: ветви являются станциями, действия промежуточными остановками; выборы, явные возвраты и параллельные ветви показываются по нативным связям. Скобки циклов и соединение параллельных ветвей не доказывают число повторов или расписание.
- Нативный формат DrakonHub `type: drakon`, `items`. DSL — канонические отступы и маркеры `# @ ? да: нет: $ = ~ ^ + & << >> > % !par !pause !timer !ctrl !endctrl`; неподдерживаемые выноски `*`, escape-последовательности и неизвестные конструкции требуют нативный файл. Не универсальный компилятор DSL, не полноценный валидатор DrakonHub.
- Иерархия v1: в одном каталоге `hierarchy.json`, `<machine>.dsl/.drakon` и `<machine>.model.json`; переход между машинами лишь по действительным вставкам и полю `calls`. `initialMode` берётся из контракта. Группа параллельных автоматов и составная композиция не поддерживаются как иерархия. Без символьных ссылок, max 64 машины / 4 МБ / 16 уровней, чтение дочернего файла не выполняет его. На Windows при отсутствии O_NOFOLLOW раскрытие комплекта отключено; одиночная карта доступна.

Никакого «движения поездов» как факта: это топология алгоритма, не часы, ресурсы, моделирование или доказательство корректности. Для проверки используйте [drakonhub](https://github.com/InExSu/claude-skills/tree/master/drakonhub) и [drakon-4-code](https://github.com/InExSu/claude-skills/tree/master/drakon-4-code). Подробнее о языке: [ДРАКОН](https://drakon.su/), [DrakonHub](https://drakonhub.com/).

## Сборка и проверка

Node 24: `npm ci --ignore-scripts --no-audit --no-fund`, `npm test`, `npx --no-install playwright install chromium`, `npm run test:browser`, `npm run package`. Сборка проверяет точный состав VSIX и записывает SHA256; `npm run verify:vsix` для повторной проверки. Реальный VS Code: `npm run test:desktop` (Linux без дисплея: `xvfb-run -a npm run test:desktop`). CI использует disposable профиль stable и 1.85.0. Runtime не содержит npm-зависимостей, сеть нужна только для установки dev-зависимостей и тестовых браузеров.
Fixtures DrakonHub из коммита 61e56b0f55f7ceaef191e9541b92fab30a09551d: native/DSL паритет, явный выбор, силуэт, вложенные автоматы и ошибки. Desktop Windows/macOS не проверены.

## Выпуск

Сначала обновите версию в package.json/package-lock.json, документацию и влейте проверенный PR. Отдельный коммит main, добавляющий **только** новый `.github/release-requests/vX.Y.Z.json` с `{"version":"X.Y.Z"}`, запускает проверку и GitHub Release проверенного VSIX. Требуется пользователь InExSu; существующий тег/релиз не перезаписывается. Релиз не запускается обычным PR; публикация в Marketplace запрашивается отдельно.


### Публикация уже выпущенного VSIX в Visual Studio Marketplace

В кабинете издателя **InExSu** создайте Trusted Publishing policy по [официальной инструкции VS Code](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing): Repository owner — `InExSu`, Repository — `VS-Code_DRAKON-2-RailWay`, Workflow — `marketplace.yml`, Environment — пусто.

Только после успешного GitHub Release и явного согласия владельца добавьте отдельным коммитом main **только** новый файл `.github/marketplace-requests/vX.Y.Z.json` со значениями `version`, `tagSha` (40 hex), `digest` (SHA-256 без префикса), `size` (число байтов исходного VSIX из GitHub Release). Все четыре поля обязательны; версия должна совпадать с package.json. Workflow проверяет инициатора, точный tag и release (публичный, не черновик), имена, размеры, digest и checksum двух assets, скачивает именно выпущенный VSIX и проверяет его состав по исходникам тега. Затем отдельный job с OIDC публикует **эти же байты** закреплённым vsce 4.1.1; пересборки/личных токенов нет. Обычные PR, изменения и GitHub Release сами по себе Marketplace не запускают.

При сбое Marketplace исправьте причину и используйте Re-run failed jobs того же запуска с аккаунта владельца. Если версия уже существует, проверьте опубликованную запись; не перезаписывайте тег или релиз. [Страница расширения Marketplace](https://marketplace.visualstudio.com/items?itemName=InExSu.drakon-2-railway) становится доступна после публикации.
