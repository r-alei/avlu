FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:web

FROM rust:1-bookworm AS backend
RUN apt-get update && apt-get install -y --no-install-recommends clang libclang-dev cmake && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server ./server
COPY drizzle ./drizzle
COPY public ./public
RUN cargo build --release --locked --manifest-path server/Cargo.toml

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --create-home avlu && mkdir -p /app/data && chown avlu:avlu /app/data
WORKDIR /app
COPY --from=backend /app/server/target/release/avlu-server /usr/local/bin/avlu-server
COPY --from=frontend /app/dist ./dist
ENV HOST=0.0.0.0 PORT=5174 AVLU_DB_PATH=/app/data/avlu.sqlite AVLU_STATIC_DIR=/app/dist
EXPOSE 5174
USER avlu
CMD ["avlu-server"]
