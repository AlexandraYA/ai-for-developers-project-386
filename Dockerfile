FROM node:24-alpine AS frontend
WORKDIR /app
RUN corepack enable
COPY frontend/package.json frontend/yarn.lock frontend/.yarnrc.yml ./
COPY frontend/.yarn ./.yarn
RUN yarn install --immutable
COPY frontend/ ./
RUN yarn build

FROM golang:1.26.5-alpine AS backend
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/app .

FROM gcr.io/distroless/static-debian12:nonroot
WORKDIR /app
COPY --from=backend /out/app /app/app
COPY --from=frontend /app/dist /app/static
ENV PORT=8080 STATIC_DIR=/app/static OWNER_LOGIN=owner-test OWNER_PASSWORD=p1a2s3s4
EXPOSE 8080
ENTRYPOINT ["/app/app"]
