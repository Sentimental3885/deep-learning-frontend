FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY blog/package*.json ./blog/
RUN npm ci --prefix blog --ignore-scripts --no-audit --no-fund
COPY . .
ARG VITE_STORAGE_HOST
ARG VITE_ENABLE_QUICK_LOGIN=false
ARG VITE_QUICK_LOGIN_ACCOUNTS
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html
