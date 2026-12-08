FROM node:24-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY contract/ /src/contract/
COPY frontend/ ./
RUN npm run lint && npm test && npm run build

FROM golang:1.26-alpine AS backend
ENV GOTOOLCHAIN=local
WORKDIR /src/backend
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY contract/ /src/contract/
COPY backend/ ./
COPY --from=frontend /src/frontend/dist/ ./internal/web/dist/
RUN go vet ./... && go test ./...
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=backend /out/server /server
EXPOSE 8080
ENTRYPOINT ["/server"]
