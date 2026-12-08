# Practica Final DevOps - CI/CD con GitHub Actions

Aplicacion web **Hola Mundo** en Node.js con pruebas unitarias, contenedor Docker y flujo completo de integracion y despliegue continuo en GitHub Actions, Docker Hub y Render.

## Ejecucion local

```bash
npm ci
npm start
```

### Pruebas unitarias

```bash
npm test
```

## Docker

```bash
docker build -t practica-final-devops:latest .
docker run -d -p 3000:3000 practica-final-devops:latest
```

## Pipeline CI/CD

Al hacer `push` a `main`, [ci-cd.yml](.github/workflows/ci-cd.yml) ejecuta:

1. Instalacion de dependencias (`npm ci`).
2. Pruebas unitarias (`npm test`).
3. Construccion y publicacion de la imagen en Docker Hub (`jacoolzs/practica-final-devops:latest`).
4. Despliegue automatico en produccion en Render: https://practica-final-devops-oagp.onrender.com
