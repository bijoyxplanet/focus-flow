# Focus Flow

A minimal Pomodoro-style focus timer with task tracking, streaks, and daily session counts — built with plain HTML, CSS, and JavaScript (no build step, no dependencies).

## Features

- Focus / short break / long break timer modes with a circular progress ring
- Task list — add tasks, select one to focus on, mark done, delete
- Automatically switches to a long break every 4th focus session completed that day
- Daily session count and day streak, persisted in `localStorage`
- Chime and confetti celebration on completing a focus session

## Running it

No build tools required. Just open `index.html` in a browser, or serve the folder locally:

```bash
npx serve .
```

## Files

- `index.html` — page structure
- `style.css` — styling
- `app.js` — timer logic, task management, and state persistence
