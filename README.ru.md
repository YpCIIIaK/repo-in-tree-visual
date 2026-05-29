# Визуализатор репозитория

Приложение на Next.js для анализа GitHub-репозиториев с ИИ-поддержкой.

## Особенности

- Визуализация структуры репозитория в виде интерактивных графов
- Анализ качества кода и архитектуры с помощью ИИ
- Поддержка нескольких уровней анализа (обзор, структура, глубокий)
- Настраиваемые ИИ-модели через OpenRouter
- Интеграция с GitHub API с опциональным токеном для повышения лимитов

![alt text](image.png)

## 🚀 Начало работы

### Предварительные требования

- Node.js 18+
- pnpm или npm
- Аккаунт GitHub (для доступа к репозиториям)
- API-ключ OpenRouter (для ИИ-анализа)

### Установка

1. Клонируйте репозиторий:
```bash
git clone <url-репозитория>
cd repoVisualiser
```

2. Установите зависимости:
```bash
pnpm install
# или
npm install
```

3. Настройте переменные окружения:
   - Скопируйте `.env.example` в `.env`
   - Заполните ваш OpenRouter API-ключ и опциональный GitHub-токен:
   ```env
   OPENROUTER_API_KEY=ваш_openrouter_api_key_здесь
   OPENROUTER_MODEL_ID=mistralai/mistral-small-3.2-24b-instruct
   GITHUB_TOKEN=ваш_github_токен_здесь  # опционально
   ```

   > **Примечание**: Вы можете указать любую модель, доступную на OpenRouter, изменив `OPENROUTER_MODEL_ID`.

4. Запустите сервер разработки:
```bash
pnpm dev
# или
npm run dev
```

5. Откройте [http://localhost:3000](http://localhost:3000) в вашем браузере.

## 🔧 Конфигурация

### Переменные окружения

| Переменная | Описание | Обязательно |
|------------|----------|-------------|
| `OPENROUTER_API_KEY` | API-ключ для сервиса OpenRouter AI | Да |
| `OPENROUTER_MODEL_ID` | ID модели для ИИ-анализа (по умолчанию: `mistralai/mistral-small-3.2-24b-instruct`) | Нет |
| `GITHUB_TOKEN` | Персональный токен GitHub для доступа к приватным репозиториям и избежания ограничений скорости | Нет |

### Доступные модели

Вы можете использовать любую модель, доступную на [OpenRouter](https://openrouter.ai/models). Популярные варианты:
- `anthropic/claude-3.5-sonnet`
- `openai/gpt-4o`
- `google/gemini-pro-1.5`
- `nvidia/nemotron-3-super-120b-a12b:free`

## 📁 Структура проекта

```
repoVisualiser/
├── app/                  # Директория приложения Next.js
│   ├── api/              # API-марш@app/                   # Директория приложения Next.js
│   ├── api/              # API-маршруты
│   │   ├── analyze/      # Конечная точка анализа репозитория
│   │   ├── ai-analyze/   # Конечная точка ИИ-анализа
│   │   └── ...           # Другие конечные точки анализа
│   ├── layout.tsx        # Корневой макет
│   └── page.tsx          # Домашняя страница
├── lib/                  # Утилиты
│   ├── github.ts         # Клиент GitHub API
│   ├── build-graph.ts    # Построитель графов репозитория
│   └── categorize.ts     # Клегоризация файлов
├── components/           # React-компоненты
├── public/               # Статические ресурсы
└── styles/               # CSS-стили
```

## 🛠️ Как это работает

1. **Анализ репозитория**: Конечная точка `/api/analyze` получает метаданные и структуру репозитория из GitHub, затем строит граф зависимостей.
2. **ИИ-анализ**: Конечная точка `/api/ai-analyze` отправляет структуру репозитория и содержимое ключевых файлов в ИИ-модель через OpenRouter для генерации инсайтов.
3. **Визуализация**: Интерфейс отображает граф репозитория и ИИ-генерируемые отчёты в интерактивном виде.

### Анализ репозитория с фильтрацией по категориям

Для больших репозиториев вы можете фильтровать отображаемые узлы по категории, чтобы не перегружать граф:
- Добавьте параметр `category` в ваш POST-запрос к `/api/analyze`
- Будут включены только узлы, соответствующие указанной категории (и их родительские директории)
- Доступные категории: `component`, `page`, `api`, `config`, `styles`, `docs`, `test`, `asset`, `other`, `folder`

#### Пример использования
```bash
curl -X POST http://localhost:3000/api/analyze \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/owner/repository",
    "category": "component"
  }'
```

#### Пример на JavaScript/Fetch
```javascript
fetch('/api/analyze', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://github.com/owner/repository',
    category: 'component'
  })
})
.then(response => response.json())
.then(data => console.log(data));
```

## 🤖 Возможности ИИ-анализа

ИИ-анализ предоставляет:
- Обзор проекта и его цели
- Определение технологического стека
- Анализ архитектуры
- Идентификация ключевых API и точек входа
- Перечисление основной функциональности
- Наблюдения по качеству кода и предложения

### Анализ конкретных файлов
Помимо общего анализа репозитория, вы можете получить детальный анализ конкретных файлов:
- Отправьте POST-запрос на `/api/ai-analyze-file` с URL репозитория, веткой и путем к файлу
- Получите всесторонний код-ревью выбранного файла
- Анализ включает обзор файла, структуру кода, детали реализации, лучшие практики и резюме
- Увеличенный лимит содержимого (30KB) для анализа существенных файлов

#### Пример использования
```bash
curl -X POST http://localhost:3000/api/ai-analyze-file \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://github.com/owner/repository",
    "branch": "main",
    "filePath": "src/components/example.js"
  }'
```

#### Пример на JavaScript/Fetch
```javascript
fetch('/api/ai-analyze-file', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: 'https://github.com/owner/repository',
    branch: 'main',
    filePath: 'src/components/example.js'
  })
})
.then(response => response.text())
.then(analysis => console.log(analysis));
```
