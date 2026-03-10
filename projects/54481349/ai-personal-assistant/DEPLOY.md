# Deployment Guide - ai-personal-assistant

## Quick Start
```bash
docker-compose up -d
```

## Manual Docker Build
```bash
docker build -t ai-personal-assistant .
docker run -p 3000:80 ai-personal-assistant
```

## Environment
Copy `.env.example` to `.env` and fill in your values.

## Project Type: react
Build: `npm run build`