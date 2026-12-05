FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_WAREHOUSE_ORIGIN
ARG VITE_COURIER_ORIGIN
ARG VITE_PAYMENT_ORIGIN
ARG VITE_LEARNING_ORIGIN
RUN npm run build

FROM nginx:alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
