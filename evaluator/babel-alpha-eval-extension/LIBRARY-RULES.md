# Правила Library для D1 · 0.2.0

Прочитаны все 8 документов в Announcements и весь RU Alphanumerics Style guide: **572 строки, 80 категорий, три страницы по 200 + 200 + 172 строки**. Practical Reboot Guide исключён. Снимок правил — 11 декабря 2026 года; объявления обновлены 9 декабря, style guide — 6 ноября.

## Как правила используются

В каждый запрос D1 входят отдельные инструкции для Q1–Q4, приоритет свежих уточнений и до 10 подходящих примеров из таблицы. Все 572 строки доступны локальному поиску; каждый запрос ограничен 2400 символами примеров. Модель не должна считать неизвестное слово ошибкой или переносить ошибку одного вопроса на остальные. Если без внешней проверки решить нельзя, ответ — `__unresolved`, а не выдуманное Yes/No.

Это контекст для уже установленной D1, а не переобучение её весов. Повторно скачивать модель не требуется. Расширение сохраняет прежний адрес и раздел хранилища модели.

## Прочитанные документы

- [Spelling names](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=ae6a0b8b-277f-4ba2-ac76-6b4ce284c05b) · обновлено 2026-12-09.
- [Mixed numeric/written sequences](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=c1f4ca2f-e253-471a-a018-3fb68a05c41e) · обновлено 2026-12-09.
- [How to answer Questions 1–3](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=0b9f9d6d-e805-4c37-b38f-a43f1ebf110a) · обновлено 2026-12-09.
- [Film name](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=13255e1a-9fd8-4933-87cd-30f371779508) · обновлено 2026-12-09.
- [Slang in formal situations](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=571e26c9-9580-4810-85c0-2f2bdda1bd1c) · обновлено 2026-12-09.
- [Логика предложения - Q3](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=4e067072-eceb-4ad2-80fc-a55f0996234d) · обновлено 2026-12-09.
- [Математические уравнения](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=c581a1c9-8351-41f6-a909-bfda345737e0) · обновлено 2026-12-09.
- [Произношение по буквам](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=17bbd8cd-e7ed-4905-a068-4bcfc19d6bc3) · обновлено 2026-12-09.
- [RU Alphanumerics Style guide](https://dashboard.babel.audio/projects/3882e77e-3ace-4ff2-b2df-290e3439cfce?doc=01a1b121-f0ae-7aed-bdf7-417b08abae47) · обновлено 2026-11-06.

## Что изменяет оценку

| Документ | Правило |
| --- | --- |
| Spelling names | Побуквенное чтение имени допустимо в соответствующей категории. |
| Mixed numeric/written sequences | Только здесь в числовой целевой последовательности допустимы вперемешку цифры и числа словами. Обычные слова в остальном предложении не запрещены. |
| How to answer Questions 1–3 | Q1 — точность чтения; Q2 — соответствие двух форм с учётом допустимых произношений; Q3 — смысл, грамматика и правдоподобие полного контекста обеих форм. Необычное не равно невозможному; сомнения допускают skip. |
| Film name | 17 Again → 17 Снова допустимо; замена на Папе снова семнадцать для Q2 недопустима, хотя это прокатное название. Уточнение относится к фильмам. |
| Slang in formal situations | Баксы вместо доллары и другой сленг сами по себе не делают Q3 отрицательным, даже в формальной ситуации. |
| Логика предложения - Q3 | Проверять правдоподобие деталей, включая возраст и голос, сроки, масштаб и смысл конструкции, а не одну грамматику. Примеры администрации сохранены в заданном контексте. |
| Математические уравнения | В больших/сложных выражениях нужны явно произнесённые операторы. Упрощения вроде два и два четыре в простых формулах не запрещены. |
| Произношение по буквам | ЗАО как организационно-правовая форма читается цельным словом. Это не правило для ЗАО в адресе со значением Западный административный округ. |
| RU Alphanumerics Style guide | Учитывать варианты цифр, времени, сленга, сокращений, брендов, имён, символов и кодов. Таблица иллюстрирует Q2 и не доказывает правильность чтения аудио, логичность текста или естественность голоса. |

Q1: 150% влажности, прочитанные точно по Spoken form, дают Yes для Q1 независимо от Q3. Обычное озвучивание цифр словами допускается. Q2: 17:30 → пол шестого и пропуск ПАО в примере Группа ЛСР допустимы. Произнесённая точка в конце предложения — ошибка, но точка в URL не запрещена. Q3: пример добр, сделаю / добро, сделаю допускает Q2 No и Q3 Yes. Q4 сохраняет смысл формы: Yes = голос звучит искусственно; в этих документах отдельного нового критерия Q4 нет.

## Неоднозначности и качество источников

Свежие объявления уточняют старую таблицу в конкретных случаях. Это реализованный порядок применения, основанный на датах и содержании; он не означает, что любое объявление запрещает все похожие варианты. В новом неоднозначном контексте модель должна передать решение человеку.

В таблице сохранены исходные строки с возможными ошибками, но следующие **7 строк не подставляются в модель как примеры**:

| Строка | Причина |
| --- | --- |
| 127 | В tracking code в произношении лишняя пара 0 1. |
| 233 | Опечатка девчносто. |
| 351, 352 | Written содержит 3.15, а Spoken — 3,14. |
| 365 | Инициалы И. И. не совпадают с Анастасия Ивановна. |
| 380 | В произношении пропущено название Котлы. |
| 441 | Опечатка смортеть. |

Это наши пометки при анализе, не исправления, внесённые администрацией Babel. Исходные данные не изменены. Прочие строки также не становятся автоматическим правилом «совпало → Yes».

## Проверка обновления

Версия 0.2.0 собрана, установлена поверх прежней распакованной сборки и проверена в Chrome. Кэш D1 сохранился; повторной загрузки весов не было. Пройдены 16 проверок и проверка типов. Для каждой из всех 80 категорий проверена подборка собственных примеров; также проверены ограничения размера, исключение спорных строк и разделение юридического/адресного контекста ЗАО.

Реальный preview на задании категории Person names использовал контекст правил (2377 токенов) и вернул Yes / Yes / Yes / No. Оценки выбранных вариантов: 66,2%, 76,9%, 92,2%, 82,2%. Это значения модели на одном задании, не оценка её точности и не сравнение качества с прежней версией. Поля оставались пустыми, Auto D1 был выключен, Submit не нажимался.

## Категории справочника

| Категория | Строк |
| --- | ---: |
| Phone numbers | 6 |
| Emergency Phone numbers | 9 |
| Payment card numbers | 2 |
| Social handles | 3 |
| Vehicle identification numbers (VINs) | 2 |
| Licence plates | 4 |
| Social security number | 1 |
| Medical insurance number | 2 |
| Taxpayer Identification Number | 1 |
| Transportation Information | 33 |
| ISBNs | 1 |
| DDC | 1 |
| LCC | 1 |
| Postal addresses | 35 |
| Email addresses | 2 |
| URLs / domains | 4 |
| IP addresses | 2 |
| MAC addresses | 2 |
| File paths | 2 |
| Coordinates | 2 |
| Symbol-bearing passwords | 5 |
| Access codes | 1 |
| Serial numbers | 2 |
| SKUs | 2 |
| SKNs | 1 |
| Tracking codes | 4 |
| Confirmation numbers | 1 |
| Version numbers | 2 |
| Cardinal numbers | 7 |
| Ordinals | 4 |
| Roman numerals | 4 |
| Fractions and ratios | 7 |
| Decimals | 5 |
| Ranges and Spans | 4 |
| Percentages | 4 |
| Scores and Results | 2 |
| Temperature | 8 |
| Distance | 3 |
| Volume | 7 |
| Area | 3 |
| Mass or weight | 9 |
| Time | 9 |
| Speed | 2 |
| Electrical | 15 |
| Size | 2 |
| Angles | 5 |
| Data storage | 2 |
| Currency and prices | 17 |
| Formats | 3 |
| Numeric dates | 5 |
| Mixed Dates | 2 |
| Years | 6 |
| Year ranges | 8 |
| Clock times | 19 |
| Equations / calculations | 21 |
| Scientific notation | 2 |
| Binary / hexadecimal notation | 1 |
| Programming / code notation | 8 |
| Chemical formulas | 5 |
| Legal citations | 2 |
| Punctuation in filenames | 2 |
| Standalone / context-dependent symbols | 6 |
| Greek letters | 1 |
| Emoji | 2 |
| Symbol-modified quantities | 12 |
| Person names | 10 |
| Books / film / art / music | 6 |
| Geopolitical Entities | 12 |
| Points of Interest | 8 |
| Spelled-out names | 1 |
| Events | 7 |
| Organizations | 3 |
| Products and brands | 21 |
| Medical and Legal | 1 |
| Abbreviations | 63 |
| Initialisms | 47 |
| Acronyms | 7 |
| Compound abbreviations | 4 |
| Shorthand | 19 |
| Alphanumeric Slang | 6 |
