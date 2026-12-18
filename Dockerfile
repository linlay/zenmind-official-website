FROM node:25-alpine AS build

WORKDIR /src

ARG VITE_API_BASE=/api
ARG VITE_SITE_URL=
ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_SITE_URL=$VITE_SITE_URL

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM nginx:1.29-alpine

ENV AUTHENTIK_OUTPOST_UPSTREAM=http://authentik-server:9000
ENV OFFICIAL_SERVER_UPSTREAM=http://zenmind-official-server:8080
ENV MARKET_SERVER_URL=http://zenmind-market-server:8088
ENV MARKET_WEBSITE_UPSTREAM=http://zenmind-market-website:80
ENV SSO_HEADER_PREFIX=X-ZenMind
ENV SSO_BRIDGE_TOKEN=
ENV SITE_PUBLIC_SCHEME=https
ENV SITE_CANONICAL_HOST=localhost
ENV SITE_REDIRECT_HOST=

COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html

EXPOSE 80
